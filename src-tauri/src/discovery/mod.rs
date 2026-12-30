//! Discovery reads public metadata only. Media downloads still go through the
//! installed import plugins and the normal user confirmation sheet.
mod artwork;
pub(crate) mod catalog;
pub(crate) mod http;
mod webpage;

use serde::Serialize;
use serde_json::Value;
use shadowing_podcast::{apple, episode, feed, link, transcript};
use std::collections::HashSet;
use std::sync::{LazyLock, Mutex};
use tokio::sync::Semaphore;
use url::Url;

const FEED_LIMIT: usize = 9 * 1024 * 1024;
static READS: Semaphore = Semaphore::const_new(3);
// Only URLs actually parsed as podcasts in this process can use the
// explicit podcast route. Queue entries may outlive the Library window.
static FEEDS: LazyLock<Mutex<HashSet<String>>> = LazyLock::new(Default::default);

pub(crate) fn verified_feed(url: &str) -> bool {
    FEEDS.lock().is_ok_and(|feeds| feeds.contains(url))
}

#[derive(Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Metadata {
    title: String,
    author: String,
    cover: Option<String>,
    language: Option<String>,
    feed_url: Option<String>,
    episodes: Vec<Choice>,
}

#[derive(Serialize)]
struct Choice {
    title: String,
    url: String,
    duration: Option<f64>,
    timed: bool,
    video: bool,
}

fn compact(text: &str) -> String {
    text.trim()
        .chars()
        .filter(|c| !c.is_control())
        .take(240)
        .collect()
}

fn public_link(url: &str) -> Option<Url> {
    let parsed = Url::parse(url).ok()?;
    (url.len() <= 4096
        && parsed.scheme() == "https"
        && parsed.username().is_empty()
        && parsed.password().is_none()
        && parsed.port().is_none()
        && parsed.domain().is_some_and(http::public_domain))
    .then_some(parsed)
}

fn image(base: &str, url: &str) -> Option<String> {
    if url.trim().is_empty() {
        return None;
    }
    let mut joined = Url::parse(base).ok()?.join(url.trim()).ok()?;
    // Older podcast directories publish HTTP artwork (e.g. BBC). Only try
    // HTTPS on its standard port. Never fall back to an insecure transport.
    if joined.scheme() == "http" && joined.port().is_none() {
        joined.set_scheme("https").ok()?;
    }
    public_link(joined.as_str()).map(Into::into)
}

fn read_feed(xml: &str, source: &str, base: &str) -> Option<Metadata> {
    let show = feed::parse(xml).ok()?;
    let (feed_url, _) = episode::split(source);
    let episodes: Vec<_> = show
        .episodes
        .iter()
        .take(episode::CHOICES)
        .filter_map(|e| {
            let (_, video) = episode::audio_file(e).ok()?;
            let url = episode::choice_url(&feed_url, &e.guid);
            if url.len() > 8192 {
                return None;
            }
            Some(Choice {
                title: compact(&e.title),
                url,
                duration: e.duration.filter(|d| d.is_finite() && *d > 0.0),
                timed: transcript::pick(&e.transcripts, show.language.as_deref()).is_some(),
                video,
            })
        })
        .collect();
    if episodes.is_empty() {
        return None;
    }
    FEEDS.lock().ok()?.insert(feed_url.clone());
    Some(Metadata {
        title: compact(&show.title),
        author: compact(&show.author),
        language: show.language,
        cover: show.cover.and_then(|c| image(base, &c)),
        feed_url: Some(feed_url),
        episodes,
    })
}

fn value(item: &Value, key: &str) -> String {
    compact(item[key].as_str().unwrap_or_default())
}

fn apple_result(json: &str, episode: Option<u64>) -> Option<Metadata> {
    let answer: Value = serde_json::from_str(json).ok()?;
    let items = answer["results"].as_array()?;
    let show = items
        .iter()
        .find(|v| v["kind"] == "podcast" || v["feedUrl"].is_string())?;
    let item = match episode {
        None => show,
        Some(id) => items.iter().find(|v| v["trackId"].as_u64() == Some(id))?,
    };
    let cover = [item, show].into_iter().find_map(|v| {
        ["artworkUrl600", "artworkUrl100", "artworkUrl60"]
            .iter()
            .find_map(|k| public_link(v[*k].as_str()?).map(Into::into))
    });
    let title = value(item, "trackName");
    Some(Metadata {
        title: if title.is_empty() {
            value(item, "collectionName")
        } else {
            title
        },
        author: value(show, "artistName"),
        cover,
        feed_url: if episode.is_none() {
            show["feedUrl"]
                .as_str()
                .and_then(public_link)
                .map(Into::into)
        } else {
            None
        },
        ..Default::default()
    })
}

async fn read_apple(id: u64, ep: Option<u64>) -> Result<Metadata, String> {
    let (json, _) = http::get_text(&apple::lookup_url(id), 4 * 1024 * 1024).await?;
    let mut info = apple_result(&json, ep).ok_or("lookup")?;
    if let Some(url) = &info.feed_url {
        if let Ok((rss, base)) = http::get_text(url, FEED_LIMIT).await {
            if let Some(mut feed) = read_feed(&rss, url, &base) {
                feed.cover = info.cover.or(feed.cover);
                return Ok(feed);
            }
        }
    }
    // A directory entry alone is not a verified feed.
    info.feed_url = None;
    Ok(info)
}

async fn read_video(url: &str) -> Result<Metadata, String> {
    let mut endpoint = Url::parse("https://www.youtube.com/oembed").unwrap();
    endpoint
        .query_pairs_mut()
        .append_pair("url", url)
        .append_pair("format", "json");
    let (body, _) = http::get_text(endpoint.as_str(), 64 * 1024).await?;
    let result: Value = serde_json::from_str(&body).map_err(|_| "oembed")?;
    Ok(Metadata {
        title: value(&result, "title"),
        author: value(&result, "author_name"),
        cover: result["thumbnail_url"]
            .as_str()
            .and_then(public_link)
            .map(Into::into),
        ..Default::default()
    })
}

#[tauri::command]
pub async fn discovery_read(url: String) -> Result<Metadata, String> {
    let address = public_link(&url).ok_or("invalid")?;
    let _permit = READS.acquire().await.map_err(|_| "busy")?;
    if address.domain() == Some("www.youtube.com") && address.path() == "/watch" {
        return read_video(&url).await;
    }
    match link::classify(&url).map_err(|_| "invalid")? {
        link::Link::Apple { show, episode } => return read_apple(show, episode).await,
        link::Link::Audio(_) => return Err("media".into()),
        _ => {}
    }
    let (text, base) = http::get_text(&url, FEED_LIMIT).await?;
    if !webpage::is_html(&text) {
        if let Some(info) = read_feed(&text, &url, &base) {
            return Ok(info);
        }
    }
    webpage::read(&text, &base).ok_or_else(|| "metadata".into())
}

#[tauri::command]
pub fn discovery_open(url: String) -> Result<(), String> {
    let parsed = public_link(&url).ok_or("invalid")?;
    crate::ai::oauth::open_browser(parsed.as_str())
}

#[tauri::command]
pub async fn discovery_cover(app: tauri::AppHandle, url: String) -> Result<String, String> {
    public_link(&url).ok_or("invalid")?;
    artwork::load(&app, &url).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn feed_art_and_choices_use_the_podcast_importers_identity() {
        let xml = r#"<rss xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:podcast="https://podcastindex.org/namespace/1.0"><channel>
        <title>Radio &amp; News</title><language>ja-JP</language>
        <image><url>/fallback.png</url></image><itunes:image href="/art.jpg"/>
        <item><title>Today</title><guid>a #b</guid><itunes:duration>02:23</itunes:duration>
        <enclosure url="https://example.org/a.mp4" type="video/mp4"/>
        <podcast:transcript type="text/vtt" url="https://example.org/a.vtt" /></item></channel></rss>"#;
        let url = "https://example.org/p";
        assert!(!verified_feed("https://example.org/no"));
        let data = read_feed(xml, url, "https://images.example.org/feed").unwrap();
        assert!(verified_feed(url));
        assert_eq!(
            data.cover.as_deref(),
            Some("https://images.example.org/art.jpg")
        );
        assert_eq!(data.language.as_deref(), Some("ja"));
        let e = &data.episodes[0];
        assert_eq!(e.duration, Some(143.0));
        assert!(e.timed && e.video);
        assert_eq!(
            episode::split(&e.url),
            (url.to_owned(), Some("a #b".to_owned()))
        );
        let plain = xml.replace(r#"<itunes:image href="/art.jpg"/>"#, "");
        assert_eq!(
            read_feed(&plain, url, url).unwrap().cover.as_deref(),
            Some("https://example.org/fallback.png")
        );
        assert!(read_feed("<html><head></head></html>", url, url).is_none());
    }

    #[test]
    fn apple_episode_has_its_own_title_and_can_fall_back_to_show_art() {
        let a = r#"{"results":[{"kind":"podcast","trackId":3,"artworkUrl100":"https://example.org/show.jpg"},{"kind":"podcast-episode","trackId":5,"trackName":"My episode"}]}"#;
        let found = apple_result(a, Some(5)).unwrap();
        assert_eq!(found.title, "My episode");
        assert_eq!(found.cover.as_deref(), Some("https://example.org/show.jpg"));
        assert!(found.feed_url.is_none());
        assert!(apple_result(a, Some(11)).is_none());
    }

    #[test]
    fn page_metadata_handles_void_tags_entities_and_relative_paths() {
        let html = r#"<!DOCTYPE html><html><head><meta charset="utf-8"><title>Fallback</title>
        <meta content="Talk &amp; Listen" property="og:title">
        <meta property="og:image" content="../covers/1.png?a=1&amp;b=2"></head></html>"#;
        let m = webpage::read(html, "https://site.example/shows/a").unwrap();
        assert_eq!(m.title, "Talk & Listen");
        assert_eq!(
            m.cover.as_deref(),
            Some("https://site.example/covers/1.png?a=1&b=2")
        );
        assert!(image("https://example.org/", "file:///test").is_none());
        assert_eq!(
            image("https://example.org/", "http://pictures.example.org/a.jpg").as_deref(),
            Some("https://pictures.example.org/a.jpg")
        );
        for link in [
            "http://pictures.example.org:8000/a",
            "http://name:secret@example.org/a",
            "http://foo.local/a",
            "http://10.0.0.1/a",
        ] {
            assert!(image("https://example.org/", link).is_none());
        }
        assert!(public_link("https://name:secret@example.org/").is_none());
    }

    async fn smoke(url: &str, title: &str, podcast: bool) {
        let meta = discovery_read(url.to_owned()).await.unwrap();
        println!("{url} {} {} episodes", meta.title, meta.episodes.len());
        assert!(meta.title.contains(title) && !meta.title.is_empty());
        if podcast {
            assert!(!meta.episodes.is_empty());
            assert!(verified_feed(meta.feed_url.as_deref().unwrap()));
        }
        assert!(http::cover(&meta.cover.unwrap())
            .await
            .unwrap()
            .starts_with("data:image/"));
    }

    #[tokio::test]
    #[ignore = "public metadata and artwork only, no media download"]
    async fn public_metadata_bbc() {
        smoke(
            "https://podcasts.files.bbci.co.uk/p02pc9tn.rss",
            "6 Minute English",
            true,
        )
        .await
    }

    #[tokio::test]
    #[ignore = "public metadata and artwork only, no media download"]
    async fn public_metadata_custom_feed() {
        smoke("https://feeds.npr.org/510318/podcast.xml", "Up First", true).await
    }

    #[tokio::test]
    #[ignore = "public metadata and artwork only, no media download"]
    async fn public_metadata_youtube_video() {
        smoke(
            "https://www.youtube.com/watch?v=VKzlp2D-L5o",
            "日本語",
            false,
        )
        .await
    }

    #[tokio::test]
    #[ignore = "public metadata and artwork only, no media download"]
    async fn public_metadata_youtube_channel() {
        smoke(
            "https://www.youtube.com/@JapanesewithShun",
            "Japanese with Shun",
            false,
        )
        .await
    }

    #[tokio::test]
    #[ignore = "public metadata and artwork only, no media download"]
    async fn public_metadata_youtube_playlist() {
        smoke(
            "https://www.youtube.com/playlist?list=PLBDA2E52FB1EF80C9",
            "World History",
            false,
        )
        .await
    }

    #[tokio::test]
    #[ignore = "public metadata and artwork only, no media download"]
    async fn public_metadata_apple() {
        smoke(
            "https://podcasts.apple.com/podcast/id1550709885",
            "Japanese with Shun",
            true,
        )
        .await
    }
}
