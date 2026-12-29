//! Shadowing plugin 总结和思维导图, the part that doesn't talk to the app: what
//! to ask the AI service (prompt.rs), how to cut a long transcript into parts
//! and put the answers for the parts back together (here), and reading the
//! service's answers, which aren't always clean JSON (reply.rs).

pub mod expressions;
pub mod prompt;
pub mod reply;
pub mod words;

use reply::{Node, Part, Point, Whole};
use serde::Deserialize;
use serde_json::{json, Value};

/// A part's transcript, in characters. Long enough that an hour of speech is a
/// handful of parts, short enough for any service's context and a quick answer.
pub const PART: usize = 12_000;
/// The app answers at most this many AI requests a run (summarize.rs, MAX_ASKS).
pub const BUDGET: usize = 40;
/// At most this many parts, so every part and the last request fit in the budget with room to retry.
pub const MAX_PARTS: usize = 30;

/// How long a part is for a transcript this long: `PART`, or longer so there are at most `MAX_PARTS`.
pub fn part_size(lines: &[String]) -> usize {
    let total: usize = lines.iter().map(|l| l.chars().count() + 1).sum();
    PART.max(total.div_ceil(MAX_PARTS - 1))
}

#[derive(Debug, Clone, Deserialize)]
pub struct Sentence {
    pub text: String,
    #[serde(default)]
    pub speaker: Option<u8>,
}

/// When many lines just exceed half the limit, greedy packing can produce
/// nearly twice as many parts as estimated. Doubling only in this case keeps
/// every line and restores the retry budget.
pub fn transcript_parts(lines: &[String]) -> Vec<String> {
    let size = part_size(lines);
    let pieces = parts(lines, size);
    if pieces.len() > MAX_PARTS {
        parts(lines, size.saturating_mul(2))
    } else {
        pieces
    }
}

/// The transcript as the service reads it: one line per sentence, numbered, so
/// it can say where a point is made; who speaks when there is more than one voice.
pub fn lines(sentences: &[Sentence]) -> Vec<String> {
    let voices = sentences
        .iter()
        .filter_map(|s| s.speaker)
        .max()
        .unwrap_or(0)
        > 0;
    sentences
        .iter()
        .enumerate()
        .map(|(i, s)| {
            let text = s.text.split_whitespace().collect::<Vec<_>>().join(" ");
            match s.speaker.filter(|_| voices) {
                Some(v) => format!("[{i}] S{}: {text}", v + 1),
                None => format!("[{i}] {text}"),
            }
        })
        .collect()
}

/// The lines cut into parts of at most `max` characters (a longer line is a part of its own).
pub fn parts(lines: &[String], max: usize) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    let mut part = String::new();
    for line in lines {
        let len = line.chars().count() + 1;
        if !part.is_empty() && part.chars().count() + len > max {
            out.push(std::mem::take(&mut part));
        }
        part.push_str(line);
        part.push('\n');
    }
    if !part.is_empty() {
        out.push(part);
    }
    out
}

/// What the parts said, for the last request: each part's summary, its points
/// (numbered P1…) and its topics (numbered T1…), so the answer can pick by number.
pub fn digest(parts: &[Part]) -> (String, Vec<Point>, Vec<Node>) {
    let mut text = String::new();
    let mut points = Vec::new();
    let mut topics = Vec::new();
    for (k, part) in parts.iter().enumerate() {
        text.push_str(&format!(
            "Part {} of {}:\n{}\n",
            k + 1,
            parts.len(),
            part.summary.trim()
        ));
        for p in &part.points {
            points.push(p.clone());
            text.push_str(&format!("P{}: {}\n", points.len(), p.text));
        }
        for t in &part.outline {
            topics.push(t.clone());
            text.push_str(&format!("T{}: {}\n", topics.len(), t.text));
        }
        text.push('\n');
    }
    (text, points, topics)
}

/// The topics of all parts, grouped into the chapters of the last answer. A topic
/// no chapter takes stays where it was, on its own; with no usable chapters the
/// topics are the branches as they are.
pub fn chapters(whole: &Whole, topics: Vec<Node>) -> Vec<Node> {
    let mut slots: Vec<Option<Node>> = topics.into_iter().map(Some).collect();
    let mut out: Vec<(usize, Node)> = Vec::new();
    for chapter in &whole.chapters {
        if chapter.text.trim().is_empty() {
            continue;
        }
        let mut children: Vec<Node> = Vec::new();
        let mut first = usize::MAX;
        for &t in &chapter.topics {
            if let Some(node) = t
                .checked_sub(1)
                .and_then(|i| slots.get_mut(i))
                .and_then(Option::take)
            {
                first = first.min(t - 1);
                children.push(node);
            }
        }
        if children.is_empty() {
            continue;
        }
        let at = children.iter().filter_map(|c| c.at).min();
        // A chapter of one topic is that topic.
        let node = if children.len() == 1 {
            children.pop().unwrap()
        } else {
            Node {
                text: chapter.text.trim().to_string(),
                at,
                children,
            }
        };
        out.push((first, node));
    }
    for (i, slot) in slots.into_iter().enumerate() {
        if let Some(node) = slot {
            out.push((i, node));
        }
    }
    out.sort_by_key(|(i, _)| *i);
    out.into_iter().map(|(_, n)| n).collect()
}

/// The points the last answer picked (by number, or written anew), else the parts' own.
pub fn picked(whole: &Whole, points: &[Point]) -> Vec<Point> {
    let mut out: Vec<Point> = whole
        .points
        .iter()
        .filter(|p| !p.text.trim().is_empty())
        .map(|p| {
            // "P3" alone: that point as the part wrote it.
            let by_number = p
                .text
                .trim()
                .strip_prefix('P')
                .and_then(|n| n.parse::<usize>().ok());
            match by_number
                .and_then(|n| n.checked_sub(1))
                .and_then(|i| points.get(i))
            {
                Some(found) => found.clone(),
                None => p.clone(),
            }
        })
        .collect();
    if out.is_empty() {
        out = points.to_vec();
    }
    out
}

/// The answer to `summarize/run`.
pub fn answer(title: &str, summary: &str, points: Vec<Point>, outline: Vec<Node>) -> Value {
    json!({ "title": title, "summary": summary, "points": points, "outline": outline })
}

#[cfg(test)]
mod tests;
