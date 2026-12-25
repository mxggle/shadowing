//! What a pasted link is.

use crate::words::say;

/// Audio a podcast feed can carry and the app can play.
pub const AUDIO: &[&str] = &["mp3", "m4a", "aac", "mp4", "m4b", "wav", "flac"];
/// Audio podcasts use sometimes that the app can't play.
pub const UNPLAYABLE: &[&str] = &["ogg", "oga", "opus", "webm"];

#[derive(Debug, PartialEq)]
pub enum Link {
    /// `podcasts.apple.com/…/id<show>?i=<episode>`; without `i` it is the whole show.
    Apple { show: u64, episode: Option<u64> },
    /// A link straight to an audio file.
    Audio(String),
    /// Anything else on the web: read as an RSS feed.
    Feed(String),
}

/// Host (lower case), path and query of an http(s) URL.
pub fn parts(url: &str) -> Option<(String, &str, &str)> {
    let rest = url
        .strip_prefix("https://")
        .or_else(|| url.strip_prefix("http://"))?;
    let rest = rest.split('#').next().unwrap_or_default();
    let end = rest.find(['/', '?']).unwrap_or(rest.len());
    let host = rest[..end].rsplit('@').next().unwrap_or_default();
    let host = host
        .split(':')
        .next()
        .unwrap_or_default()
        .to_ascii_lowercase();
    let (path, query) = rest[end..].split_once('?').unwrap_or((&rest[end..], ""));
    (!host.is_empty()).then_some((host, path, query))
}

/// The value of `key` in a query string (not decoded: only used for numbers).
pub fn query_value<'a>(query: &'a str, key: &str) -> Option<&'a str> {
    query
        .split('&')
        .find_map(|pair| pair.strip_prefix(key)?.strip_prefix('='))
}

/// The file extension at the end of a URL's path, lower case.
pub fn extension(url: &str) -> Option<String> {
    let (_, path, _) = parts(url)?;
    let name = path.rsplit('/').next()?;
    let (_, ext) = name.rsplit_once('.')?;
    (!ext.is_empty() && ext.len() <= 5).then(|| ext.to_ascii_lowercase())
}

/// The digits after `id` in an Apple Podcasts path (`/jp/podcast/name/id1234`).
fn apple_id(path: &str) -> Option<u64> {
    path.split('/')
        .filter_map(|seg| seg.strip_prefix("id"))
        .find_map(|digits| digits.parse().ok())
}

pub fn classify(url: &str) -> Result<Link, String> {
    let url = url.trim();
    let Some((host, path, query)) = parts(url) else {
        return Err(say("这不是一个网页链接").into());
    };
    if host == "podcasts.apple.com" || host == "itunes.apple.com" {
        let show = apple_id(path).ok_or(say("这个 Apple Podcasts 链接里没有节目编号"))?;
        let episode = query_value(query, "i").and_then(|i| i.parse().ok());
        return Ok(Link::Apple { show, episode });
    }
    match extension(url) {
        Some(ext) if AUDIO.contains(&ext.as_str()) || UNPLAYABLE.contains(&ext.as_str()) => {
            Ok(Link::Audio(url.to_string()))
        }
        _ => Ok(Link::Feed(url.to_string())),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn apple_episode_and_show_links() {
        assert_eq!(
            classify("https://podcasts.apple.com/jp/podcast/%E3%81%AB%E3%81%BB%E3%82%93%E3%81%94/id1234567890?i=1000654321098").unwrap(),
            Link::Apple { show: 1234567890, episode: Some(1000654321098) }
        );
        assert_eq!(
            classify("https://podcasts.apple.com/us/podcast/id42?l=en&i=7").unwrap(),
            Link::Apple {
                show: 42,
                episode: Some(7)
            }
        );
        assert_eq!(
            classify("https://podcasts.apple.com/us/podcast/some-show/id42").unwrap(),
            Link::Apple {
                show: 42,
                episode: None
            }
        );
        assert!(classify("https://podcasts.apple.com/us/browse").is_err());
    }

    #[test]
    fn audio_files_and_feeds() {
        assert_eq!(
            classify(" https://cdn.example.fm/ep/42.MP3?token=a.b ").unwrap(),
            Link::Audio("https://cdn.example.fm/ep/42.MP3?token=a.b".into())
        );
        assert_eq!(
            classify("https://feeds.example.fm/show.xml").unwrap(),
            Link::Feed("https://feeds.example.fm/show.xml".into())
        );
        assert_eq!(
            classify("https://anchor.fm/s/abc/podcast/rss").unwrap(),
            Link::Feed("https://anchor.fm/s/abc/podcast/rss".into())
        );
        assert!(classify("ftp://example.com/a.mp3").is_err());
    }

    #[test]
    fn url_parts() {
        let (host, path, query) = parts("https://User@Example.FM:443/a/b.m4a?x=1#t").unwrap();
        assert_eq!(
            (host.as_str(), path, query),
            ("example.fm", "/a/b.m4a", "x=1")
        );
        assert_eq!(extension("https://e.fm/a/b.m4a?x=1"), Some("m4a".into()));
        assert_eq!(extension("https://e.fm/a/"), None);
        assert_eq!(query_value("a=1&i=22", "i"), Some("22"));
        assert_eq!(query_value("id=1", "i"), None);
    }
}
