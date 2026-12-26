//! First-run guide: what the learner chose and has done, plus the bundled
//! sample clips used for the hands-on practice and the AI setup test.

use crate::library::{self, Track};
use crate::AppState;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use tauri::{Manager, State};

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Guide {
    /// The welcome screen was answered (or skipped).
    pub welcomed: bool,
    /// "ja", "en" or "other": picks the sample clip and the default language.
    pub language: String,
    /// The practice on the sample was finished or skipped.
    pub practiced: bool,
    /// Contextual tips already shown once.
    pub tips: Vec<String>,
    /// The version whose 新功能 the learner has seen ("" before that was remembered).
    pub seen_version: String,
}

#[tauri::command]
pub fn guide_save(state: State<AppState>, guide: Guide) -> Result<(), String> {
    state.update(|d| d.guide = guide)
}

/// Where the bundled samples live (inside the .app, or beside the debug binary).
///
/// Tauri only treats a binary as a dev build when its folder sits under a directory
/// literally named `target`, so with a custom `CARGO_TARGET_DIR` (e.g. `shared-target`)
/// `resource_dir` points into a missing `Contents/Resources`. Debug builds therefore
/// also look beside the binary and in the source tree.
pub fn samples_dir(app: &tauri::AppHandle) -> Option<PathBuf> {
    let mut candidates: Vec<PathBuf> = app
        .path()
        .resource_dir()
        .map(|dir| dir.join("samples"))
        .into_iter()
        .collect();
    if cfg!(debug_assertions) {
        if let Some(beside) = std::env::current_exe()
            .ok()
            .and_then(|exe| Some(exe.parent()?.join("samples")))
        {
            candidates.push(beside);
        }
        candidates.push(Path::new(env!("CARGO_MANIFEST_DIR")).join("samples"));
    }
    // A shared target folder can hold another project's `samples`, so only take one with our clips.
    candidates
        .into_iter()
        .filter_map(|dir| library::canonical(&dir).ok())
        .find(|dir| sample_in(dir, "ja").is_some() && sample_in(dir, "en").is_some())
}

/// The sample clip for a learning language; anything but Japanese gets English.
pub fn sample_in(dir: &Path, language: &str) -> Option<Track> {
    let sub = if language == "ja" { "ja" } else { "en" };
    library::scan(&dir.join(sub))
        .ok()?
        .tracks
        .into_iter()
        .next()
}

/// A separate, read-only list. Leave the learner's selected folder alone.
fn scenes_in(samples: &Path) -> Option<Vec<Track>> {
    let dir = library::resolve_inside(samples, &samples.join("scenes"))?;
    let tracks = library::scan(&dir).ok()?.tracks;
    Some(
        tracks
            .into_iter()
            .filter(|track| {
                let audio = Path::new(&track.path);
                library::is_audio(audio)
                    && library::resolve_inside(&dir, &audio.with_extension("srt")).is_some()
            })
            .collect(),
    )
}

#[tauri::command]
pub fn scene_tracks(state: State<AppState>) -> Vec<Track> {
    let Some(plugin) = crate::plugins::installed(&state).into_iter().find(|p| {
        matches!(
            p.manifest.exercise,
            Some(crate::plugins::exercise::Exercise::Scenes { .. })
        )
    }) else {
        return vec![];
    };
    let Some(crate::plugins::exercise::Exercise::Scenes { lessons }) = plugin.manifest.exercise
    else {
        return vec![];
    };
    let tracks = scenes_in(&plugin.dir).unwrap_or_default();
    lessons
        .iter()
        .filter_map(|name| tracks.iter().find(|t| &t.name == name).cloned())
        .collect()
}

#[tauri::command]
pub fn sample_track(state: State<AppState>, language: String) -> Result<Track, String> {
    state
        .samples
        .as_deref()
        .and_then(|dir| sample_in(dir, &language))
        .ok_or_else(|| {
            crate::i18n::pick(
                "找不到示例音频，请重新安装应用",
                "Couldn't find the sample audio. Try reinstalling the app.",
            )
            .into()
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scene_subtitles_cover_the_decoded_audio_in_order() {
        let dir = library::canonical(
            &Path::new(env!("CARGO_MANIFEST_DIR")).join("../plugins/candidates/scenes"),
        )
        .unwrap();
        let tracks = scenes_in(&dir).unwrap();
        assert_eq!(tracks.len(), 3);
        for track in tracks {
            let audio = Path::new(&track.path);
            let mut decoder = crate::audio::decode::Decoder::open(audio).unwrap();
            let mut buffer = vec![0.0; decoder.channels * 4096];
            let mut frames = 0;
            loop {
                let read = decoder.read(&mut buffer).unwrap();
                if read == 0 {
                    break;
                }
                frames += read;
            }
            let duration = frames as f64 / f64::from(decoder.sample_rate);
            let bytes = std::fs::read(audio.with_extension("srt")).unwrap();
            let lines = crate::subtitles::parse(&crate::subtitles::decode(&bytes)).unwrap();
            assert_eq!(lines.len(), 6, "{}", track.name);
            let mut previous = 0.0;
            for line in lines {
                assert!(!line.text.trim().is_empty());
                assert!(previous <= line.start && line.start < line.end);
                assert!(
                    line.end <= duration + 0.001,
                    "{} {line:?} ({duration}s)",
                    track.name
                );
                previous = line.end;
            }
            assert!(duration - previous < 1.0, "{}", track.name);
        }
    }

    #[test]
    fn bundled_samples_have_a_clip_and_its_subtitles() {
        let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("samples");
        for (language, expected) in [
            ("ja", "ごんぎつね"),
            ("en", "The Tale of Peter Rabbit"),
            ("other", "The Tale of Peter Rabbit"),
        ] {
            let track = sample_in(&dir, language).unwrap();
            assert_eq!(track.name, expected);
            let srt = Path::new(&track.path).with_extension("srt");
            let sentences =
                crate::subtitles::parse(&crate::subtitles::decode(&std::fs::read(srt).unwrap()))
                    .unwrap();
            assert!(sentences.len() >= 4, "{language}: {}", sentences.len());
            // Sentences in order, inside the ~30 s clip, none longer than the 15 s cap.
            for pair in sentences.windows(2) {
                assert!(pair[0].end <= pair[1].start + 1e-9);
            }
            for s in &sentences {
                assert!(
                    s.start < s.end && s.end < 33.0 && s.end - s.start < 15.0,
                    "{s:?}"
                );
            }
        }
    }
}
