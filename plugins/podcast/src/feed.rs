//! Reading a podcast's RSS feed: the show and its episodes, each with its audio
//! (`<enclosure>`) and the transcripts it links (`<podcast:transcript>`).

use crate::words::say;
use roxmltree::{Document, Node, ParsingOptions};

#[derive(Debug, Clone, Default, PartialEq)]
pub struct Show {
    pub title: String,
    pub author: String,
    /// The original artwork URL. The host decides whether and when to fetch it.
    pub cover: Option<String>,
    /// `ja`, `en`…: the first part of the feed's `<language>`, lower case.
    pub language: Option<String>,
    pub episodes: Vec<Episode>,
}

#[derive(Debug, Clone, Default, PartialEq)]
pub struct Episode {
    pub title: String,
    pub guid: String,
    pub audio: String,
    pub audio_type: String,
    /// Bytes, when the feed says (many write 0).
    pub audio_size: u64,
    /// Seconds.
    pub duration: Option<f64>,
    /// `2026-12-09`, from `<pubDate>`.
    pub date: Option<String>,
    pub transcripts: Vec<Transcript>,
}

#[derive(Debug, Clone, Default, PartialEq)]
pub struct Transcript {
    pub url: String,
    pub mime: String,
    pub language: Option<String>,
}

const ITUNES: &str = "itunes.com/dtds/podcast";
const PODCAST: &str = "podcastindex.org/namespace";

fn is(node: &Node, name: &str, namespace: Option<&str>) -> bool {
    node.is_element()
        && node.tag_name().name() == name
        && match (namespace, node.tag_name().namespace()) {
            (None, None) => true,
            (Some(want), Some(ns)) => ns.contains(want),
            _ => false,
        }
}

fn child<'a>(node: &Node<'a, 'a>, name: &str, ns: Option<&str>) -> Option<Node<'a, 'a>> {
    node.children().find(|c| is(c, name, ns))
}

fn text(node: &Node, name: &str, ns: Option<&str>) -> String {
    child(node, name, ns)
        .and_then(|c| c.text())
        .map(|t| t.trim().to_string())
        .unwrap_or_default()
}

/// `ja-JP` → `ja`.
pub fn short_language(tag: &str) -> Option<String> {
    let lang = tag.trim().split(['-', '_']).next()?.to_ascii_lowercase();
    (lang.len() >= 2 && lang.len() <= 3 && lang.chars().all(|c| c.is_ascii_alphabetic()))
        .then_some(lang)
}

/// `itunes:duration`: seconds, `MM:SS` or `HH:MM:SS`.
pub fn duration(value: &str) -> Option<f64> {
    let mut total = 0.0;
    for part in value.trim().split(':') {
        let n: f64 = part.trim().parse().ok()?;
        total = total * 60.0 + n;
    }
    (total > 0.0).then_some(total)
}

/// RFC 822 (`Tue, 09 Dec 2026 10:00:00 +0000`, what feeds use) → `2026-12-09`.
pub fn date(value: &str) -> Option<String> {
    const MONTHS: [&str; 12] = [
        "jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec",
    ];
    let words: Vec<&str> = value.split([' ', ',']).filter(|w| !w.is_empty()).collect();
    words.windows(3).find_map(|w| {
        let day: u32 = w[0].parse().ok()?;
        let month = w[1].get(..3)?.to_ascii_lowercase();
        let month = MONTHS.iter().position(|m| *m == month)? + 1;
        let year: u32 = w[2].parse().ok()?;
        ((1..=31).contains(&day) && year >= 1990).then(|| format!("{year:04}-{month:02}-{day:02}"))
    })
}

fn episode(item: &Node) -> Option<Episode> {
    let enclosure = child(item, "enclosure", None)?;
    let audio = enclosure.attribute("url")?.trim().to_string();
    if audio.is_empty() {
        return None;
    }
    let transcripts = item
        .children()
        .filter(|c| is(c, "transcript", Some(PODCAST)))
        .filter_map(|t| {
            Some(Transcript {
                url: t.attribute("url")?.trim().to_string(),
                mime: t
                    .attribute("type")
                    .unwrap_or_default()
                    .trim()
                    .to_ascii_lowercase(),
                language: t.attribute("language").and_then(short_language),
            })
        })
        .collect();
    let guid = text(item, "guid", None);
    Some(Episode {
        title: text(item, "title", None),
        guid: if guid.is_empty() { audio.clone() } else { guid },
        audio_type: enclosure
            .attribute("type")
            .unwrap_or_default()
            .to_ascii_lowercase(),
        audio_size: enclosure
            .attribute("length")
            .and_then(|l| l.trim().parse().ok())
            .unwrap_or(0),
        duration: duration(&text(item, "duration", Some(ITUNES))),
        date: date(&text(item, "pubDate", None)),
        audio,
        transcripts,
    })
}

pub fn parse(xml: &str) -> Result<Show, String> {
    let options = ParsingOptions {
        allow_dtd: true,
        ..ParsingOptions::default()
    };
    let doc = Document::parse_with_options(xml.trim_start_matches('\u{feff}'), options)
        .map_err(|_| say("这个链接打开的不是播客的 RSS"))?;
    let channel = doc
        .root_element()
        .descendants()
        .find(|n| is(n, "channel", None))
        .ok_or(say("这个链接打开的不是播客的 RSS"))?;
    let mut author = text(&channel, "author", Some(ITUNES));
    if author.is_empty() {
        author = text(&channel, "author", None);
    }
    let cover = child(&channel, "image", Some(ITUNES))
        .and_then(|n| n.attribute("href"))
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_owned)
        .or_else(|| {
            let image = child(&channel, "image", None)?;
            let url = text(&image, "url", None);
            (!url.is_empty()).then_some(url)
        });
    Ok(Show {
        cover,
        title: text(&channel, "title", None),
        author,
        language: short_language(&text(&channel, "language", None)),
        episodes: channel
            .children()
            .filter(|c| is(c, "item", None))
            .filter_map(|item| episode(&item))
            .collect(),
    })
}

/// The address without `?…` and the scheme: hosts add tracking parameters and
/// switch between http and https, so these are compared instead.
fn bare(url: &str) -> &str {
    let url = url.split(['?', '#']).next().unwrap_or(url);
    url.split_once("://").map(|(_, rest)| rest).unwrap_or(url)
}

impl Show {
    /// The episode with this guid, else this audio, else this title.
    pub fn find(
        &self,
        guid: Option<&str>,
        audio: Option<&str>,
        title: Option<&str>,
    ) -> Option<&Episode> {
        let eps = &self.episodes;
        guid.and_then(|g| eps.iter().find(|e| e.guid == g))
            .or_else(|| audio.and_then(|a| eps.iter().find(|e| bare(&e.audio) == bare(a))))
            .or_else(|| {
                let t = title?.trim();
                eps.iter().find(|e| e.title.trim() == t)
            })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const FEED: &str = include_str!("../fixtures/feed.xml");

    #[test]
    fn reads_the_show_and_episodes() {
        let show = parse(FEED).unwrap();
        assert_eq!(show.title, "にほんご Example");
        assert_eq!(show.author, "Example FM");
        assert_eq!(show.language.as_deref(), Some("ja"));
        assert_eq!(show.episodes.len(), 3, "the item without audio is left out");
        let first = &show.episodes[0];
        assert_eq!(first.title, "#42 カフェで注文");
        assert_eq!(first.guid, "ep-42");
        assert_eq!(first.audio, "https://cdn.example.fm/42.mp3?src=rss");
        assert_eq!(first.audio_type, "audio/mpeg");
        assert_eq!(first.audio_size, 10_800_000);
        assert_eq!(first.duration, Some(1834.0));
        assert_eq!(first.date.as_deref(), Some("2026-12-09"));
        assert_eq!(first.transcripts.len(), 2);
        assert_eq!(first.transcripts[1].mime, "text/vtt");
        assert_eq!(first.transcripts[1].language.as_deref(), Some("ja"));
        assert_eq!(
            show.episodes[1].guid, "https://cdn.example.fm/41.m4a",
            "no guid: the audio stands in"
        );
        assert_eq!(show.episodes[1].duration, Some(754.0));
    }

    #[test]
    fn finds_an_episode() {
        let show = parse(FEED).unwrap();
        let by = |g, a, t| show.find(g, a, t).map(|e| e.guid.as_str());
        assert_eq!(by(Some("ep-40"), None, None), Some("ep-40"));
        assert_eq!(
            by(Some("nope"), Some("http://cdn.example.fm/42.mp3?x=1"), None),
            Some("ep-42")
        );
        assert_eq!(by(None, None, Some(" #40 駅で ")), Some("ep-40"));
        assert_eq!(by(Some("nope"), None, Some("nope")), None);
    }

    #[test]
    fn durations_and_languages() {
        assert_eq!(duration("1834"), Some(1834.0));
        assert_eq!(duration("12:34"), Some(754.0));
        assert_eq!(duration("1:02:03"), Some(3723.0));
        assert_eq!(duration(""), None);
        assert_eq!(duration("abc"), None);
        assert_eq!(short_language("en-US").as_deref(), Some("en"));
        assert_eq!(short_language("zh_CN").as_deref(), Some("zh"));
        assert_eq!(short_language("").as_deref(), None);
        assert_eq!(
            date("Tue, 09 Dec 2026 10:00:00 +0000").as_deref(),
            Some("2026-12-09")
        );
        assert_eq!(date("1 June 2025 10:00 GMT").as_deref(), Some("2025-06-01"));
        assert_eq!(date("2026-12-09").as_deref(), None);
    }

    #[test]
    fn not_a_feed() {
        assert!(parse("<html><body>hi</body></html>").is_err());
        assert!(parse("{\"a\":1}").is_err());
    }
}
