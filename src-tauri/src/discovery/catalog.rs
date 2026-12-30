//! Fetch only the public Library index. TypeScript validates the schema and
//! stores the last usable copy alongside its validator.
use reqwest::{header, Client, RequestBuilder, Response, StatusCode};
use serde::Serialize;
use std::time::Duration;

const CATALOG: &str = "https://shadowing.nihongo.day/library/v1.json";
const MAX_BYTES: usize = 1024 * 1024;

#[derive(Serialize)]
pub struct CatalogReply {
    text: Option<String>,
    etag: Option<String>,
}

// A single quoted ASCII entity tag, with an optional weak prefix. An invalid
// cached tag is ignored so the caller can recover with a full response.
fn valid_tag(tag: &str) -> bool {
    tag.len() <= 256
        && tag
            .strip_prefix("W/")
            .unwrap_or(tag)
            .strip_prefix('"')
            .and_then(|s| s.strip_suffix('"'))
            .is_some_and(|s| s.bytes().all(|b| b.is_ascii_graphic() && b != b'"'))
}

fn request(etag: Option<&str>, manual: bool) -> Result<RequestBuilder, &'static str> {
    let client = Client::builder()
        .https_only(true)
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(12))
        .build()
        .map_err(|_| "catalog_unavailable")?;
    let mut get = client
        .get(CATALOG)
        .header(header::ACCEPT, "application/json")
        .header(header::ACCEPT_ENCODING, "identity");
    if let Some(tag) = etag {
        get = get.header(header::IF_NONE_MATCH, tag);
    }
    if manual {
        get = get.header(header::CACHE_CONTROL, "no-cache");
    }
    Ok(get)
}

async fn read(mut response: Response, sent: Option<&str>) -> Result<CatalogReply, &'static str> {
    let mut tags = response.headers().get_all(header::ETAG).iter();
    let etag = tags
        .next()
        .and_then(|v| v.to_str().ok())
        .filter(|tag| tags.next().is_none() && valid_tag(tag))
        .map(str::to_owned);
    match response.status() {
        StatusCode::NOT_MODIFIED => {
            let previous = sent.ok_or("catalog_unexpected_304")?;
            // A 304 may omit the tag or change its strength, but cannot
            // associate a different resource version with our cached text.
            if etag.as_deref().is_some_and(|tag| {
                tag.strip_prefix("W/").unwrap_or(tag)
                    != previous.strip_prefix("W/").unwrap_or(previous)
            }) {
                return Err("catalog_etag_mismatch");
            }
            return Ok(CatalogReply {
                text: None,
                etag: Some(etag.unwrap_or_else(|| previous.to_owned())),
            });
        }
        StatusCode::OK => {}
        _ => return Err("catalog_unavailable"),
    }
    let mut lengths = response.headers().get_all(header::CONTENT_LENGTH).iter();
    let length = if let Some(value) = lengths.next() {
        if lengths.next().is_some() || !value.as_bytes().iter().all(u8::is_ascii_digit) {
            return Err("catalog_invalid_length");
        }
        let n = value
            .to_str()
            .ok()
            .and_then(|s| s.parse::<usize>().ok())
            .ok_or("catalog_invalid_length")?;
        if n > MAX_BYTES {
            return Err("catalog_too_large");
        }
        Some(n)
    } else {
        None
    };
    let mut body = Vec::with_capacity(length.unwrap_or_default());
    while let Some(chunk) = response.chunk().await.map_err(|_| "catalog_unavailable")? {
        if chunk.len() > MAX_BYTES - body.len() {
            return Err("catalog_too_large");
        }
        body.extend_from_slice(&chunk);
    }
    if length.is_some_and(|n| n != body.len()) {
        return Err("catalog_invalid_length");
    }
    let text = String::from_utf8(body).map_err(|_| "catalog_invalid_utf8")?;
    Ok(CatalogReply {
        text: Some(text),
        etag,
    })
}

#[tauri::command]
pub async fn discovery_catalog(etag: Option<String>, manual: bool) -> Result<CatalogReply, String> {
    let sent = etag.as_deref().filter(|tag| valid_tag(tag));
    let response = request(sent, manual)?
        .send()
        .await
        .map_err(|_| "catalog_unavailable")?;
    read(response, sent).await.map_err(String::from)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture(status: u16, headers: &[(&str, &str)], body: Vec<u8>) -> Response {
        let mut builder = tauri::http::Response::builder().status(status);
        for &(key, value) in headers {
            builder = builder.header(key, value);
        }
        builder.body(body).unwrap().into()
    }

    #[tokio::test]
    async fn fixed_get_only_revalidates_on_request() {
        let get = request(Some("W/\"v1\""), true).unwrap().build().unwrap();
        assert_eq!(get.url().as_str(), CATALOG);
        assert_eq!(get.method(), reqwest::Method::GET);
        assert_eq!(get.headers()[header::CACHE_CONTROL], "no-cache");
        assert_eq!(get.headers()[header::IF_NONE_MATCH], "W/\"v1\"");
        let plain = request(None, false).unwrap().build().unwrap();
        assert!(!plain.headers().contains_key(header::IF_NONE_MATCH));
        assert!(!plain.headers().contains_key(header::CACHE_CONTROL));
        for invalid in [
            "*",
            "unquoted",
            "\"one\", \"two\"",
            "\"bad\r\nheader\"",
            "\"a b\"",
            "w/\"v1\"",
        ] {
            assert!(!valid_tag(invalid));
        }
        assert!(!valid_tag(&format!("\"{}\"", "x".repeat(255))));
    }

    #[tokio::test]
    async fn text_or_conditional_not_modified() {
        let ok = fixture(
            200,
            &[("etag", "\"v1\""), ("content-length", "2")],
            b"{}".to_vec(),
        );
        let reply = read(ok, None).await.unwrap();
        assert_eq!(reply.text.as_deref(), Some("{}"));
        assert_eq!(reply.etag.as_deref(), Some("\"v1\""));
        let same = fixture(304, &[("etag", "W/\"v1\"")], vec![]);
        let reply = read(same, Some("\"v1\"")).await.unwrap();
        assert!(reply.text.is_none());
        assert_eq!(reply.etag.as_deref(), Some("W/\"v1\""));
        let untagged = read(fixture(304, &[], vec![]), Some("\"v1\""))
            .await
            .unwrap();
        assert_eq!(untagged.etag.as_deref(), Some("\"v1\""));
        let bad_tag = fixture(200, &[("etag", "*")], b"{}".to_vec());
        assert!(read(bad_tag, None).await.unwrap().etag.is_none());
    }

    #[tokio::test]
    async fn rejects_unexpected_status_malformed_lengths_and_oversize_streams() {
        let changed = fixture(304, &[("etag", "\"v2\"")], vec![]);
        assert!(read(changed, Some("\"v1\"")).await.is_err());
        for response in [
            fixture(304, &[], vec![]),
            fixture(302, &[("location", "https://example.org/")], vec![]),
            fixture(206, &[], b"{}".to_vec()),
            fixture(503, &[], vec![]),
            fixture(200, &[("content-length", "bad")], vec![]),
            fixture(200, &[("content-length", "3")], b"{}".to_vec()),
            fixture(200, &[("content-length", "1048577")], vec![]),
            fixture(200, &[], vec![b' '; MAX_BYTES + 1]),
            fixture(200, &[], vec![0xff]),
        ] {
            assert!(read(response, None).await.is_err());
        }
    }
}
