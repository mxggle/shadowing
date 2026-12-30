//! Public, unauthenticated discovery and direct media requests. Never include request URLs or
//! response bodies in errors, since feeds and image URLs can contain tokens.
//! The caller displays localized copy for these internal failure codes.

use base64::{engine::general_purpose::STANDARD, Engine};
use reqwest::dns::{Addrs, Name, Resolve, Resolving};
use std::collections::HashMap;
use std::net::{IpAddr, SocketAddr};
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};
use url::{Host, Url};

const MAX_REDIRECTS: usize = 5;
const MAX_COVER_BYTES: usize = 2 * 1024 * 1024;
pub(super) const HTML_LIMIT: usize = 1536 * 1024;
const TIMEOUT: Duration = Duration::from_secs(15);
static COOLDOWNS: LazyLock<Mutex<HashMap<String, Instant>>> = LazyLock::new(Default::default);

// Conservative exclusions based on the IANA special-purpose registries.
// For IPv6 only accept global unicast, excluding documentation, protocol
// assignments and transition ranges (including IPv4-mapped addresses).
fn public_address(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(ip) => !matches!(
            ip.octets(),
            [0 | 10 | 127 | 224..=255, ..]
                | [100, 64..=127, ..]
                | [169, 254, ..]
                | [172, 16..=31, ..]
                | [192, 0, 0 | 2, _]
                | [192, 31, 196, _]
                | [192, 52, 193, _]
                | [192, 88, 99, _]
                | [192, 168, ..]
                | [192, 175, 48, _]
                | [198, 18 | 19, ..]
                | [198, 51, 100, _]
                | [203, 0, 113, _]
        ),
        IpAddr::V6(ip) => {
            let segments = ip.segments();
            (0x2000..=0x3fff).contains(&segments[0])
                && !matches!(
                    segments,
                    [0x2001, 0..=0x1ff | 0xdb8, ..]
                        | [0x2002, ..]
                        | [0x2620, 0x4f, 0x8000, ..]
                        | [0x3fff, 0..=0xfff, ..]
                )
        }
    }
}

fn public_answers(addresses: Vec<SocketAddr>) -> std::io::Result<Addrs> {
    if addresses.is_empty() || addresses.iter().any(|addr| !public_address(addr.ip())) {
        return Err(std::io::ErrorKind::PermissionDenied.into());
    }
    Ok(Box::new(addresses.into_iter()))
}

// Resolve inside reqwest's connector. The connector receives only the exact
// sockets we checked, without a second DNS lookup between check and connect.
struct PublicDns;

impl Resolve for PublicDns {
    fn resolve(&self, name: Name) -> Resolving {
        Box::pin(async move {
            let addresses = tokio::net::lookup_host((name.as_str(), 0)).await?;
            Ok(public_answers(addresses.collect())?)
        })
    }
}

pub(super) fn public_domain(name: &str) -> bool {
    let name = name.trim_end_matches('.');
    name.contains('.')
        && ![
            ".localhost",
            ".local",
            ".internal",
            ".localdomain",
            ".lan",
            ".onion",
            ".home.arpa",
        ]
        .iter()
        .any(|suffix| name.ends_with(suffix))
        && name != "home.arpa"
}

pub(crate) fn checked_url(base: Option<&Url>, value: &str) -> Result<Url, &'static str> {
    let invalid = "invalid_public_url";
    if value.len() > 8192 || value.chars().any(char::is_control) {
        return Err(invalid);
    }
    let mut url = Url::options()
        .base_url(base)
        .parse(value)
        .map_err(|_| invalid)?;
    url.set_fragment(None);
    if url.scheme() != "https"
        || !url.username().is_empty()
        || url.password().is_some()
        || url.port().is_some()
        || url.as_str().len() > 8192
    {
        return Err(invalid);
    }
    // Numeric hosts bypass the resolver, including normalized IPv4 literals.
    let allowed = match url.host().ok_or(invalid)? {
        Host::Ipv4(ip) => public_address(ip.into()),
        Host::Ipv6(ip) => public_address(ip.into()),
        Host::Domain(name) => public_domain(name),
    };
    if !allowed {
        return Err(invalid);
    }
    Ok(url)
}

/// Decode the final segment exactly once. Protect literal '+' and '&' from
/// query-string rules, and never interpret an encoded separator as a path.
pub(crate) fn file_name(url: &Url) -> Option<String> {
    let segment = url.path_segments()?.next_back()?;
    let field = format!("file={}", segment.replace('+', "%2B").replace('&', "%26"));
    let (_, name) = url::form_urlencoded::parse(field.as_bytes()).next()?;
    if name.is_empty() || name.contains(['/', '\\']) || name.chars().any(char::is_control) {
        return None;
    }
    Some(name.into_owned())
}

fn is_media(url: &Url) -> bool {
    let Some(name) = file_name(url) else {
        return false;
    };
    let path = std::path::Path::new(&name);
    crate::library::kind_of(path).is_some()
        || path
            .extension()
            .and_then(|s| s.to_str())
            .is_some_and(|ext| {
                matches!(
                    ext.to_ascii_lowercase().as_str(),
                    "ogg" | "oga" | "opus" | "avi" | "mpeg" | "mpg" | "m3u8" | "mpd"
                )
            })
}

// Back off across all cards on the same host, including redirected requests.
// Cache only the hostname, never a query, token or path.
fn back_off(host: &str, retry_after: Option<&str>) {
    let seconds = retry_after
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(60);
    if let Ok(mut limits) = COOLDOWNS.lock() {
        let now = Instant::now();
        limits.retain(|_, until| *until > now);
        if limits.len() < 128 {
            limits.insert(
                host.to_owned(),
                now + Duration::from_secs(seconds.clamp(1, 3600)),
            );
        }
    }
}

#[derive(Clone, Copy)]
enum Request {
    Text(usize),
    Cover,
}

impl Request {
    // Limit HTML to a useful prefix even when a page has a much larger body.
    // For complete documents (RSS and JSON) and artwork, reject overflows.
    fn body_limit(self, content_type: &str) -> Result<(usize, bool), &'static str> {
        let mime = content_type
            .split(';')
            .next()
            .unwrap_or_default()
            .trim()
            .to_ascii_lowercase();
        if mime.starts_with("audio/")
            || mime.starts_with("video/")
            || matches!(
                mime.as_str(),
                "application/ogg"
                    | "application/vnd.apple.mpegurl"
                    | "application/x-mpegurl"
                    | "application/dash+xml"
            )
        {
            return Err("media");
        }
        match self {
            Self::Cover => Ok((MAX_COVER_BYTES, false)),
            Self::Text(_) if mime.starts_with("image/") => Err("media"),
            Self::Text(n)
                if n > HTML_LIMIT
                    && matches!(mime.as_str(), "text/html" | "application/xhtml+xml") =>
            {
                Ok((HTML_LIMIT, true))
            }
            Self::Text(n) => Ok((n, false)),
        }
    }
}

async fn fetch(url: &str, request: Request) -> Result<(Vec<u8>, String), String> {
    // One budget covers DNS, all redirects, and streaming the body.
    tokio::time::timeout(TIMEOUT, download(url, request))
        .await
        .map_err(|_| "request_timeout")?
}

/// Only the explicit direct-file importer gets a streaming response. Use the
/// same DNS and redirect policy as discovery, but allow time for large files.
pub(crate) async fn open_media(url: &Url) -> Result<reqwest::Response, String> {
    tokio::time::timeout(TIMEOUT, open(url.as_str(), true))
        .await
        .map_err(|_| "request_timeout")?
}

async fn open(url: &str, allow_media: bool) -> Result<reqwest::Response, String> {
    let mut url = checked_url(None, url)?;
    let failed = "request_failed";
    let redirect = "redirect_failed";
    let client = reqwest::Client::builder()
        .https_only(true)
        .no_proxy() // A system proxy could resolve destinations independently.
        .dns_resolver(PublicDns)
        .redirect(reqwest::redirect::Policy::none())
        .user_agent(concat!("Shadowing/", env!("CARGO_PKG_VERSION")))
        .connect_timeout(Duration::from_secs(5))
        .read_timeout(Duration::from_secs(60))
        .timeout(Duration::from_secs(6 * 3600))
        .build()
        .map_err(|_| failed)?;

    for hop in 0..=MAX_REDIRECTS {
        if !allow_media && is_media(&url) {
            return Err("media".into());
        }
        let host = url
            .host_str()
            .ok_or("invalid_public_url")?
            .trim_end_matches('.');
        if COOLDOWNS.lock().is_ok_and(|limits| {
            limits
                .get(host)
                .is_some_and(|until| *until > Instant::now())
        }) {
            return Err("http_429".into());
        }
        let response = client.get(url.clone()).send().await.map_err(|_| failed)?;
        if response.status().as_u16() == 429 {
            back_off(
                host,
                response
                    .headers()
                    .get(reqwest::header::RETRY_AFTER)
                    .and_then(|v| v.to_str().ok()),
            );
        }
        if matches!(response.status().as_u16(), 301 | 302 | 303 | 307 | 308) {
            if hop == MAX_REDIRECTS {
                break;
            }
            let location = response
                .headers()
                .get(reqwest::header::LOCATION)
                .and_then(|value| value.to_str().ok())
                .ok_or(redirect)?;
            url = checked_url(Some(&url), location)?;
            continue;
        }
        if !response.status().is_success() {
            return Err(format!("http_{}", response.status().as_u16()));
        }
        return Ok(response);
    }
    Err(redirect.into())
}

async fn download(url: &str, request: Request) -> Result<(Vec<u8>, String), String> {
    let mut response = open(url, false).await?;
    let too_large = "response_too_large";
    let (limit, prefix) = request.body_limit(
        response
            .headers()
            .get(reqwest::header::CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .unwrap_or_default(),
    )?;
    if !prefix && response.content_length().is_some_and(|n| n > limit as u64) {
        return Err(too_large.into());
    }
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "request_failed")? {
        if chunk.len() > limit - body.len() {
            if prefix {
                body.extend_from_slice(&chunk[..limit - body.len()]);
                break;
            }
            return Err(too_large.into());
        }
        body.extend_from_slice(&chunk);
    }
    Ok((body, response.url().to_string()))
}

pub(super) async fn get_text(url: &str, limit: usize) -> Result<(String, String), String> {
    let (body, final_url) = fetch(url, Request::Text(limit)).await?;
    let text = match String::from_utf8(body) {
        Ok(text) => text,
        // A prefix can end partway through the last UTF-8 character.
        Err(e) if e.as_bytes().len() == HTML_LIMIT && e.utf8_error().error_len().is_none() => {
            let end = e.utf8_error().valid_up_to();
            String::from_utf8_lossy(&e.as_bytes()[..end]).into_owned()
        }
        Err(_) => return Err("invalid_utf8".into()),
    };
    Ok((text, final_url))
}

// Derive the data URL type from a fixed set of raster signatures. Never pass
// a server-controlled Content-Type, HTML or SVG into the WebView.
fn raster_type(bytes: &[u8]) -> Option<&'static str> {
    if bytes.starts_with(b"\xff\xd8\xff") {
        Some("image/jpeg")
    } else if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        Some("image/png")
    } else if bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a") {
        Some("image/gif")
    } else if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP") {
        Some("image/webp")
    } else {
        None
    }
}

pub(super) async fn cover(url: &str) -> Result<String, String> {
    let (bytes, _) = fetch(url, Request::Cover).await?;
    let mime = raster_type(&bytes).ok_or("unsupported_cover")?;
    Ok(format!("data:{mime};base64,{}", STANDARD.encode(bytes)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_local_and_special_use_literals_including_alternate_spellings() {
        for host in [
            "localhost",
            "host.local.",
            "gateway.internal",
            "intranet",
            "0",
            "127.1",
            "2130706433",
            "0x7f000001",
            "10.0.0.1",
            "172.31.0.1",
            "192.168.1.1",
            "169.254.169.254",
            "100.64.0.1",
            "198.18.0.1",
            "203.0.113.1",
            "224.0.0.1",
            "255.255.255.255",
            "[::1]",
            "[::]",
            "[::ffff:192.168.0.1]",
            "[64:ff9b::a00:1]",
            "[fe80::1]",
            "[fc00::1]",
            "[2001:db8::1]",
            "[2002:7f00:1::1]",
            "[3fff::1]",
            "[ff02::1]",
        ] {
            assert!(
                checked_url(None, &format!("https://{host}/")).is_err(),
                "{host}"
            );
        }
        for host in ["8.8.8.8", "[2606:4700:4700::1111]", "feeds.example.org"] {
            assert!(
                checked_url(None, &format!("https://{host}/")).is_ok(),
                "{host}"
            );
        }
    }

    #[test]
    fn refuses_empty_or_mixed_dns_answers_and_pins_checked_addresses() {
        let public = "1.1.1.1:443".parse().unwrap();
        let local = "[::1]:443".parse().unwrap();
        assert!(public_answers(vec![]).is_err());
        assert!(public_answers(vec![public, local]).is_err());
        assert_eq!(
            public_answers(vec![public]).unwrap().collect::<Vec<_>>(),
            vec![public]
        );
    }

    #[test]
    fn checks_every_redirect_and_keeps_secrets_out_of_errors() {
        let base = checked_url(None, "https://example.org/path/feed").unwrap();
        let relative = checked_url(Some(&base), "../cover.jpg#fragment").unwrap();
        assert_eq!(relative.as_str(), "https://example.org/cover.jpg");
        for location in [
            "http://example.org",
            "https://example.org:8443",
            "//example.org:80/other",
            "//127.0.0.1",
            "file:///etc/hosts",
            "//user:secret@example.org",
            "https://secret@example.org",
            "https://:secret@example.org",
            "data:text/html,secret",
        ] {
            let error = checked_url(Some(&base), location).unwrap_err();
            assert!(!error.contains("secret"));
        }
    }

    #[test]
    fn rejects_media_and_only_truncates_html() {
        let base = checked_url(None, "https://example.org:443/path/feed").unwrap();
        for path in [
            "../video.MOV?x=1",
            "/audio.mp3",
            "/show.webm",
            "//cdn.example.org/v.m3u8",
        ] {
            assert!(is_media(&checked_url(Some(&base), path).unwrap()));
        }
        let text = Request::Text(2 * HTML_LIMIT);
        assert_eq!(
            text.body_limit("text/HTML; charset=UTF-8"),
            Ok((HTML_LIMIT, true))
        );
        assert_eq!(
            text.body_limit("application/rss+xml"),
            Ok((2 * HTML_LIMIT, false))
        );
        for mime in ["audio/mpeg", "VIDEO/mp4", "application/ogg"] {
            assert_eq!(text.body_limit(mime), Err("media"));
            assert_eq!(Request::Cover.body_limit(mime), Err("media"));
        }
    }

    #[tokio::test]
    async fn rate_limit_applies_before_retrying_other_images_on_the_same_host() {
        back_off("throttled.example.org", Some("120"));
        assert_eq!(
            cover("https://throttled.example.org/other.jpg")
                .await
                .unwrap_err(),
            "http_429"
        );
    }

    #[test]
    fn covers_allow_only_raster_signatures() {
        assert_eq!(raster_type(b"\xff\xd8\xff\xe1"), Some("image/jpeg"));
        assert_eq!(raster_type(b"GIF89a"), Some("image/gif"));
        assert_eq!(raster_type(b"\x89PNG\r\n\x1a\n"), Some("image/png"));
        assert_eq!(raster_type(b"RIFF....WEBPVP8 "), Some("image/webp"));
        assert_eq!(raster_type(b"RIFF....WAVE"), None);
        assert_eq!(raster_type(b"<svg onload='alert(1)'/>"), None);
        assert_eq!(raster_type(b"<html>"), None);
    }
}
