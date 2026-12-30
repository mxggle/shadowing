//! From a pasted link to the one episode to import (and the others of the same
//! show to choose from), and how the app is told about it.

use crate::feed::{self, Episode, Show};
use crate::link::{self, Link};
use crate::transcript::{self, Kind};
use crate::words::say;
use crate::{apple, feed::Transcript};
use serde_json::{json, Value};

/// Added to a show's link to name one of its episodes (the app sends the link
/// back when one is picked from the list): `#episode=<guid>`.
const MARK: &str = "#episode=";
/// How many of the latest episodes are offered to choose from.
pub const CHOICES: usize = 100;

#[derive(Debug)]
pub struct Found {
    pub show: Show,
    pub episode: Episode,
    /// The link names a whole show: offer its other episodes.
    pub whole_show: bool,
    /// The pasted link without an episode mark.
    pub base: String,
}

fn encode(text: &str) -> String {
    text.bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                (b as char).to_string()
            }
            _ => format!("%{b:02X}"),
        })
        .collect()
}

fn decode(text: &str) -> String {
    let bytes = text.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        let hex = (bytes[i] == b'%')
            .then(|| text.get(i + 1..i + 3))
            .flatten()
            .and_then(|h| u8::from_str_radix(h, 16).ok());
        match hex {
            Some(b) => {
                out.push(b);
                i += 3;
            }
            None => {
                out.push(bytes[i]);
                i += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// The link of one episode of the show at `base`.
pub fn choice_url(base: &str, guid: &str) -> String {
    format!("{base}{MARK}{}", encode(guid))
}

/// The pasted link without the episode mark, and the guid it names.
pub fn split(url: &str) -> (String, Option<String>) {
    let url = url.trim();
    match url.split_once(MARK) {
        Some((base, guid)) => (base.to_string(), Some(decode(guid))),
        None => (url.split('#').next().unwrap_or(url).to_string(), None),
    }
}

/// A title from an audio file's name: `ep_42-cafe.mp3` → `ep_42-cafe`.
fn file_title(url: &str) -> String {
    let path = link::parts(url)
        .map(|(_, p, _)| p.to_string())
        .unwrap_or_default();
    let name = path
        .rsplit('/')
        .find(|s| !s.is_empty())
        .unwrap_or("podcast");
    let name = decode(name);
    name.rsplit_once('.')
        .map(|(stem, _)| stem.to_string())
        .unwrap_or(name)
}

/// Finds the episode a link names. `get` fetches a URL as text.
pub fn find(
    url: &str,
    get: &mut dyn FnMut(&str) -> Result<String, String>,
) -> Result<Found, String> {
    let (base, chosen) = split(url);
    let (feed_url, apple_episode) = match link::classify(&base)? {
        Link::Audio(audio) => {
            return Ok(Found {
                show: Show::default(),
                episode: Episode {
                    title: file_title(&audio),
                    guid: audio.clone(),
                    audio,
                    ..Default::default()
                },
                whole_show: false,
                base,
            })
        }
        Link::Feed(feed) => (feed, None),
        Link::Apple { show, episode } => {
            let lookup = apple::parse(&get(&apple::lookup_url(show))?)?;
            let feed = lookup.feed.clone().ok_or(say(
                "Apple Podcasts 没有给出这个节目的 RSS，可能已经下架或只在 Apple 上收听",
            ))?;
            let wanted = episode.map(|id| lookup.episodes.into_iter().find(|e| e.id == id));
            (feed, wanted)
        }
    };
    let show = feed::parse(&get(&feed_url)?)?;
    let whole_show = apple_episode.is_none();
    let episode = match (&chosen, &apple_episode) {
        (Some(guid), _) => show.find(Some(guid), None, None),
        (None, Some(Some(a))) => {
            show.find(a.guid.as_deref(), a.audio.as_deref(), a.title.as_deref())
        }
        (None, Some(None)) => None,
        (None, None) => show.episodes.first(),
    }
    .cloned()
    .ok_or(if show.episodes.is_empty() {
        say("这个节目的 RSS 里没有可以下载的单集")
    } else {
        say("在节目的 RSS 里找不到这一集，可能太旧或已经删除。可以粘贴节目的 RSS 地址，从列表里选")
    })?;
    Ok(Found {
        show,
        episode,
        whole_show,
        base,
    })
}

fn transcripts(found: &Found) -> impl Iterator<Item = (&str, &Transcript, Kind)> {
    let show = found.show.language.as_deref();
    transcript::choices(&found.episode.transcripts, show)
        .into_iter()
        .map(move |(t, kind)| (transcript::language(t, show), t, kind))
}

/// A feed can change between resolve and run. If the selected language
/// disappears, import the audio alone instead of substituting another language.
pub fn selected_transcript<'a>(
    found: &'a Found,
    requested: Option<&str>,
) -> Option<(&'a str, &'a Transcript, Kind)> {
    let requested = requested?;
    transcripts(found).find(|(lang, _, _)| lang.eq_ignore_ascii_case(requested))
}

/// What the file is saved as, and whether it is a video.
pub fn audio_file(e: &Episode) -> Result<(&'static str, bool), String> {
    let by_url = link::extension(&e.audio);
    let mime = e.audio_type.split(';').next().unwrap_or_default().trim();
    let ext = match (by_url.as_deref(), mime) {
        (Some("mp3"), _) | (_, "audio/mpeg" | "audio/mp3") => "mp3",
        (Some("m4a"), _) | (_, "audio/x-m4a" | "audio/m4a" | "audio/mp4") => "m4a",
        (Some("m4b"), _) => "m4b",
        (Some("aac"), _) | (_, "audio/aac" | "audio/aacp") => "aac",
        (Some("wav"), _) | (_, "audio/wav" | "audio/x-wav") => "wav",
        (Some("flac"), _) | (_, "audio/flac") => "flac",
        (Some("mp4"), _) | (_, "video/mp4") => "mp4",
        (Some("m4v"), _) | (_, "video/x-m4v") => "m4v",
        (Some("mov"), _) | (_, "video/quicktime") => "mov",
        (Some(ext), _) if link::UNPLAYABLE.contains(&ext) => return Err(unplayable()),
        (_, m) if m.contains("ogg") || m.contains("opus") || m.contains("webm") => {
            return Err(unplayable())
        }
        // Many hosts serve MP3 from links with no extension and no type.
        _ => "mp3",
    };
    Ok((ext, matches!(ext, "mp4" | "m4v" | "mov")))
}

fn unplayable() -> String {
    say("这一集是 Ogg / Opus 格式，Shadowing 还放不了").into()
}

/// `import/resolve`'s answer (docs/plugin-dev.md).
pub fn resolved(found: &Found) -> Value {
    let e = &found.episode;
    let subtitles: Vec<Value> = transcripts(found)
        .map(|(lang, _, _)| json!({ "lang": lang, "name": "" }))
        .collect();
    let mut answer = json!({
        "title": if e.title.is_empty() { "podcast" } else { &e.title },
        "subtitles": subtitles,
    });
    let set = |answer: &mut Value, key: &str, value: Value| answer[key] = value;
    if let Some(d) = e.duration {
        set(&mut answer, "duration", json!(d));
    }
    if !found.show.title.is_empty() {
        set(&mut answer, "uploader", json!(found.show.title));
        set(&mut answer, "folder", json!(found.show.title));
    }
    if let Some(lang) = &found.show.language {
        set(&mut answer, "language", json!(lang));
    }
    if e.audio_size > 0 {
        set(&mut answer, "audioSize", json!(e.audio_size));
    }
    if found.whole_show {
        let choices: Vec<Value> = found
            .show
            .episodes
            .iter()
            .take(CHOICES)
            .map(|c| {
                let mut v = json!({ "url": choice_url(&found.base, &c.guid), "title": c.title });
                if let Some(d) = c.duration {
                    v["duration"] = json!(d);
                }
                if let Some(date) = &c.date {
                    v["date"] = json!(date);
                }
                v
            })
            .collect();
        set(&mut answer, "choices", json!(choices));
        set(
            &mut answer,
            "chosen",
            json!(choice_url(&found.base, &e.guid)),
        );
    }
    answer
}

#[cfg(test)]
mod tests {
    use super::*;

    const FEED: &str = include_str!("../fixtures/feed.xml");

    fn web(url: &str) -> Result<String, String> {
        match url {
            "https://feeds.example.fm/show" => Ok(FEED.into()),
            u if u.starts_with("https://itunes.apple.com/lookup?id=42&") => Ok(r#"{"results":[
                {"wrapperType":"track","kind":"podcast","feedUrl":"https://feeds.example.fm/show"},
                {"wrapperType":"podcastEpisode","trackId":7,"episodeGuid":"ep-40"},
                {"wrapperType":"podcastEpisode","trackId":8,"episodeUrl":"https://cdn.example.fm/41.m4a?x"}
            ]}"#
            .into()),
            other => Err(format!("not found: {other}")),
        }
    }

    #[test]
    fn a_feed_gives_the_latest_and_the_others() {
        let found = find("https://feeds.example.fm/show", &mut web).unwrap();
        assert_eq!(found.episode.guid, "ep-42");
        let r = resolved(&found);
        assert_eq!(r["title"], "#42 カフェで注文");
        assert_eq!(r["uploader"], "にほんご Example");
        assert_eq!(r["folder"], "にほんご Example");
        assert_eq!(r["language"], "ja");
        assert_eq!(r["duration"], 1834.0);
        assert_eq!(r["audioSize"], 10_800_000);
        assert_eq!(r["subtitles"], json!([{ "lang": "ja", "name": "" }]));
        assert_eq!(r["choices"].as_array().unwrap().len(), 3);
        assert_eq!(r["choices"][0]["date"], "2026-12-09");
        let second = r["choices"][1]["url"].as_str().unwrap();
        assert_eq!(
            second,
            "https://feeds.example.fm/show#episode=https%3A%2F%2Fcdn.example.fm%2F41.m4a"
        );
        assert_eq!(r["chosen"], r["choices"][0]["url"]);

        // Picking one from the list: the same show, that episode.
        let picked = find(second, &mut web).unwrap();
        assert_eq!(picked.episode.title, "#41 電話 & メール");
        assert_eq!(resolved(&picked)["subtitles"], json!([]));
        assert_eq!(resolved(&picked)["chosen"], second);
    }

    #[test]
    fn bilingual_feed_offers_both_languages_and_downloads_the_selection() {
        let xml = r#"<rss xmlns:podcast="https://podcastindex.org/namespace/1.0">
          <channel><language>en-US</language><item>
            <enclosure url="https://e.fm/story.mp3" />
            <podcast:transcript language="ja-JP" url="https://e.fm/story.json" />
            <podcast:transcript language="ja" url="https://e.fm/story.vtt" />
            <podcast:transcript language="en" url="https://e.fm/story.vtt?lang=en" />
            <podcast:transcript language="fr" url="https://e.fm/story.html" type="text/html" />
          </item></channel></rss>"#;
        let mut found = find("https://e.fm/rss", &mut |_| Ok(xml.into())).unwrap();
        let answer = resolved(&found);
        assert_eq!(answer["language"], "en");
        assert_eq!(
            answer["subtitles"],
            json!([{ "lang": "en", "name": "" }, { "lang": "ja", "name": "" }])
        );
        let (lang, t, kind) = selected_transcript(&found, Some("ja")).unwrap();
        assert_eq!(
            (lang, t.url.as_str(), kind),
            ("ja", "https://e.fm/story.vtt", Kind::Vtt)
        );
        assert_eq!(
            selected_transcript(&found, Some("en")).unwrap().1.url,
            "https://e.fm/story.vtt?lang=en"
        );
        assert!(selected_transcript(&found, None).is_none());
        assert!(selected_transcript(&found, Some("fr")).is_none());
        found
            .episode
            .transcripts
            .retain(|t| t.language.as_deref() != Some("ja"));
        assert!(selected_transcript(&found, Some("ja")).is_none());
    }

    #[test]
    fn unlabelled_tracks_fall_back_to_the_show_language_or_und() {
        let mut found = find("https://feeds.example.fm/show", &mut web).unwrap();
        found.episode.transcripts[1].language = None;
        assert_eq!(
            resolved(&found)["subtitles"],
            json!([{ "lang": "ja", "name": "" }])
        );
        assert!(selected_transcript(&found, Some("ja")).is_some());
        found.show.language = None;
        assert_eq!(
            resolved(&found)["subtitles"],
            json!([{ "lang": "und", "name": "" }])
        );
        assert!(selected_transcript(&found, Some("und")).is_some());
        assert!(selected_transcript(&found, Some("en")).is_none());
    }

    #[test]
    fn apple_episode_links() {
        let found = find("https://podcasts.apple.com/jp/podcast/x/id42?i=7", &mut web).unwrap();
        assert_eq!(found.episode.guid, "ep-40");
        assert!(
            resolved(&found).get("choices").is_none(),
            "one episode was named"
        );
        // No guid from Apple: matched by its audio.
        assert_eq!(
            find("https://podcasts.apple.com/jp/podcast/x/id42?i=8", &mut web)
                .unwrap()
                .episode
                .guid,
            "https://cdn.example.fm/41.m4a"
        );
        assert!(
            find("https://podcasts.apple.com/jp/podcast/x/id42?i=9", &mut web)
                .unwrap_err()
                .contains("找不到这一集")
        );
        // The show: like its feed.
        let show = find("https://podcasts.apple.com/jp/podcast/x/id42", &mut web).unwrap();
        assert_eq!(show.episode.guid, "ep-42");
        assert!(resolved(&show)["choices"][0]["url"]
            .as_str()
            .unwrap()
            .starts_with("https://podcasts.apple.com/jp/podcast/x/id42#episode="));
    }

    #[test]
    fn audio_links() {
        let found = find("https://cdn.example.fm/shows/ep%2042.mp3?token=1", &mut web).unwrap();
        assert_eq!(found.episode.title, "ep 42");
        let r = resolved(&found);
        assert!(r.get("choices").is_none() && r.get("uploader").is_none());
        assert_eq!(audio_file(&found.episode).unwrap(), ("mp3", false));
    }

    #[test]
    fn file_types() {
        let ep = |url: &str, mime: &str| Episode {
            audio: url.into(),
            audio_type: mime.into(),
            ..Default::default()
        };
        assert_eq!(
            audio_file(&ep("https://e.fm/a", "audio/x-m4a")).unwrap(),
            ("m4a", false)
        );
        assert_eq!(
            audio_file(&ep("https://e.fm/a.mp4", "")).unwrap(),
            ("mp4", true)
        );
        assert_eq!(
            audio_file(&ep("https://e.fm/redirect/a", "")).unwrap(),
            ("mp3", false)
        );
        assert!(audio_file(&ep("https://e.fm/a.opus", "")).is_err());
        assert!(audio_file(&ep("https://e.fm/a", "audio/ogg")).is_err());
    }

    #[test]
    fn marks_round_trip() {
        let url = choice_url("https://e.fm/rss", "tag:e.fm,2026:#42 ü");
        assert_eq!(
            split(&url),
            (
                "https://e.fm/rss".into(),
                Some("tag:e.fm,2026:#42 ü".into())
            )
        );
        assert_eq!(
            split("https://e.fm/rss#top"),
            ("https://e.fm/rss".into(), None)
        );
    }

    #[test]
    fn errors_say_what_happened() {
        assert!(find("https://feeds.example.fm/none", &mut web)
            .unwrap_err()
            .contains("not found"));
        let empty =
            |_: &str| Ok::<_, String>("<rss><channel><title>x</title></channel></rss>".to_string());
        assert!(find("https://e.fm/rss", &mut { empty })
            .unwrap_err()
            .contains("没有可以下载的单集"));
    }
}
