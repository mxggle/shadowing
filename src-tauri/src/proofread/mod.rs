//! "AI 校对": asks the explanation model (see `ai::chat`) which words in a
//! transcript were most likely misheard. It only suggests; the learner accepts
//! or ignores each one, and accepting is an ordinary, undoable edit.

// Manual, macOS only (the app data folder, the Keychain and whisper.cpp).
#[cfg(all(test, target_os = "macos"))]
mod real_tests;
mod reply;
#[cfg(test)]
mod tests;

use crate::ai::chat::{structured, Prompt};
use crate::ai::secrets::Secrets;
use crate::ai::{self, Target};
use crate::i18n::Lang;
use crate::transcript::{self, Sentence};
use crate::AppState;
pub use reply::Suggestion;
use serde::Serialize;
use std::ops::Range;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::oneshot;

const SYSTEM: &str = r#"You check a transcript made by speech recognition. A language learner will listen to the recording and repeat it word for word, so the text must say exactly what was said.

Find only words the recognizer most likely misheard:
- the wrong kanji or characters for the right sound (公園 for 講演, 来たい for 着たい),
- a similar-sounding word that makes no sense in context (their for there),
- a misspelled name or term whose spelling is clear from other lines.
Read the whole transcript first: a later line often shows what an earlier word must be.
You have no audio. Only suggest a change if the sounds are close AND the context rules out the original. If the original makes sense, keep it even if another word seems more likely. Never guess names or change only the writing style.

Leave everything else exactly as it is: fillers, hesitations, repetitions, casual or dialect speech, grammar mistakes and punctuation. Never rephrase, tidy up or translate. When unsure, leave it.

Text in 〔 〕 is where the recognizer itself was least sure. Check it first; it may still be right.

Lines are "id: text". Reply with JSON only, no other text. Example for "12: 公園を聴きに行く。":
{"fixes": [{"id": 12, "from": "公園", "to": "講演", "after": "講演を聴きに行く。", "reason": "前后说的是去听讲座，应为「講演」"}]}
- from: the complete misheard word including its ending, copied exactly (without 〔 〕), appearing only once in the line
- to: the complete replacement word in the same grammatical form. Both words must be at most 12 characters each.
- after: the entire line without the id or 〔 〕, with only this one replacement. Check that no part of the old word is left behind and no ending is duplicated. Preserve every other character.
- reason: written in Simplified Chinese whatever the transcript's language (the learner reads Chinese), under 30 characters
If nothing needs fixing, reply {"fixes": []}"#;

/// The `reason` line of `SYSTEM` for a learner who reads English.
const REASON_EN: &str = "- reason: written in English whatever the transcript's language (the learner reads English), at most 15 words";
const REASON_ZH: &str = "- reason: written in Simplified Chinese whatever the transcript's language (the learner reads Chinese), under 30 characters";

/// `SYSTEM` with the reasons in the interface language.
fn system(lang: Lang) -> String {
    let reason = match lang {
        Lang::Zh => return SYSTEM.to_string(),
        Lang::ZhHant => REASON_ZH.replace("Simplified", "Traditional"),
        Lang::En => REASON_EN.to_string(),
        other => REASON_EN.replace("English", other.english_name()),
    };
    let example = if lang == Lang::ZhHant {
        "前後說的是去聽講座，應為「講演」"
    } else {
        "the lines around it are about going to a lecture, so 講演"
    };
    SYSTEM
        .replace("前后说的是去听讲座，应为「講演」", example)
        .replace(REASON_ZH, &reason)
}

/// Characters of the learner's text per request; most lessons fit in one.
const CHUNK_CHARS: usize = 4000;
/// Lines either side of a chunk, sent as context only.
const CONTEXT_LINES: usize = 8;

/// The proofreading under way, so it can be cancelled.
#[derive(Default)]
pub struct Proofreading(Mutex<Session>);

#[derive(Default)]
struct Session {
    // Replacing or dropping the sender wakes the previous request immediately.
    stop: Option<oneshot::Sender<()>>,
    failed: Option<Checkpoint>,
}

/// At most one failed run in memory. Exact input match only, including the
/// uncertainty markers and context. No credentials or raw model replies.
#[derive(PartialEq)]
struct Input {
    path: String,
    provider: &'static str,
    url: String,
    model: String,
    lang: Lang,
    sentences: Vec<Sentence>,
}

struct Checkpoint {
    input: Input,
    done: usize,
    found: Vec<Suggestion>,
}

impl Session {
    fn resume(&mut self, input: &Input) -> (usize, Vec<Suggestion>) {
        self.failed
            .take()
            .filter(|c| c.input == *input)
            .map(|c| (c.done, c.found))
            .unwrap_or_default()
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct Progress<'a> {
    path: &'a str,
    done: usize,
    total: usize,
}

/// A sentence as the model sees it: its text with the unsure parts (UTF-16 ranges) in 〔 〕.
pub fn marked(s: &Sentence) -> String {
    let units: Vec<u16> = s.text.encode_utf16().collect();
    let mut out = Vec::with_capacity(units.len() + 4 * s.unsure.len());
    let mut at = 0;
    for &[a, b] in &s.unsure {
        let (a, b) = (a as usize, (b as usize).min(units.len()));
        if a < at || a >= b {
            continue;
        }
        out.extend_from_slice(&units[at..a]);
        out.extend("〔".encode_utf16());
        out.extend_from_slice(&units[a..b]);
        out.extend("〕".encode_utf16());
        at = b;
    }
    out.extend_from_slice(&units[at..]);
    String::from_utf16_lossy(&out)
}

/// Consecutive runs of sentences of about `CHUNK_CHARS` characters each.
pub fn chunks(sentences: &[Sentence]) -> Vec<Range<usize>> {
    let mut out = Vec::new();
    let mut start = 0;
    let mut size = 0;
    for (i, s) in sentences.iter().enumerate() {
        let n = s.text.chars().count();
        if size > 0 && size + n > CHUNK_CHARS {
            out.push(start..i);
            (start, size) = (i, 0);
        }
        size += n;
    }
    if start < sentences.len() {
        out.push(start..sentences.len());
    }
    out
}

/// The request for one chunk: its lines, with a few either side for context.
fn user_message(sentences: &[Sentence], own: &Range<usize>) -> String {
    let from = own.start.saturating_sub(CONTEXT_LINES);
    let to = (own.end + CONTEXT_LINES).min(sentences.len());
    let lines: Vec<String> = (from..to)
        .map(|i| format!("{i}: {}", marked(&sentences[i])))
        .collect();
    let mut out = String::new();
    if from < own.start || to > own.end {
        out.push_str(&format!(
            "Fix only lines {}–{}; the others are context.\n\n",
            own.start,
            own.end - 1
        ));
    }
    out.push_str(&lines.join("\n"));
    out
}

/// Asks about one chunk (`own`) of the sentences: the model's reply as it came,
/// and the suggestions that survive `reply::check`. `lang`: the language of the reasons.
pub async fn ask(
    target: &Target,
    model: &str,
    sentences: &[Sentence],
    own: Range<usize>,
    lang: Lang,
) -> Result<(String, Vec<Suggestion>), String> {
    let system = system(lang);
    let prompt = Prompt {
        system: &system,
        user: &user_message(sentences, &own),
        max_tokens: 8192,
    };
    let (text, fixes) =
        structured::ask(target, model, &prompt, reply::schema(), reply::parse).await?;
    let found = reply::check(sentences, own, fixes);
    Ok((text, found))
}

/// Proofreads a track's transcript with the explanation model; progress goes
/// out as `proofread:progress`. Nothing is changed here.
#[tauri::command]
pub async fn transcript_proofread(
    app: AppHandle,
    state: State<'_, AppState>,
    secrets: State<'_, Secrets>,
    running: State<'_, Proofreading>,
    path: String,
) -> Result<Vec<Suggestion>, String> {
    let transcript = transcript::for_track(&state, &path)?.ok_or(crate::i18n::pick(
        "这个音频没有字幕",
        "This audio has no subtitles.",
    ))?;
    let (stop, mut cancelled) = oneshot::channel();
    running.0.lock().unwrap().stop = Some(stop);
    let (target, model) = tokio::select! {
        biased;
        _ = &mut cancelled => return Err(crate::transcribe::cancelled_error()),
        result = ai::chat_target(&state, &secrets) => result?,
    };
    let input = Input {
        path,
        provider: target.preset.id,
        url: target.base_url.clone(),
        model,
        lang: crate::i18n::lang(),
        sentences: transcript.sentences,
    };
    let parts = chunks(&input.sentences);
    let (done, mut found) = {
        let mut session = running.0.lock().unwrap();
        if !matches!(
            cancelled.try_recv(),
            Err(oneshot::error::TryRecvError::Empty)
        ) {
            return Err(crate::transcribe::cancelled_error());
        }
        session.resume(&input)
    };
    for (k, own) in parts.iter().enumerate().skip(done) {
        let progress = Progress {
            path: &input.path,
            done: k,
            total: parts.len(),
        };
        let _ = app.emit("proofread:progress", progress);
        let result = tokio::select! {
            biased;
            _ = &mut cancelled => return Err(crate::transcribe::cancelled_error()),
            r = ask(&target, &input.model, &input.sentences, own.clone(), input.lang) => r,
        };
        match result {
            Ok((_, part)) => found.extend(part),
            Err(error) => {
                let mut session = running.0.lock().unwrap();
                if k > 0
                    && matches!(
                        cancelled.try_recv(),
                        Err(oneshot::error::TryRecvError::Empty)
                    )
                {
                    session.failed = Some(Checkpoint {
                        input,
                        done: k,
                        found,
                    });
                }
                return Err(error);
            }
        }
    }
    Ok(found)
}

#[tauri::command]
pub fn transcript_proofread_cancel(running: State<Proofreading>) {
    *running.0.lock().unwrap() = Session::default();
}
