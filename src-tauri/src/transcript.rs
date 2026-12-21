//! Per-track transcripts. A transcript saved in app data wins; otherwise a
//! subtitle file next to the audio (`ep1.srt`, `ep1.ja.vtt`) is picked up.

use crate::sections::{self, Section};
use crate::{library, lrc, store, subtitles, AppState};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, State};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Sentence {
    pub start: f64,
    pub end: f64,
    pub text: String,
    /// Who says it (0 = the first voice heard), when a transcription found more than one.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub speaker: Option<u8>,
    /// Parts of `text` the transcriber was unsure of, to underline: [start, end)
    /// in UTF-16 units (as JavaScript counts them).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub unsure: Vec<[u32; 2]>,
    /// When each character (each word, in languages written with spaces) is
    /// said, to light the playing sentence up as it goes: [UTF-16 offset,
    /// seconds]. Only transcription knows them (see `timing`).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub times: crate::timing::Times,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Source {
    /// Saved in app data from a subtitle file: chosen in the import dialog,
    /// or an edited copy of the one next to the audio.
    Imported,
    /// Found next to the audio file; read fresh each time, never copied.
    Sidecar,
    /// Made by a transcription service and saved in app data.
    Transcribed,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Transcript {
    pub source: Source,
    /// File name it came from, or "Groq · whisper-large-v3".
    pub origin: String,
    pub sentences: Vec<Sentence>,
    /// Some sentence text was corrected by hand.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub edited: bool,
    /// Where each section starts; at least one (from sentence 0) once loaded.
    /// Files saved before sections existed get them worked out on load.
    #[serde(default)]
    pub sections: Vec<Section>,
    /// Translations that came with the subtitles (bilingual subtitles, see bilingual.rs):
    /// sentence text → translation. Keyed by the text, so one goes with its sentence and
    /// a sentence cut or joined no longer has one.
    #[serde(default, skip_serializing_if = "Translations::is_empty")]
    pub translations: Translations,
    /// The subtitles are bilingual (they came with `translations`).
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub bilingual: bool,
    /// In the subtitle file the translation came first: read as one sentence, it goes first.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub translation_first: bool,
}

/// Sentence text → its translation.
pub type Translations = std::collections::BTreeMap<String, String>;

impl Transcript {
    pub fn new(source: Source, origin: String, sentences: Vec<Sentence>) -> Self {
        let sections = sections::split(&sentences);
        Transcript {
            source,
            origin,
            sentences,
            edited: false,
            sections,
            translations: Translations::new(),
            bilingual: false,
            translation_first: false,
        }
    }

    /// As the learner reads it: bilingual subtitles split into what is said and its translation,
    /// or, with `bilingual_split` off, each sentence and its translation as one line.
    pub(crate) fn into_read(self) -> Self {
        self.read_split(crate::bilingual::splits())
    }

    /// A sentence and its translation as one line, in the subtitle file's order.
    pub(crate) fn together(&self, said: &str, theirs: &str) -> String {
        let (a, b) = if self.translation_first {
            (theirs, said)
        } else {
            (said, theirs)
        };
        subtitles::join_lines(&[a.to_string(), b.to_string()])
    }

    /// Either way round, from either way it was saved: `translations` stay (said → translation),
    /// so a copy saved while read as one sentence (a section renamed, a sentence corrected
    /// elsewhere) still splits again. A sentence corrected while together stays as written.
    pub(crate) fn read_split(mut self, split: bool) -> Self {
        self.bilingual |= !self.translations.is_empty();
        if self.translations.is_empty() {
            return self;
        }
        let joined: std::collections::HashMap<String, String> = self
            .translations
            .iter()
            .map(|(said, theirs)| (self.together(said, theirs), said.clone()))
            .collect();
        for i in 0..self.sentences.len() {
            let text = &self.sentences[i].text;
            let new = if split {
                (!self.translations.contains_key(text))
                    .then(|| joined.get(text).cloned())
                    .flatten()
            } else {
                self.translations
                    .get(text)
                    .map(|theirs| self.together(text, theirs))
            };
            if let Some(new) = new {
                self.sentences[i].text = new;
            }
        }
        self
    }

    /// Sections that fit the sentences, found afresh when there are none.
    fn with_sections(mut self) -> Self {
        self.sections = if self.sections.is_empty() {
            sections::split(&self.sentences)
        } else {
            sections::normalize(std::mem::take(&mut self.sections), self.sentences.len())
        };
        self
    }

    /// Changed by the learner: the copy in app data is now the app's own, and
    /// the file beside the audio stays untouched.
    pub(crate) fn own(&mut self) {
        if self.source == Source::Sidecar {
            self.source = Source::Imported;
        }
    }
}

/// New text for one sentence; its times and speaker stay as they are (the
/// times of its characters move with them).
#[derive(Debug, Deserialize)]
pub struct Edit {
    pub index: usize,
    pub text: String,
    /// Underlines that still apply to the new text (the app works out where
    /// they moved to); none when left out.
    #[serde(default)]
    pub unsure: Vec<[u32; 2]>,
}

#[derive(Serialize, Deserialize)]
struct StoredFile {
    version: u32,
    /// Guards against a hash collision between two tracks.
    audio: String,
    transcript: Transcript,
}

const SUBTITLE_EXTENSIONS: &[&str] = &["srt", "vtt", "lrc"];

/// The page asked about sentences the saved transcript no longer has.
pub(crate) fn stale() -> &'static str {
    crate::i18n::pick(
        "字幕已经变了，请重新打开这个音频",
        "The subtitles have changed. Open this audio again.",
    )
}

pub(crate) fn no_transcript() -> &'static str {
    crate::i18n::pick("这个音频没有字幕", "This audio has no subtitles")
}

pub fn read_subtitle(path: &Path, source: Source) -> Result<Transcript, String> {
    let bytes = fs::read(path).map_err(|e| {
        tr!(
            "无法读取字幕文件：{e}",
            "Couldn't read the subtitle file: {e}"
        )
    })?;
    let text = subtitles::decode(&bytes);
    let lrc = path
        .extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("lrc"));
    let (sentences, translations, translation_first) = if lrc {
        (lrc::parse(&text)?, Translations::new(), false)
    } else {
        subtitles::parse_bilingual(&text)?
    };
    let origin = path
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    let mut transcript = Transcript::new(source, origin, sentences);
    transcript.translations = translations;
    transcript.bilingual = !transcript.translations.is_empty();
    transcript.translation_first = translation_first;
    Ok(transcript)
}

/// FNV-1a: stable across Rust versions, unlike `DefaultHasher`.
pub(crate) fn fnv1a(bytes: &[u8]) -> u64 {
    bytes.iter().fold(0xcbf2_9ce4_8422_2325, |h, b| {
        (h ^ u64::from(*b)).wrapping_mul(0x0100_0000_01b3)
    })
}

pub(crate) fn stored_path(dir: &Path, audio: &str) -> PathBuf {
    dir.join(format!("{:016x}.json", fnv1a(audio.as_bytes())))
}

pub fn load(dir: &Path, audio: &str) -> Option<Transcript> {
    let text = fs::read_to_string(stored_path(dir, audio)).ok()?;
    let file: StoredFile = serde_json::from_str(&text).ok()?;
    (file.audio == audio).then(|| file.transcript.with_sections())
}

pub fn save(dir: &Path, audio: &str, transcript: &Transcript) -> std::io::Result<()> {
    let file = StoredFile {
        version: 1,
        audio: audio.to_string(),
        transcript: transcript.clone(),
    };
    store::write_atomic(&stored_path(dir, audio), &serde_json::to_vec(&file)?)
}

pub fn remove(dir: &Path, audio: &str) -> std::io::Result<()> {
    match fs::remove_file(stored_path(dir, audio)) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e),
        _ => Ok(()),
    }
}

/// A file name as people read it: full-width and half-width forms (`＋` / `+`),
/// composed and decomposed accents and kana (macOS keeps names as the app that
/// made them spelled them), and capitals all count as the same.
fn loose(name: &str) -> String {
    icu_normalizer::ComposingNormalizerBorrowed::new_nfkc()
        .normalize(name)
        .to_lowercase()
}

/// Subtitle files next to the audio, best first: `stem.srt` beats
/// `stem.<lang>.srt` (the language tag must look like one), and a name spelled
/// exactly like the audio's beats one that only looks the same (see `loose`).
/// SRT / VTT beat LRC (it has no end times).
fn find_sidecars(audio: &Path) -> Vec<PathBuf> {
    let Some(stem) = audio.file_stem().and_then(|s| s.to_str()) else {
        return Vec::new();
    };
    let loose_stem = loose(stem);
    let Some(entries) = audio.parent().and_then(|dir| fs::read_dir(dir).ok()) else {
        return Vec::new();
    };
    let mut found: Vec<(bool, bool, bool, String, PathBuf)> = entries
        .filter_map(Result::ok)
        .filter_map(|entry| {
            let name = entry.file_name().into_string().ok()?;
            let (base, ext) = name.rsplit_once('.')?;
            let ext = ext.to_ascii_lowercase();
            if !SUBTITLE_EXTENSIONS.contains(&ext.as_str()) {
                return None;
            }
            let spelled_alike = base.starts_with(stem);
            let loose_base = loose(base);
            let tag = loose_base.strip_prefix(loose_stem.as_str())?;
            let exact = tag.is_empty();
            let lang = tag.strip_prefix('.').unwrap_or("-");
            // "ja", "en-US", "zh-Hans"; not "5" (that is "ep1.5.srt" for "ep1.5.mp3").
            let lang_ok = (2..=10).contains(&lang.len())
                && lang.starts_with(|c: char| c.is_ascii_alphabetic())
                && lang.chars().all(|c| c.is_ascii_alphanumeric() || c == '-');
            (exact || lang_ok).then(|| (!exact, ext == "lrc", !spelled_alike, name, entry.path()))
        })
        .collect();
    found.sort_by(|a, b| {
        (a.0, a.1, a.2)
            .cmp(&(b.0, b.1, b.2))
            .then_with(|| library::natural_cmp(&a.3, &b.3))
    });
    found.into_iter().map(|(_, _, _, _, path)| path).collect()
}

/// The subtitles next to the audio that the app may read: the best file that
/// opens, so one that can't be read (empty, no cues) leaves the next in line.
fn sidecar(state: &AppState, audio: &Path) -> Option<Transcript> {
    find_sidecars(audio)
        .into_iter()
        .filter_map(|p| state.allowed(&p))
        .find_map(|p| read_subtitle(&p, Source::Sidecar).ok())
}

/// Canonical audio path (approved folder or bundled samples), plus the transcripts dir.
pub(crate) fn authorize(
    state: &AppState,
    path: &str,
) -> Result<(PathBuf, String, PathBuf), String> {
    let audio = state.audio(path)?;
    let key = audio.to_string_lossy().into_owned();
    Ok((audio, key, state.data_dir().join("transcripts")))
}

/// What a track shows: the transcript saved for it, else a subtitle file next to it.
pub(crate) fn current(state: &AppState, audio: &Path, dir: &Path, key: &str) -> Option<Transcript> {
    load(dir, key)
        .or_else(|| sidecar(state, audio))
        .map(Transcript::into_read)
}

/// The transcript a track shows, for an audio path the app may read.
pub fn for_track(state: &AppState, path: &str) -> Result<Option<Transcript>, String> {
    let (audio, key, dir) = authorize(state, path)?;
    Ok(current(state, &audio, &dir, &key))
}

#[tauri::command]
pub fn transcript_get(state: State<AppState>, path: String) -> Result<Option<Transcript>, String> {
    for_track(&state, &path)
}

/// Puts corrected text into sentences, all or nothing. Line breaks become
/// spaces; a sentence can't be emptied (its time would be left without words).
fn apply_edits(transcript: &mut Transcript, edits: &[Edit]) -> Result<(), String> {
    let mut texts = Vec::with_capacity(edits.len());
    for edit in edits {
        if edit.index >= transcript.sentences.len() {
            return Err(stale().into());
        }
        let lines: Vec<&str> = edit
            .text
            .lines()
            .map(str::trim)
            .filter(|l| !l.is_empty())
            .collect();
        if lines.is_empty() {
            return Err(crate::i18n::pick("句子不能为空", "A sentence can't be empty").into());
        }
        texts.push(lines.join(" "));
    }
    let before = transcript.translations.clone();
    for (edit, text) in edits.iter().zip(texts) {
        let length = text.encode_utf16().count() as u32;
        // A correction keeps the subtitles' translation of the sentence (as they were before
        // these edits: another edit may have changed what the map holds by now).
        if let Some(t) = before.get(&transcript.sentences[edit.index].text) {
            transcript
                .translations
                .entry(text.clone())
                .or_insert_with(|| t.clone());
        }
        let sentence = &mut transcript.sentences[edit.index];
        sentence.unsure = edit
            .unsure
            .iter()
            .copied()
            .filter(|&[a, b]| a < b && b <= length)
            .collect();
        sentence.times = crate::timing::follow(&sentence.text, &text, &sentence.times);
        sentence.text = text;
    }
    if !edits.is_empty() {
        // Only what some sentence still says (the same line may be there twice), on its own
        // or together with its translation (bilingual subtitles read as one sentence).
        let said: std::collections::HashSet<String> = transcript
            .sentences
            .iter()
            .map(|s| s.text.clone())
            .collect();
        let kept: Translations = transcript
            .translations
            .iter()
            .filter(|(text, theirs)| {
                said.contains(*text) || said.contains(&transcript.together(text, theirs))
            })
            .map(|(a, b)| (a.clone(), b.clone()))
            .collect();
        transcript.translations = kept;
        transcript.own();
        transcript.edited = true;
    }
    Ok(())
}

/// Corrected text for some sentences, saved in app data (never into a subtitle file).
#[tauri::command]
pub fn transcript_edit(
    state: State<AppState>,
    path: String,
    edits: Vec<Edit>,
) -> Result<Transcript, String> {
    let (audio, key, dir) = authorize(&state, &path)?;
    let mut transcript = current(&state, &audio, &dir, &key).ok_or(no_transcript())?;
    apply_edits(&mut transcript, &edits)?;
    save(&dir, &key, &transcript)
        .map_err(|e| tr!("无法保存修改：{e}", "Couldn't save the changes: {e}"))?;
    Ok(transcript)
}

/// New sections (split, merged or renamed in the list), saved in app data.
#[tauri::command]
pub fn transcript_sections(
    state: State<AppState>,
    path: String,
    sections: Vec<Section>,
) -> Result<Transcript, String> {
    let (audio, key, dir) = authorize(&state, &path)?;
    let mut transcript = current(&state, &audio, &dir, &key).ok_or(no_transcript())?;
    transcript.sections = sections::normalize(sections, transcript.sentences.len());
    transcript.own();
    save(&dir, &key, &transcript)
        .map_err(|e| tr!("无法保存分段：{e}", "Couldn't save the sections: {e}"))?;
    Ok(transcript)
}

/// Native picker for an SRT / VTT / LRC file; the choice is saved for this track.
#[tauri::command]
pub async fn transcript_import(
    app: AppHandle,
    state: State<'_, AppState>,
    path: String,
) -> Result<Option<Transcript>, String> {
    let (audio, key, dir) = authorize(&state, &path)?;
    let mut picker = app
        .dialog()
        .file()
        .set_title(crate::i18n::pick("选择字幕文件", "Choose a subtitle file"))
        .add_filter(
            crate::i18n::pick("字幕 (SRT / VTT / LRC)", "Subtitles (SRT / VTT / LRC)"),
            SUBTITLE_EXTENSIONS,
        );
    if let Some(parent) = audio.parent() {
        picker = picker.set_directory(parent);
    }
    let Some(picked) = picker.blocking_pick_file() else {
        return Ok(None);
    };
    let file = picked.into_path().map_err(|e| e.to_string())?;
    let transcript = read_subtitle(&file, Source::Imported)?;
    save(&dir, &key, &transcript).map_err(|e| e.to_string())?;
    Ok(Some(transcript.into_read()))
}

/// Asks first; returns what the track falls back to (a sidecar, or nothing).
#[tauri::command]
pub async fn transcript_remove(
    app: AppHandle,
    state: State<'_, AppState>,
    path: String,
) -> Result<Option<Transcript>, String> {
    let (audio, key, dir) = authorize(&state, &path)?;
    let mut message = match sidecar(&state, &audio) {
        Some(_) => crate::i18n::pick(
            "会换回音频旁的字幕文件。",
            "The subtitle file next to the audio will be used again.",
        ),
        None => crate::i18n::pick(
            "之后可以重新导入。",
            "You can import subtitles again later.",
        ),
    }
    .to_string();
    if load(&dir, &key).is_some_and(|t| t.edited) {
        message.push_str(crate::i18n::pick(
            "你做的修改不会保留。",
            " Your changes won't be kept.",
        ));
    }
    let confirmed = app
        .dialog()
        .message(message)
        .title(crate::i18n::pick(
            "移除这个音频的字幕？",
            "Remove this audio's subtitles?",
        ))
        .kind(MessageDialogKind::Warning)
        .buttons(MessageDialogButtons::OkCancelCustom(
            crate::i18n::pick("移除", "Remove").into(),
            crate::i18n::pick("取消", "Cancel").into(),
        ))
        .blocking_show();
    if confirmed {
        remove(&dir, &key).map_err(|e| e.to_string())?;
        crate::explain::forget(&state, &key);
        crate::translate::forget(&state, &key);
        crate::plugins::summarize::forget(&state, &key);
    }
    Ok(current(&state, &audio, &dir, &key))
}

#[cfg(test)]
#[path = "transcript_tests.rs"]
mod tests;
