//! A read-only search over one small batch of the library. Resolve subtitles
//! through the same approval checks and bilingual settings as the player.

use crate::{audio::Player, record::original, transcript, AppState};
use serde::Serialize;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

const MAX_TRACKS: usize = 20;
const MAX_QUERY: usize = 120;

#[derive(Serialize)]
pub struct PhraseHit {
    path: String,
    index: usize,
    text: String,
    start: f64,
    end: f64,
}

fn normalized(text: &str) -> String {
    icu_normalizer::ComposingNormalizerBorrowed::new_nfkc()
        .normalize(text)
        .to_lowercase()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

fn search(state: &AppState, paths: Vec<String>, query: &str) -> Vec<PhraseHit> {
    if query.chars().nth(MAX_QUERY).is_some() {
        return vec![];
    }
    let needle = normalized(query);
    if needle.is_empty() {
        return vec![];
    }
    let mut seen = std::collections::HashSet::new();
    paths
        .into_iter()
        .take(MAX_TRACKS)
        .filter(|path| seen.insert(path.clone()))
        .filter_map(|path| {
            // A moved, unavailable or unapproved track cannot block the rest.
            let transcript = transcript::for_track(state, &path).ok()??;
            let (index, sentence) = transcript
                .sentences
                .into_iter()
                .enumerate()
                .find(|(_, line)| normalized(&line.text).contains(&needle))?;
            Some(PhraseHit {
                path,
                index,
                text: sentence.text,
                start: sentence.start,
                end: sentence.end,
            })
        })
        .collect()
}

#[tauri::command]
pub async fn phrase_search(
    app: AppHandle,
    paths: Vec<String>,
    query: String,
) -> Result<Vec<PhraseHit>, String> {
    crate::plugins::exercise_dir(&app.state::<AppState>(), "phrases")?;
    tauri::async_runtime::spawn_blocking(move || search(&app.state::<AppState>(), paths, &query))
        .await
        .map_err(|e| e.to_string())
}

// Recorder clips count up from 1. Preview ids occupy the high half and
// never go to the webview (which only receives duration).
const PREVIEW: u64 = 1 << 63;
const MAX_SECONDS: f64 = 30.0;

#[derive(Default)]
struct Preview {
    generation: u64,
    playing: Option<u64>,
}

impl Preview {
    // Starting another request also cancels the previous decode. The engine
    // checks the id itself so a queued stop cannot interrupt a newer take.
    fn cancel(&mut self, stop: impl FnOnce(u64) -> Result<(), String>) -> Result<u64, String> {
        self.generation += 1;
        if let Some(id) = self.playing {
            stop(id)?;
            self.playing = None;
        }
        Ok(PREVIEW | self.generation)
    }

    fn start(&mut self, id: u64, play: impl FnOnce() -> Result<(), String>) -> Result<(), String> {
        if id != PREVIEW | self.generation {
            return Err(crate::transcribe::cancelled_error());
        }
        play()?;
        self.playing = Some(id);
        Ok(())
    }
}

#[derive(Default)]
pub struct Previews(Mutex<Preview>);

fn cut(
    state: &AppState,
    path: &str,
    index: usize,
    text: &str,
    rate: u32,
) -> Result<Vec<f32>, String> {
    let (file, key, dir) = transcript::authorize(state, path)?;
    let transcript = transcript::current(state, &file, &dir, &key).ok_or(crate::i18n::pick(
        "这个音频没有字幕",
        "This audio has no subtitles.",
    ))?;
    let sentence = transcript
        .sentences
        .get(index)
        .filter(|s| s.text == text)
        .ok_or(crate::i18n::pick(
            "这一句刚被修改过，请再试一次",
            "This sentence was just edited. Try again.",
        ))?;
    let start = sentence.start.max(0.0);
    let end = sentence.end.min(start + MAX_SECONDS);
    let invalid = crate::i18n::pick("无效的时间", "Invalid time");
    if !sentence.start.is_finite() || !sentence.end.is_finite() || start >= end || rate == 0 {
        return Err(invalid.into());
    }
    let samples = original::clip(&file, start, end, rate)?;
    if samples.is_empty() {
        return Err(invalid.into());
    }
    Ok(samples)
}

#[tauri::command]
pub async fn phrase_preview(
    app: AppHandle,
    path: String,
    index: usize,
    text: String,
) -> Result<f64, String> {
    crate::plugins::exercise_dir(&app.state::<AppState>(), "phrases")?;
    let player = app.state::<Player>();
    let previews = app.state::<Previews>();
    let id = previews
        .0
        .lock()
        .unwrap()
        .cancel(|old| player.stop_clip_if(old))?;
    let track = player.status().path;
    let rate = player.device_rate();
    let worker = app.clone();
    let samples = tauri::async_runtime::spawn_blocking(move || {
        cut(&worker.state::<AppState>(), &path, index, &text, rate)
    })
    .await
    .map_err(|e| e.to_string())??;
    let duration = samples.len() as f64 / rate as f64;
    // Serialize the final check and enqueue with cancellation. Decoding and
    // disk access above never hold the lock or load a track into the player.
    previews.0.lock().unwrap().start(id, || {
        if player.status().path != track
            || player.device_rate() != rate
            || player.clip().is_some_and(|(clip, _)| clip & PREVIEW == 0)
        {
            return Err(crate::transcribe::cancelled_error());
        }
        player.play_clip(id, samples, rate)
    })?;
    Ok(duration)
}

#[tauri::command]
pub fn phrase_stop(previews: State<'_, Previews>, player: State<'_, Player>) -> Result<(), String> {
    previews
        .0
        .lock()
        .unwrap()
        .cancel(|id| player.stop_clip_if(id))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{library, store};
    use std::fs;
    use std::path::Path;

    fn track(dir: &Path, name: &str) -> String {
        let audio = dir.join(format!("{name}.mp3"));
        fs::write(&audio, b"x").unwrap();
        fs::write(audio.with_extension("srt"),
            "1\n00:00:00,000 --> 00:00:01,000\nStart\n\n2\n00:00:01,500 --> 00:00:03,000\nHow about Friday?\n\n3\n00:00:04,000 --> 00:00:05,000\nHow about now?\n"
        ).unwrap();
        audio.to_string_lossy().into_owned()
    }

    fn approved(dir: &Path) -> AppState {
        let data = store::Persisted {
            folder: Some(library::canonical(dir).unwrap()),
            ..Default::default()
        };
        AppState::new(dir.join("state.json"), data, None)
    }

    #[test]
    fn normalizes_width_case_accents_and_spacing() {
        assert_eq!(normalized("  ＣＡＦＥ\u{301}　\tﾊﾟﾝ\n"), "café パン");
        assert_eq!(normalized(" two   words "), "two words");
        assert_ne!(normalized("a part"), normalized("apart"));
    }

    #[test]
    fn skips_unavailable_and_unauthorized_tracks_and_keeps_original_cues() {
        let folder = tempfile::tempdir().unwrap();
        let other = tempfile::tempdir().unwrap();
        let state = approved(folder.path());
        let first = track(folder.path(), "one");
        let second = track(folder.path(), "two");
        let outside = track(other.path(), "outside");
        let missing = folder
            .path()
            .join("missing.mp3")
            .to_string_lossy()
            .into_owned();
        let paths = vec![
            outside,
            second.clone(),
            missing,
            first.clone(),
            second.clone(),
        ];
        let hits = search(&state, paths, "  ＨＯＷ\tabout ");
        assert_eq!(hits.len(), 2);
        assert_eq!(hits[0].path, second);
        assert_eq!(hits[1].path, first);
        assert_eq!(hits[0].index, 1);
        assert_eq!(hits[0].text, "How about Friday?");
        assert_eq!((hits[0].start, hits[0].end), (1.5, 3.0));
        assert!(!folder.path().join("transcripts").exists());
        assert!(!folder.path().join("state.json").exists());
    }

    #[test]
    fn bounds_the_batch_and_query() {
        let folder = tempfile::tempdir().unwrap();
        let state = approved(folder.path());
        let track = track(folder.path(), "test");
        let mut paths = vec![String::new(); MAX_TRACKS];
        paths.push(track.clone());
        assert!(search(&state, paths, "start").is_empty());
        for query in ["", "　 \t", &format!("{}start", " ".repeat(MAX_QUERY))] {
            assert!(search(&state, vec![track.clone()], query).is_empty());
        }
    }

    #[test]
    fn stopped_or_superseded_decodes_cannot_start() {
        let mut preview = Preview::default();
        let first = preview.cancel(|_| panic!()).unwrap();
        let second = preview.cancel(|_| panic!()).unwrap();
        assert!(preview.start(first, || panic!()).is_err());
        preview.start(second, || Ok(())).unwrap();
        let third = preview
            .cancel(|id| {
                assert_eq!(id, second);
                Ok(())
            })
            .unwrap();
        preview.cancel(|_| panic!()).unwrap();
        assert!(preview.start(third, || panic!()).is_err());
        assert!(preview.playing.is_none());
    }

    #[test]
    fn preview_checks_the_current_text_and_limits_the_decoded_span() {
        let folder = tempfile::tempdir().unwrap();
        let file = folder.path().join("preview.wav");
        let spec = hound::WavSpec {
            channels: 1,
            sample_rate: 8_000,
            bits_per_sample: 16,
            sample_format: hound::SampleFormat::Int,
        };
        let mut wav = hound::WavWriter::create(&file, spec).unwrap();
        for _ in 0..(32 * 8_000) {
            wav.write_sample(100_i16).unwrap();
        }
        wav.finalize().unwrap();
        fs::write(
            file.with_extension("srt"),
            "1\n00:00:01,000 --> 00:00:32,000\nOriginal\n",
        )
        .unwrap();
        let path = file.to_str().unwrap();
        let state = approved(folder.path());
        assert!(cut(&state, path, 0, "Edited", 8_000).is_err());
        assert!(cut(&state, path, 1, "Original", 8_000).is_err());
        assert_eq!(
            cut(&state, path, 0, "Original", 8_000).unwrap().len(),
            30 * 8_000
        );
        let other = tempfile::tempdir().unwrap();
        assert!(cut(&approved(other.path()), path, 0, "Original", 8_000).is_err());
    }
}
