//! One piece of audio → OpenAI-compatible `/audio/transcriptions` (Groq,
//! OpenAI whisper-1, self-hosted servers) with word and segment timestamps.

use super::sentences::{Segment, Verbose, Word};
use super::{cancelled_error, pcm, Piece, PieceProgress, Transcriber};
use crate::ai::http::Endpoint;
use crate::ai::Target;
use reqwest::multipart::{Form, Part};
use serde_json::Value;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

/// Uploading 19 MB and transcribing 10 minutes can take a while on a slow line.
const REQUEST_TIMEOUT: Duration = Duration::from_secs(600);
const ATTEMPTS: u32 = 3;

pub struct Cloud<'a> {
    endpoint: Endpoint<'a>,
    model: &'a str,
}

impl<'a> Cloud<'a> {
    pub fn new(target: &'a Target, model: &'a str) -> Self {
        Self {
            endpoint: target.endpoint(),
            model,
        }
    }
}

impl Transcriber for Cloud<'_> {
    fn transcribe(&mut self, piece: &Piece, _: PieceProgress) -> Result<Verbose, String> {
        let wav = pcm::wav_bytes(piece.samples);
        tauri::async_runtime::block_on(async {
            tokio::select! {
                r = request(&self.endpoint, self.model, piece, &wav) => r,
                _ = cancelled(piece.cancel) => Err(cancelled_error()),
            }
        })
    }
}

async fn cancelled(flag: &AtomicBool) {
    while !flag.load(Ordering::Relaxed) {
        tokio::time::sleep(Duration::from_millis(200)).await;
    }
}

async fn request(
    endpoint: &Endpoint<'_>,
    model: &str,
    req: &Piece<'_>,
    wav: &[u8],
) -> Result<Verbose, String> {
    let build = || {
        let file = Part::bytes(wav.to_vec())
            .file_name("audio.wav")
            .mime_str("audio/wav")
            .expect("static mime type");
        let mut form = Form::new()
            .part("file", file)
            .text("model", model.to_string())
            .text("response_format", "verbose_json")
            .text("timestamp_granularities[]", "word")
            .text("timestamp_granularities[]", "segment")
            .text("temperature", "0");
        if let Some(lang) = req.language {
            form = form.text("language", lang.to_string());
        }
        if !req.prompt.is_empty() {
            form = form.text("prompt", req.prompt.to_string());
        }
        endpoint
            .post("/audio/transcriptions")
            .multipart(form)
            .timeout(REQUEST_TIMEOUT)
    };
    let body = endpoint.send_retrying(build, ATTEMPTS).await?;
    let name = endpoint.name;
    parse(&body).ok_or_else(|| {
        tr!(
            "{name} 没有返回带时间的结果，请确认模型支持 verbose_json（比如 whisper 系列）",
            "{name} didn't return timed results. Make sure the model supports verbose_json (the whisper models do)."
        )
    })
}

/// A 200 can still be a provider error or plain untimed JSON. Never let one
/// such piece look like silence in an otherwise successful transcription.
fn parse(body: &str) -> Option<Verbose> {
    let mut reply: Value = serde_json::from_str(body).ok()?;
    if !reply["error"].is_null() {
        return None;
    }
    let has_segments = reply["segments"].is_array();
    let mut segments: Vec<Segment> = match reply.get_mut("segments") {
        Some(items) if !items.is_null() => serde_json::from_value(items.take()).ok()?,
        _ => Vec::new(),
    };
    if segments.iter().any(|s| s.start < 0.0 || s.end < s.start)
        || !segments.is_sorted_by_key(|s| s.start)
    {
        return None;
    }

    // Word times are optional. A malformed list must not distort the time
    // scale or throw away an otherwise usable set of timed segments.
    let has_words = reply["words"].as_array().is_some_and(|v| !v.is_empty());
    let words = reply
        .get_mut("words")
        .and_then(|items| serde_json::from_value::<Vec<Word>>(items.take()).ok())
        .filter(|items| {
            items.iter().all(|w| w.start >= 0.0 && w.end >= w.start)
                && items.is_sorted_by_key(|w| w.start)
                && items
                    .iter()
                    .any(|w| w.word.chars().any(char::is_alphanumeric))
        })
        .unwrap_or_default();
    if segments.iter().all(|s| s.text.trim().is_empty()) {
        let text = reply["text"].as_str().map(str::trim);
        if let Some(text) = text.filter(|s| !s.is_empty()) {
            // Some servers give the full text and only word timestamps.
            segments = vec![Segment {
                text: text.into(),
                start: words.first()?.start,
                end: words.last()?.end,
                avg_logprob: None,
                no_speech_prob: None,
            }];
        } else if has_words || (!has_segments && text.is_none()) {
            return None;
        }
    }
    Some(Verbose { segments, words })
}

/// Prompt for the first piece. Whisper copies the style of its prompt; without
/// one, English often comes back with no punctuation (one endless "sentence").
pub fn style_prompt(language: Option<&str>) -> String {
    match language.unwrap_or("") {
        "ja" => "こんにちは。今日は、いい天気ですね。",
        "zh" => "你好。今天的天气，真不错。",
        "ko" => "안녕하세요. 오늘은 날씨가 좋네요.",
        "en" => "Hello, everyone. Welcome to today's lesson.",
        "fr" => "Bonjour à tous. Bienvenue à la leçon d'aujourd'hui.",
        "de" => "Hallo zusammen. Willkommen zur heutigen Lektion.",
        "es" => "Hola a todos. Bienvenidos a la lección de hoy.",
        _ => "",
    }
    .to_string()
}

/// The last ~100 characters of text, cut at a word boundary where there is one.
pub fn tail_prompt(text: &str) -> String {
    let chars: Vec<char> = text.trim().chars().collect();
    let from = chars.len().saturating_sub(100);
    let tail: String = chars[from..].iter().collect();
    match tail.find(' ') {
        Some(i) if from > 0 && i < 30 => tail[i + 1..].to_string(),
        _ => tail,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn explicit_silence_is_distinct_from_an_incompatible_reply() {
        for body in [r#"{"text":""}"#, r#"{"segments":[]}"#] {
            assert!(parse(body).unwrap().segments.is_empty());
        }
        for body in [
            "{}",
            r#"{"error":{"message":"unavailable"},"segments":[]}"#,
            r#"{"text":"speech","segments":[]}"#,
            r#"{"segments":[{"text":"Hello","start":1,"end":0}]}"#,
            r#"{"segments":[{"text":"Hello","start":0}]}"#,
            r#"{"text":"Hi there","words":[{"word":"Hi","start":1,"end":2},{"word":"there","start":0,"end":0.5}]}"#,
        ] {
            assert!(parse(body).is_none(), "{body}");
        }
    }

    #[test]
    fn word_only_timing_uses_the_returned_text() {
        let got = parse(r#"{"text":"Hi!","words":[{"word":"Hi","start":0.3,"end":1}]}"#).unwrap();
        assert_eq!(got.segments[0].text, "Hi!");
        assert_eq!((got.segments[0].start, got.segments[0].end), (0.3, 1.0));
    }

    #[test]
    fn malformed_optional_words_do_not_shift_other_pieces() {
        use crate::transcribe::sentences::build;
        let first = parse(r#"{"segments":[{"text":"Hi.","start":0.1,"end":1}],"words":[{"word":"Hi","start":0.3,"end":0.8}]}"#).unwrap();
        let second = parse(r#"{"segments":[{"text":"Bye.","start":0.2,"end":1}],"words":[{"word":"Bye","start":0}]}"#).unwrap();
        assert!(second.words.is_empty());
        let got = build(vec![(0.0, first), (10.0, second)], &[]);
        assert_eq!(got.len(), 2);
        assert_eq!((got[0].start, got[0].end), (0.1, 1.0));
        assert_eq!((got[1].start, got[1].end), (10.2, 11.0));
        assert!(got.iter().all(|s| s.times.is_empty()));
    }

    #[test]
    fn prompt_is_the_tail_of_the_text() {
        assert_eq!(tail_prompt(" short "), "short");
        let long = "word ".repeat(40);
        let p = tail_prompt(&long);
        assert!(p.len() <= 100 && p.starts_with("word"), "{p}");
        let ja = "あ".repeat(150);
        assert_eq!(tail_prompt(&ja).chars().count(), 100);
    }
}
