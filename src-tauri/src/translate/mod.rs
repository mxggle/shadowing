//! 译文: a translation under every sentence. The explanation model (see `ai::chat`) translates
//! a track's sentences a batch at a time (the page asks batch by batch, so it can show
//! progress and stop when the track changes); answers are kept per track in app data
//! (`translations/`, saved.rs), keyed by the sentence's text. Subtitles that come with a
//! translation (bilingual.rs) don't need any of this.

mod quality;
mod saved;
#[cfg(test)]
mod tests;

use crate::ai::chat::{
    structured::{self, unreadable},
    Prompt,
};
use crate::ai::secrets::Secrets;
use crate::ai::{self, Target};
use crate::transcript::{self, Sentence, Translations};
use crate::AppState;
use serde_json::Value;
use tauri::State;

/// Most sentences one request translates.
pub const BATCH: usize = 30;
/// Lines before the batch sent along, so its first lines have their context.
const BEFORE: usize = 3;

/// The languages a track can be translated into: code → its name for the model.
const LANGUAGES: &[(&str, &str)] = &[
    ("zh-Hans", "Simplified Chinese"),
    ("zh-Hant", "Traditional Chinese"),
    ("en", "English"),
    ("ja", "Japanese"),
    ("ko", "Korean"),
    ("es", "Spanish"),
    ("fr", "French"),
    ("de", "German"),
];

fn language(code: &str) -> Result<&'static str, String> {
    LANGUAGES
        .iter()
        .find(|(c, _)| *c == code)
        .map(|(_, name)| *name)
        .ok_or_else(|| tr!("不支持翻译成 {code}", "Can't translate into {code}"))
}

fn system(language: &str) -> String {
    format!(
        r#"You translate the transcript of a recording for a language learner who is shadowing it (listening, then repeating it aloud) and reads {language}.
Translate each numbered line into natural {language}. Keep the speaker's tone (casual stays casual, polite stays polite), and use the lines around it to resolve who or what is meant, but translate each line on its own: never merge, split or skip lines.
Never repeat a source line as its translation, even with corrected spelling or punctuation. Use "" only when the whole line is already in {language}. Translate short replies and interjections too.
The transcript was made by speech recognition, so translate a word that looks misheard as what it most likely is.
Reply with JSON only, no other text, one key per numbered line: {{"1": "…", "2": "…"}}"#
    )
}

/// The request: the batch's lines numbered from 1, after a few earlier lines for context.
fn user_message(sentences: &[Sentence], indices: &[usize]) -> String {
    let mut out = String::new();
    let first = indices.first().copied().unwrap_or(0);
    let from = first.saturating_sub(BEFORE);
    if from < first {
        out.push_str("Earlier lines, for context only (don't translate them):\n");
        for s in &sentences[from..first] {
            out.push_str(&format!("- {}\n", s.text));
        }
        out.push('\n');
    }
    out.push_str("Lines to translate:\n");
    for (n, &i) in indices.iter().enumerate() {
        out.push_str(&format!("{}. {}\n", n + 1, sentences[i].text));
    }
    out
}

fn schema(count: usize) -> Value {
    let fields = (1..=count)
        .map(|n| (n.to_string(), serde_json::json!({"type": "string"})))
        .collect();
    structured::object(Value::Object(fields))
}

/// Require unambiguous line numbers, or a complete list in the requested order.
/// Never shift later translations up when a model omits a line.
fn parse(reply: &str, count: usize) -> Result<Vec<Option<String>>, String> {
    let value = structured::decode(reply).ok_or_else(unreadable)?;
    let payload = match value.as_object() {
        Some(o) if o.len() == 1 && o.contains_key("translations") => &value["translations"],
        _ => &value,
    };
    let clean = |v: &Value| v.as_str().map(|s| s.trim().replace(['\n', '\r'], " "));
    let mut answers = vec![None; count];
    let mut seen = vec![false; count];
    let mut add = |id: usize, text: &Value| -> Result<(), String> {
        // A zero-based or duplicate numbering scheme is not safe to guess.
        if !(1..=count).contains(&id) || seen[id - 1] {
            return Err(unreadable());
        }
        seen[id - 1] = true;
        answers[id - 1] = clean(text);
        Ok(())
    };
    match payload {
        Value::Object(map) => {
            for (key, v) in map {
                if let Ok(id) = key.trim().parse::<usize>() {
                    add(id, v.get("translation").unwrap_or(v))?;
                }
            }
        }
        Value::Array(rows) if rows.len() == count && rows.iter().all(Value::is_string) => {
            answers = rows.iter().map(clean).collect();
        }
        Value::Array(rows) => {
            for row in rows {
                let id = match &row["id"] {
                    Value::Number(n) => n.as_u64().and_then(|i| usize::try_from(i).ok()),
                    Value::String(s) => s.trim().parse().ok(),
                    _ => None,
                };
                if let Some(id) = id {
                    add(id, &row["translation"])?;
                }
            }
        }
        _ => return Err(unreadable()),
    }
    if answers.iter().all(Option::is_none) {
        return Err(crate::i18n::pick(
            "AI 没有给出译文，可以再试一次或换一个模型",
            "The AI gave no translations. Try again or choose another model.",
        )
        .into());
    }
    Ok(answers)
}

/// Translates sentences `indices` (at most `BATCH`) of a track into `lang`, keeps the answers
/// and gives back every kept translation of the track in that language. `texts`: what the
/// sentences said when asked; one that has since changed is skipped.
#[tauri::command]
pub async fn translate_sentences(
    state: State<'_, AppState>,
    secrets: State<'_, Secrets>,
    path: String,
    lang: String,
    indices: Vec<usize>,
) -> Result<Translations, String> {
    language(&lang)?;
    let (audio, sentences) = track(&state, &path)?;
    let mut indices: Vec<usize> = indices
        .into_iter()
        .filter(|&i| i < sentences.len())
        .collect();
    indices.sort_unstable();
    indices.dedup();
    indices.truncate(BATCH);
    if !indices.is_empty() {
        let (target, model) = ai::chat_target(&state, &secrets).await?;
        let answers = ask(&target, &model, &lang, &sentences, &indices).await?;
        let found: Vec<(String, String)> = indices
            .iter()
            .zip(answers)
            .filter_map(|(&i, a)| Some((sentences[i].text.clone(), a?)))
            .collect();
        if let Err(e) = saved::save(&dir(&state), &audio, &sentences, &lang, found.clone()) {
            eprintln!("could not keep the translations: {e}");
            let mut available = saved::load(&dir(&state), &audio, &sentences, &lang);
            available.extend(found);
            return Ok(available);
        }
    }
    Ok(saved::load(&dir(&state), &audio, &sentences, &lang))
}

/// The translations kept for a track's sentences in `lang`.
#[tauri::command]
pub fn translations_saved(
    state: State<AppState>,
    path: String,
    lang: String,
) -> Result<Translations, String> {
    let (audio, sentences) = track(&state, &path)?;
    Ok(saved::load(&dir(&state), &audio, &sentences, &lang))
}

pub(crate) async fn ask(
    target: &Target,
    model: &str,
    lang: &str,
    sentences: &[Sentence],
    indices: &[usize],
) -> Result<Vec<Option<String>>, String> {
    let name = language(lang)?;
    let system = system(name);
    let prompt = Prompt {
        system: &system,
        user: &user_message(sentences, indices),
        max_tokens: 8192,
    };
    let (_, mut answers) = structured::ask(target, model, &prompt, schema(indices.len()), |text| {
        parse(text, indices.len())
    })
    .await?;

    // A well-formed answer can still be a copy of the transcript. Keep the good
    // lines and retry only rejected ones, with fresh numbering and no model output.
    let mut retry = Vec::new();
    let mut slots = Vec::new();
    for (slot, (&i, answer)) in indices.iter().zip(&mut answers).enumerate() {
        if answer
            .as_ref()
            .is_some_and(|a| !quality::usable(lang, &sentences[i].text, a))
        {
            *answer = None;
            retry.push(i);
            slots.push(slot);
        }
    }
    if retry.is_empty() {
        return Ok(answers);
    }
    let reminder = format!(
        "{system}\nThe previous translations were missing or in the wrong language. Write the meaning in {name}, even if the source uses some Chinese characters. Do not return Japanese text."
    );
    let prompt = Prompt {
        system: &reminder,
        user: &user_message(sentences, &retry),
        ..prompt
    };
    // One extra generation at most. If it fails, still let the caller save
    // successful siblings. Missing lines remain eligible for the UI's retry.
    let result =
        crate::ai::chat::complete_with_schema(target, model, &prompt, Some(schema(retry.len())))
            .await
            .and_then(|text| parse(&text, retry.len()));
    match result {
        Ok(replacements) => {
            for ((slot, i), replacement) in slots.into_iter().zip(retry).zip(replacements) {
                answers[slot] =
                    replacement.filter(|a| quality::usable(lang, &sentences[i].text, a));
            }
        }
        Err(e) if answers.iter().all(Option::is_none) => return Err(e),
        Err(_) => {}
    }
    Ok(answers)
}

fn dir(state: &AppState) -> std::path::PathBuf {
    state.data_dir().join("translations")
}

/// The track's key (its canonical path) and the sentences it shows.
fn track(state: &AppState, path: &str) -> Result<(String, Vec<Sentence>), String> {
    let audio = state.audio(path)?.to_string_lossy().into_owned();
    let transcript =
        transcript::for_track(state, path)?.ok_or(crate::transcript::no_transcript())?;
    Ok((audio, transcript.sentences))
}

/// Forgets a track's translations (its transcript was removed).
pub fn forget(state: &AppState, audio: &str) {
    let _ = saved::remove(&dir(state), audio);
}

/// The kept translation of one sentence in any language, for an Anki card without an explanation.
pub fn kept(state: &AppState, audio: &str, sentences: &[Sentence], index: usize) -> Option<String> {
    let text = &sentences.get(index)?.text;
    saved::any(&dir(state), audio, text)
}
