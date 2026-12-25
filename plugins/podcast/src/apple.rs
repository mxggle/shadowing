//! Apple Podcasts links: the iTunes Lookup API (public, no key) names the show's
//! RSS feed and lists its recent episodes, with the guid each has in the feed.

use crate::words::say;
use serde::Deserialize;

/// Up to 200 recent episodes come with the show (the API's maximum).
pub fn lookup_url(show: u64) -> String {
    format!("https://itunes.apple.com/lookup?id={show}&entity=podcastEpisode&limit=200")
}

#[derive(Debug, Default, PartialEq)]
pub struct Lookup {
    pub feed: Option<String>,
    pub episodes: Vec<AppleEpisode>,
}

#[derive(Debug, Default, PartialEq)]
pub struct AppleEpisode {
    pub id: u64,
    pub guid: Option<String>,
    pub audio: Option<String>,
    pub title: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Result_ {
    #[serde(default)]
    wrapper_type: String,
    #[serde(default)]
    kind: String,
    feed_url: Option<String>,
    track_id: Option<u64>,
    episode_guid: Option<String>,
    episode_url: Option<String>,
    track_name: Option<String>,
}

#[derive(Deserialize)]
struct Answer {
    #[serde(default)]
    results: Vec<Result_>,
}

pub fn parse(json: &str) -> Result<Lookup, String> {
    let answer: Answer =
        serde_json::from_str(json).map_err(|_| say("Apple Podcasts 的回答看不懂").to_string())?;
    let mut lookup = Lookup::default();
    for r in answer.results {
        if r.kind == "podcast" || (r.wrapper_type == "track" && r.feed_url.is_some()) {
            lookup.feed = lookup.feed.or(r.feed_url);
        } else if r.wrapper_type == "podcastEpisode" {
            if let Some(id) = r.track_id {
                lookup.episodes.push(AppleEpisode {
                    id,
                    guid: r.episode_guid,
                    audio: r.episode_url,
                    title: r.track_name,
                });
            }
        }
    }
    Ok(lookup)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_feed_and_episodes() {
        let json = r##"{"resultCount":3,"results":[
          {"wrapperType":"track","kind":"podcast","collectionId":42,"feedUrl":"https://feeds.example.fm/show","collectionName":"Show"},
          {"wrapperType":"podcastEpisode","kind":"podcast-episode","trackId":7,"episodeGuid":"ep-42","episodeUrl":"https://cdn.example.fm/42.mp3","trackName":"#42"},
          {"wrapperType":"podcastEpisode","trackId":8,"trackName":"#41"}
        ]}"##;
        let l = parse(json).unwrap();
        assert_eq!(l.feed.as_deref(), Some("https://feeds.example.fm/show"));
        assert_eq!(l.episodes.len(), 2);
        assert_eq!(l.episodes[0].guid.as_deref(), Some("ep-42"));
        assert_eq!(
            l.episodes[1],
            AppleEpisode {
                id: 8,
                title: Some("#41".into()),
                ..Default::default()
            }
        );
    }

    #[test]
    fn no_show() {
        assert_eq!(
            parse(r#"{"resultCount":0,"results":[]}"#).unwrap(),
            Lookup::default()
        );
        assert!(parse("<html>").is_err());
    }

    #[test]
    fn asks_for_the_most_episodes() {
        assert_eq!(
            lookup_url(42),
            "https://itunes.apple.com/lookup?id=42&entity=podcastEpisode&limit=200"
        );
    }
}
