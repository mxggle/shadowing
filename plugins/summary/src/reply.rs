//! Reading the AI service's answers. Models wrap JSON in ``` fences or a
//! sentence, write numbers as text ("12", "T3") and leave fields out, so this
//! reads loosely: what can't be read is left out, not the whole answer.

use serde::{Deserialize, Deserializer, Serialize};
use serde_json::Value;

/// A sentence number: 12, "12", "[12]" or 12.0; nothing for anything else.
pub(crate) fn number(value: &Value) -> Option<usize> {
    match value {
        Value::Number(n) => n
            .as_u64()
            .or_else(|| {
                n.as_f64()
                    .filter(|f| !f.is_sign_negative() && f.fract() == 0.0)
                    .map(|f| f as u64)
            })
            .and_then(|n| usize::try_from(n).ok()),
        Value::String(s) => {
            let n = s.trim();
            let digits = n
                .strip_prefix('[')
                .and_then(|s| s.strip_suffix(']'))
                .unwrap_or(n);
            digits.parse().ok()
        }
        _ => None,
    }
}

fn index<'de, D: Deserializer<'de>>(d: D) -> Result<Option<usize>, D::Error> {
    Ok(number(&Value::deserialize(d)?))
}

fn indices<'de, D: Deserializer<'de>>(d: D) -> Result<Vec<usize>, D::Error> {
    let topic = |item: &Value| {
        if let Some(n) = item.as_str().and_then(|s| s.trim().strip_prefix('T')) {
            return n.parse().ok();
        }
        number(item)
    };
    Ok(match Value::deserialize(d)? {
        Value::Array(items) => items.iter().filter_map(topic).collect(),
        one => topic(&one).into_iter().collect(),
    })
}

/// Text, or "" for a field that isn't text.
fn text<'de, D: Deserializer<'de>>(d: D) -> Result<String, D::Error> {
    Ok(match Value::deserialize(d)? {
        Value::String(s) => s,
        _ => String::new(),
    })
}

/// A list, keeping the items that read (a broken one doesn't lose the others).
pub(crate) fn list<'de, D: Deserializer<'de>, T: serde::de::DeserializeOwned>(
    d: D,
) -> Result<Vec<T>, D::Error> {
    Ok(match Value::deserialize(d)? {
        Value::Array(items) => items
            .into_iter()
            .filter_map(|v| serde_json::from_value(v).ok())
            .collect(),
        _ => Vec::new(),
    })
}

#[derive(Debug, Clone, Default, PartialEq, Deserialize, Serialize)]
pub struct Point {
    #[serde(default, deserialize_with = "text")]
    pub text: String,
    #[serde(
        default,
        deserialize_with = "index",
        skip_serializing_if = "Option::is_none"
    )]
    pub at: Option<usize>,
}

#[derive(Debug, Clone, Default, PartialEq, Deserialize, Serialize)]
pub struct Node {
    #[serde(default, deserialize_with = "text")]
    pub text: String,
    #[serde(
        default,
        deserialize_with = "index",
        skip_serializing_if = "Option::is_none"
    )]
    pub at: Option<usize>,
    #[serde(
        default,
        deserialize_with = "list",
        skip_serializing_if = "Vec::is_empty"
    )]
    pub children: Vec<Node>,
}

/// The answer for a transcript short enough to ask about at once.
#[derive(Debug, Clone, Default, PartialEq, Deserialize)]
pub struct Full {
    #[serde(default, deserialize_with = "text")]
    pub title: String,
    #[serde(default, deserialize_with = "text")]
    pub summary: String,
    #[serde(default, deserialize_with = "list")]
    pub points: Vec<Point>,
    #[serde(default, deserialize_with = "list")]
    pub outline: Vec<Node>,
}

/// The answer for one part of a long transcript.
#[derive(Debug, Clone, Default, PartialEq, Deserialize)]
pub struct Part {
    #[serde(default, deserialize_with = "text")]
    pub summary: String,
    #[serde(default, deserialize_with = "list")]
    pub points: Vec<Point>,
    #[serde(default, deserialize_with = "list")]
    pub outline: Vec<Node>,
}

#[derive(Debug, Clone, Default, PartialEq, Deserialize)]
pub struct Chapter {
    #[serde(default, deserialize_with = "text")]
    pub text: String,
    /// The parts' topics it holds, by number (T1 = 1).
    #[serde(default, deserialize_with = "indices")]
    pub topics: Vec<usize>,
}

/// The last answer for a long transcript: the whole of it, from what the parts said.
#[derive(Debug, Clone, Default, PartialEq, Deserialize)]
pub struct Whole {
    #[serde(default, deserialize_with = "text")]
    pub title: String,
    #[serde(default, deserialize_with = "text")]
    pub summary: String,
    #[serde(default, deserialize_with = "list")]
    pub points: Vec<Point>,
    #[serde(default, deserialize_with = "list")]
    pub chapters: Vec<Chapter>,
}

/// Missing optional fields are common, but unrelated JSON must not consume
/// the retry or replace the summaries of earlier parts.
pub trait Answer: serde::de::DeserializeOwned {
    fn usable(&self) -> bool;
}

fn has_content(summary: &str, points: &[Point], outline: &[Node]) -> bool {
    !summary.trim().is_empty()
        || points.iter().any(|p| !p.text.trim().is_empty())
        || outline.iter().any(|n| !n.text.trim().is_empty())
}

impl Answer for Full {
    fn usable(&self) -> bool {
        has_content(&self.summary, &self.points, &self.outline)
    }
}

impl Answer for Part {
    fn usable(&self) -> bool {
        has_content(&self.summary, &self.points, &self.outline)
    }
}

impl Answer for Whole {
    fn usable(&self) -> bool {
        has_content(&self.summary, &self.points, &[])
            || self
                .chapters
                .iter()
                .any(|c| !c.text.trim().is_empty() && !c.topics.is_empty())
    }
}

/// Read one object. Never fish a nested object out of a truncated reply.
pub fn parse<T: Answer>(answer: &str) -> Result<T, String> {
    let answer = answer.trim();
    let body = if answer.starts_with(['{', '[']) {
        answer
    } else if let Some((_, code)) = answer.split_once("```") {
        let (block, tail) = code.split_once("```").ok_or("unfinished JSON block")?;
        if tail.contains("```") {
            return Err("multiple JSON blocks".into());
        }
        block
    } else {
        answer
    };
    let start = body.find('{').ok_or("no JSON object")?;
    let end = body.rfind('}').ok_or("no JSON object")?;
    if body[..start].trim_end().ends_with('[') || body[end + 1..].trim_start().starts_with(']') {
        return Err("expected a JSON object".into());
    }
    let json = body.get(start..=end).ok_or("invalid JSON object")?;
    let mut value: Value = serde_json::from_str(json).map_err(|e| e.to_string())?;
    if let Some(obj) = value.as_object_mut().filter(|o| o.len() == 1) {
        if let Some(inner) = obj.remove("result").or_else(|| obj.remove("data")) {
            value = inner;
        }
    }
    if !value.is_object() {
        return Err("expected a JSON object".into());
    }
    let parsed: T = serde_json::from_value(value).map_err(|_| "invalid answer fields")?;
    parsed
        .usable()
        .then_some(parsed)
        .ok_or_else(|| "empty answer".into())
}
