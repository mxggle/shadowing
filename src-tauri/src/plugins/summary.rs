//! What a 总结 plugin gives back (summarize.rs), kept to what the app draws:
//! a headline, a paragraph, key points and a mind map, each point and branch
//! able to say which sentence it starts at. Kept per track in app data
//! (`summaries/`), with a fingerprint of the sentences it was made from: after
//! the subtitles change it is still shown, marked as made from the old ones.

use crate::store;
use crate::transcript::{self, Sentence};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

const MAX_TITLE: usize = 120;
const MAX_SUMMARY: usize = 2000;
const MAX_POINTS: usize = 12;
const MAX_POINT: usize = 300;
const MAX_NODE: usize = 160;
/// Branches under one node, levels below the root, and nodes in all.
const MAX_CHILDREN: usize = 12;
const MAX_DEPTH: usize = 4;
const MAX_NODES: usize = 300;
/// 1: the first format.
const VERSION: u32 = 1;

/// A key point, or a branch of the mind map; `at` is the sentence it starts at.
#[derive(Debug, Clone, Default, PartialEq, Deserialize, Serialize)]
pub struct Point {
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
    pub text: String,
    #[serde(
        default,
        deserialize_with = "index",
        skip_serializing_if = "Option::is_none"
    )]
    pub at: Option<usize>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub children: Vec<Node>,
}

/// The plugin's answer to `summarize/run`.
#[derive(Debug, Clone, Default, PartialEq, Deserialize)]
pub struct Said {
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub summary: String,
    #[serde(default)]
    pub points: Vec<Point>,
    #[serde(default)]
    pub outline: Vec<Node>,
}

#[derive(Debug, Clone, Default, PartialEq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Summary {
    pub title: String,
    pub summary: String,
    pub points: Vec<Point>,
    /// The branches from the root (the root is the title).
    pub outline: Vec<Node>,
    /// Which plugin made it, and with which AI service and model (“DeepSeek · deepseek-chat”).
    pub plugin: String,
    pub source: String,
    /// The interface language it was asked in.
    pub lang: String,
    /// The subtitles have changed since: what it says may no longer line up.
    #[serde(default)]
    pub stale: bool,
}

/// A sentence number, or nothing for anything else (a plugin's `-1`, `"12"`, `3.5`):
/// one odd value shouldn't lose the whole answer.
fn index<'de, D: serde::Deserializer<'de>>(d: D) -> Result<Option<usize>, D::Error> {
    let value = serde_json::Value::deserialize(d)?;
    Ok(value.as_u64().and_then(|n| usize::try_from(n).ok()))
}

fn cut(text: &str, max: usize) -> String {
    let flat = text.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut out: String = flat.chars().take(max).collect();
    if flat.chars().count() > max {
        out.pop();
        out.push('…');
    }
    out
}

fn at(index: Option<usize>, count: usize) -> Option<usize> {
    index.filter(|&i| i < count)
}

fn nodes(from: Vec<Node>, count: usize, depth: usize, left: &mut usize) -> Vec<Node> {
    let mut out = Vec::new();
    for node in from {
        let text = cut(&node.text, MAX_NODE);
        if text.is_empty() || *left == 0 || out.len() == MAX_CHILDREN {
            continue;
        }
        *left -= 1;
        let children = if depth < MAX_DEPTH {
            nodes(node.children, count, depth + 1, left)
        } else {
            Vec::new()
        };
        out.push(Node {
            text,
            at: at(node.at, count),
            children,
        });
    }
    out
}

/// What a plugin said about a transcript of `count` sentences, kept to what can
/// be drawn: text trimmed and cut, sentence numbers that aren't there dropped,
/// the mind map kept to a size that still reads. `None` when nothing is left.
pub fn checked(said: Said, count: usize) -> Option<Said> {
    let points: Vec<Point> = said
        .points
        .into_iter()
        .map(|p| Point {
            text: cut(&p.text, MAX_POINT),
            at: at(p.at, count),
        })
        .filter(|p| !p.text.is_empty())
        .take(MAX_POINTS)
        .collect();
    let mut left = MAX_NODES;
    let checked = Said {
        title: cut(&said.title, MAX_TITLE),
        summary: said.summary.trim().chars().take(MAX_SUMMARY).collect(),
        points,
        outline: nodes(said.outline, count, 1, &mut left),
    };
    let empty =
        checked.summary.is_empty() && checked.points.is_empty() && checked.outline.is_empty();
    (!empty).then_some(checked)
}

/// Which sentences a summary was made from: their number and words.
pub fn fingerprint(sentences: &[Sentence]) -> String {
    // FNV-1a: no need for anything stronger, it only tells whether the words changed.
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for s in sentences {
        for b in s.text.bytes().chain([0]) {
            hash ^= u64::from(b);
            hash = hash.wrapping_mul(0x100_0000_01b3);
        }
    }
    format!("{}-{hash:016x}", sentences.len())
}

#[derive(Serialize, Deserialize)]
struct File {
    version: u32,
    /// Guards against a hash collision between two tracks.
    audio: String,
    fingerprint: String,
    summary: Summary,
}

fn path(dir: &Path, audio: &str) -> PathBuf {
    transcript::stored_path(dir, audio)
}

/// The summary kept for a track, marked `stale` when its sentences have changed since.
pub fn load(dir: &Path, audio: &str, sentences: &[Sentence]) -> Option<Summary> {
    let text = std::fs::read_to_string(path(dir, audio)).ok()?;
    let file: File = serde_json::from_str(&text).ok()?;
    if file.audio != audio || file.version != VERSION {
        return None;
    }
    let mut summary = file.summary;
    summary.stale = file.fingerprint != fingerprint(sentences);
    if summary.stale {
        // Sentence numbers past the end would point nowhere.
        let count = sentences.len();
        let said = Said {
            title: summary.title.clone(),
            summary: summary.summary.clone(),
            points: summary.points.clone(),
            outline: summary.outline.clone(),
        };
        let said = checked(said, count).unwrap_or_default();
        summary.points = said.points;
        summary.outline = said.outline;
    }
    Some(summary)
}

pub fn save(
    dir: &Path,
    audio: &str,
    sentences: &[Sentence],
    summary: &Summary,
) -> std::io::Result<()> {
    let file = File {
        version: VERSION,
        audio: audio.to_string(),
        fingerprint: fingerprint(sentences),
        summary: summary.clone(),
    };
    store::write_atomic(&path(dir, audio), &serde_json::to_vec(&file)?)
}

pub fn remove(dir: &Path, audio: &str) -> std::io::Result<()> {
    match std::fs::remove_file(path(dir, audio)) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e),
        _ => Ok(()),
    }
}

#[cfg(test)]
#[path = "summary_tests.rs"]
mod tests;
