//! Reading the AI service's answers. Models wrap JSON in ``` fences or a
//! sentence, write numbers as text ("12", "T3") and leave fields out, so this
//! reads loosely: what can't be read is left out, not the whole answer.

use serde::{Deserialize, Deserializer, Serialize};
use serde_json::Value;

/// A sentence number: 12, "12", "[12]" or 12.0; nothing for anything else.
fn number(value: &Value) -> Option<usize> {
    match value {
        Value::Number(n) => n
            .as_u64()
            .or_else(|| {
                n.as_f64()
                    .filter(|f| *f >= 0.0 && f.fract() == 0.0)
                    .map(|f| f as u64)
            })
            .map(|n| n as usize),
        Value::String(s) => s
            .trim()
            .trim_matches(|c: char| !c.is_ascii_digit())
            .parse()
            .ok(),
        _ => None,
    }
}

fn index<'de, D: Deserializer<'de>>(d: D) -> Result<Option<usize>, D::Error> {
    Ok(number(&Value::deserialize(d)?))
}

fn indices<'de, D: Deserializer<'de>>(d: D) -> Result<Vec<usize>, D::Error> {
    Ok(match Value::deserialize(d)? {
        Value::Array(items) => items.iter().filter_map(number).collect(),
        one => number(&one).into_iter().collect(),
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

/// The JSON object in an answer: from its first `{` to its last `}`.
pub fn parse<T: serde::de::DeserializeOwned>(answer: &str) -> Result<T, String> {
    let from = answer.find('{');
    let to = answer.rfind('}');
    let json = match (from, to) {
        (Some(from), Some(to)) if from < to => &answer[from..=to],
        _ => return Err("no JSON object in the answer".into()),
    };
    serde_json::from_str(json).map_err(|e| e.to_string())
}
