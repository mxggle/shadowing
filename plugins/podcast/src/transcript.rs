//! The transcript a feed links for an episode, as a subtitle file the app reads
//! (SRT or WebVTT). Only kinds with times can be used: HTML and plain text are
//! the words without when they are said.

use crate::feed::Transcript;
use crate::words::say;
use serde::Deserialize;

/// Preference order within a language: VTT and SRT can be kept as-is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub enum Kind {
    Vtt,
    Srt,
    Json,
}

impl Kind {
    pub fn of(t: &Transcript) -> Option<Kind> {
        let mime = t.mime.split(';').next().unwrap_or_default().trim();
        let by_mime = match mime {
            "text/vtt" | "text/webvtt" => Some(Kind::Vtt),
            "application/x-subrip" | "application/srt" | "text/srt" | "text/x-srt" => {
                Some(Kind::Srt)
            }
            "application/json" | "text/json" => Some(Kind::Json),
            _ => None,
        };
        by_mime.or_else(|| match crate::link::extension(&t.url)?.as_str() {
            "vtt" => Some(Kind::Vtt),
            "srt" => Some(Kind::Srt),
            "json" => Some(Kind::Json),
            _ => None,
        })
    }

    /// The extension the file is saved with (JSON becomes WebVTT).
    pub fn extension(self) -> &'static str {
        match self {
            Kind::Srt => "srt",
            Kind::Vtt | Kind::Json => "vtt",
        }
    }
}

/// The same fallback is used to offer a language and to find it again at download.
pub fn language<'a>(t: &'a Transcript, show: Option<&'a str>) -> &'a str {
    t.language.as_deref().or(show).unwrap_or("und")
}

/// One usable timed link per language, with the show's default first. Keep the
/// first link when a feed repeats the same format in the same language.
pub fn choices<'a>(
    transcripts: &'a [Transcript],
    show: Option<&str>,
) -> Vec<(&'a Transcript, Kind)> {
    let mut choices: Vec<_> = transcripts
        .iter()
        .filter(|t| crate::link::parts(&t.url).is_some())
        .filter_map(|t| Some((t, Kind::of(t)?)))
        .collect();
    choices.sort_by_key(|(t, kind)| (show.is_some_and(|s| language(t, show) != s), *kind));
    let mut seen = std::collections::HashSet::new();
    choices.retain(|(t, _)| seen.insert(language(t, show)));
    choices
}

/// Default timed transcript for callers checking availability without a selection.
pub fn pick<'a>(
    transcripts: &'a [Transcript],
    language: Option<&str>,
) -> Option<(&'a Transcript, Kind)> {
    choices(transcripts, language).into_iter().next()
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Segment {
    start_time: f64,
    end_time: f64,
    #[serde(default)]
    body: String,
    #[serde(default)]
    speaker: Option<String>,
}

#[derive(Deserialize)]
struct JsonTranscript {
    segments: Vec<Segment>,
}

/// A cue ends after this, or at the end of a sentence, a pause or a new speaker.
const MAX_CUE: f64 = 15.0;
const PAUSE: f64 = 1.0;

fn ends_sentence(text: &str) -> bool {
    text.trim_end()
        .trim_end_matches(['"', '\'', '」', '』', ')', '）', '”'])
        .ends_with(['.', '?', '!', '。', '？', '！', '…'])
}

/// No space between words of scripts written without them (Japanese, Chinese).
fn spaced(c: char) -> bool {
    !matches!(c as u32,
        0x3000..=0x30FF | 0x3400..=0x4DBF | 0x4E00..=0x9FFF | 0xF900..=0xFAFF | 0xFF00..=0xFFEF)
}

fn join(text: &mut String, piece: &str) {
    let piece = piece.trim();
    if piece.is_empty() {
        return;
    }
    let gap = match (text.chars().last(), piece.chars().next()) {
        (Some(a), Some(b)) => spaced(a) || spaced(b),
        _ => false,
    };
    if gap && !piece.starts_with([',', '.', '?', '!', ';', ':']) {
        text.push(' ');
    }
    text.push_str(piece);
}

fn stamp(seconds: f64) -> String {
    let ms = (seconds.max(0.0) * 1000.0).round() as u64;
    format!(
        "{:02}:{:02}:{:02}.{:03}",
        ms / 3_600_000,
        ms / 60_000 % 60,
        ms / 1000 % 60,
        ms % 1000
    )
}

/// Podcasting 2.0's JSON transcript (often one segment per word) as WebVTT,
/// the words gathered into sentences.
pub fn json_to_vtt(json: &str) -> Result<String, String> {
    let parsed: JsonTranscript =
        serde_json::from_str(json).map_err(|_| say("节目的字幕文件看不懂").to_string())?;
    let mut out = String::from("WEBVTT\n");
    let mut cue: Option<(f64, f64, String)> = None;
    let mut speaker: Option<String> = None;
    let flush = |out: &mut String, cue: &mut Option<(f64, f64, String)>| {
        if let Some((start, end, text)) = cue.take() {
            if !text.is_empty() && end > start {
                out.push_str(&format!(
                    "\n{} --> {}\n{}\n",
                    stamp(start),
                    stamp(end),
                    text
                ));
            }
        }
    };
    for seg in parsed.segments {
        if !(seg.start_time.is_finite() && seg.end_time.is_finite())
            || seg.end_time < seg.start_time
        {
            continue;
        }
        let new_speaker = seg.speaker.is_some() && seg.speaker != speaker;
        if let Some((start, end, _)) = &cue {
            if new_speaker || seg.start_time - end > PAUSE || seg.end_time - start > MAX_CUE {
                flush(&mut out, &mut cue);
            }
        }
        if seg.speaker.is_some() {
            speaker = seg.speaker.clone();
        }
        let (_, end, text) = cue.get_or_insert((seg.start_time, seg.end_time, String::new()));
        *end = seg.end_time;
        join(text, &seg.body);
        if ends_sentence(&seg.body) {
            flush(&mut out, &mut cue);
        }
    }
    flush(&mut out, &mut cue);
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tr(url: &str, mime: &str, lang: Option<&str>) -> Transcript {
        Transcript {
            url: url.into(),
            mime: mime.into(),
            language: lang.map(Into::into),
        }
    }

    #[test]
    fn picks_one_with_times() {
        let list = [
            tr("https://e.fm/1.html", "text/html", None),
            tr("https://e.fm/1.json", "application/json", Some("ja")),
            tr("https://e.fm/1.srt", "application/x-subrip", Some("en")),
            tr("https://e.fm/1.vtt", "", Some("ja")),
        ];
        assert_eq!(
            pick(&list, Some("ja")).map(|(t, k)| (t.url.as_str(), k)),
            Some(("https://e.fm/1.vtt", Kind::Vtt))
        );
        assert_eq!(
            pick(&list, Some("en")).map(|(t, k)| (t.url.as_str(), k)),
            Some(("https://e.fm/1.srt", Kind::Srt))
        );
        assert_eq!(pick(&list[..1], None), None, "HTML has no times");
        assert_eq!(
            pick(
                &[tr("https://e.fm/t", "text/vtt; charset=utf-8", None)],
                None
            )
            .map(|p| p.1),
            Some(Kind::Vtt)
        );
    }

    #[test]
    fn best_usable_format_is_chosen_separately_per_language() {
        let list = [
            tr("https://e.fm/en.json", "", Some("en")),
            tr("https://e.fm/en.srt", "", None),
            tr("", "text/vtt", Some("en")),
            tr("https://e.fm/ja.srt", "", Some("ja")),
            tr("https://e.fm/ja.vtt", "", Some("ja")),
            tr("https://e.fm/alternative.vtt", "", Some("ja")),
            tr("https://e.fm/fr.json", "", Some("fr")),
        ];
        assert_eq!(
            choices(&list, Some("en")),
            vec![
                (&list[1], Kind::Srt),
                (&list[4], Kind::Vtt),
                (&list[6], Kind::Json)
            ]
        );
    }

    #[test]
    fn words_become_sentences() {
        let json = r#"{"version":"1.0.0","segments":[
          {"speaker":"A","startTime":0.5,"endTime":0.9,"body":"Hello"},
          {"speaker":"A","startTime":0.9,"endTime":1.2,"body":"there"},
          {"speaker":"A","startTime":1.2,"endTime":1.6,"body":"."},
          {"speaker":"A","startTime":1.7,"endTime":2.0,"body":"Next"},
          {"speaker":"B","startTime":2.1,"endTime":2.6,"body":"Hi!"},
          {"startTime":5.0,"endTime":6.0,"body":"Later"},
          {"startTime":7.0,"endTime":6.5,"body":"broken"}
        ]}"#;
        assert_eq!(
            json_to_vtt(json).unwrap(),
            "WEBVTT\n\n00:00:00.500 --> 00:00:01.600\nHello there.\n\n00:00:01.700 --> 00:00:02.000\nNext\n\
             \n00:00:02.100 --> 00:00:02.600\nHi!\n\n00:00:05.000 --> 00:00:06.000\nLater\n"
        );
    }

    #[test]
    fn japanese_without_spaces_and_long_cues_split() {
        let json = r#"{"segments":[
          {"startTime":0,"endTime":1,"body":"今日は"},
          {"startTime":1,"endTime":2,"body":"いい天気"},
          {"startTime":2,"endTime":3,"body":"ですね。"},
          {"startTime":3,"endTime":10,"body":"a"},
          {"startTime":10,"endTime":19,"body":"b"}
        ]}"#;
        let vtt = json_to_vtt(json).unwrap();
        assert!(vtt.contains("\n今日はいい天気ですね。\n"), "{vtt}");
        assert!(vtt.contains("00:00:03.000 --> 00:00:10.000\na\n"), "{vtt}");
        assert!(vtt.contains("00:00:10.000 --> 00:00:19.000\nb\n"), "{vtt}");
        assert!(json_to_vtt("[]").is_err());
    }

    #[test]
    fn stamps() {
        assert_eq!(stamp(3723.0456), "01:02:03.046");
        assert_eq!(stamp(-1.0), "00:00:00.000");
    }
}
