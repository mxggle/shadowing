//! The model's reply → suggestions the learner can accept, keeping only small,
//! exact, word-level fixes: the model never touches times, sentence breaks, or
//! anything it can't point to precisely.

use crate::ai::chat::structured::{self, unreadable};
use crate::transcript::Sentence;
use serde::Serialize;
use serde_json::{json, Value};
use std::ops::Range;

/// Longer `from` / `to` than this (in characters) is a rewrite, not a misheard word.
const MAX_CHARS: usize = 12;

/// One proposed fix, shown under its sentence until accepted or ignored.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Suggestion {
    pub index: usize,
    pub from: String,
    pub to: String,
    pub reason: String,
}

/// Constrain the model where supported. Still validate each suggestion locally.
pub(super) fn schema() -> Value {
    let fix = structured::object(json!({
        "id": {"type":"integer"},
        "from": {"type":"string"},
        "to": {"type":"string"},
        "after": {"type":"string"},
        "reason": {"type":"string"}
    }));
    structured::object(json!({"fixes": {"type":"array", "items":fix}}))
}

pub(super) struct Fix {
    index: usize,
    from: String,
    to: String,
    after: Option<String>,
    reason: String,
}

fn fix(value: &Value) -> Option<Fix> {
    let index = match &value["id"] {
        Value::Number(n) => usize::try_from(n.as_u64()?).ok()?,
        Value::String(s) => s.trim().parse().ok()?,
        _ => return None,
    };
    Some(Fix {
        index,
        from: value["from"].as_str()?.into(),
        to: value["to"].as_str()?.into(),
        // Plain chat endpoints sometimes return only the original four fields.
        after: match value.get("after") {
            Some(line) => Some(line.as_str()?.to_owned()),
            None => None,
        },
        reason: value["reason"].as_str().unwrap_or_default().into(),
    })
}

/// Accept a bare list as well as the requested object, including in Markdown fences.
/// An explicit empty list means no fixes. An unreadable list needs a retry.
pub(super) fn parse(reply: &str) -> Result<Vec<Fix>, String> {
    let value = structured::decode(reply).ok_or_else(unreadable)?;
    let items = value
        .get("fixes")
        .unwrap_or(&value)
        .as_array()
        .ok_or_else(unreadable)?;
    let fixes: Vec<_> = items.iter().filter_map(fix).collect();
    if !items.is_empty() && fixes.is_empty() {
        return Err(unreadable());
    }
    Ok(fixes)
}

/// Text as sent, without the 〔 〕 that mark what the transcriber was unsure of.
fn clean(s: &str) -> String {
    s.replace(['〔', '〕'], "").trim().to_string()
}

fn letters(s: &str) -> String {
    s.chars().filter(|c| c.is_alphanumeric()).collect()
}

/// Fixes for sentences in `own` that can be applied exactly: `from` appears once
/// in that sentence, both sides are short, and more than punctuation changes.
pub(super) fn check(sentences: &[Sentence], own: Range<usize>, fixes: Vec<Fix>) -> Vec<Suggestion> {
    let mut out: Vec<Suggestion> = Vec::new();
    for fix in fixes {
        let index = fix.index;
        if !own.contains(&index) {
            continue;
        }
        let (from, to) = (clean(&fix.from), clean(&fix.to));
        let short = |s: &str| (1..=MAX_CHARS).contains(&s.chars().count());
        let fits = short(&from)
            && short(&to)
            && letters(&from) != letters(&to)
            && sentences[index].text.matches(from.as_str()).count() == 1;
        if !fits || out.iter().any(|s| s.index == index && s.from == from) {
            continue;
        }
        // A unique match may still be only a word stem. Use the predicted line
        // as a cross-check only. Never apply it as a full-sentence rewrite.
        if let Some(after) = fix.after {
            let applied = sentences[index].text.replacen(&from, &to, 1);
            if clean(&applied) != clean(&after) {
                continue;
            }
        }
        let reason = fix.reason.trim().chars().take(60).collect();
        out.push(Suggestion {
            index,
            from,
            to,
            reason,
        });
    }
    out
}
