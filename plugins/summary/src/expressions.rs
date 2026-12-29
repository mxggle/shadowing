//! Keep the model's practice examples separate from the verbatim source.
//! Only validated source sentences can become playback targets.

use crate::reply::{self, Node, Point};
use crate::words::{say, Say};
use crate::{answer, Sentence};
use serde::Deserialize;
use serde_json::Value;
use std::ops::Range;

const COUNT: usize = 5;

#[derive(Deserialize)]
pub struct Suggestions {
    #[serde(deserialize_with = "expressions")]
    expressions: Vec<Expression>,
}

// An explicit empty list is a valid answer. A malformed list is retryable.
fn expressions<'de, D: serde::Deserializer<'de>>(d: D) -> Result<Vec<Expression>, D::Error> {
    let items = Vec::<Value>::deserialize(d)?;
    let empty = items.is_empty();
    let parsed: Vec<_> = items
        .into_iter()
        .filter_map(|v| serde_json::from_value(v).ok())
        .collect();
    if !empty && parsed.is_empty() {
        return Err(serde::de::Error::custom("no readable expression"));
    }
    Ok(parsed)
}

impl reply::Answer for Suggestions {
    fn usable(&self) -> bool {
        true
    }
}

#[derive(Deserialize)]
pub struct Ranking {
    #[serde(deserialize_with = "picks")]
    picks: Vec<usize>,
}

fn picks<'de, D: serde::Deserializer<'de>>(d: D) -> Result<Vec<usize>, D::Error> {
    Ok(Vec::<Value>::deserialize(d)?
        .iter()
        .filter_map(reply::number)
        .collect())
}

impl reply::Answer for Ranking {
    fn usable(&self) -> bool {
        self.picks.iter().any(|&i| i > 0)
    }
}

#[derive(Deserialize)]
struct Expression {
    #[serde(deserialize_with = "sentence_number")]
    at: usize,
    quote: String,
    situation: String,
    variation: String,
}

// Some models copy the brackets from the transcript. Reject negative,
// fractional and arbitrary labels rather than stripping punctuation.
fn sentence_number<'de, D: serde::Deserializer<'de>>(d: D) -> Result<usize, D::Error> {
    reply::number(&Value::deserialize(d)?)
        .ok_or_else(|| serde::de::Error::custom("invalid sentence number"))
}

// Don't recognize "art" in "start". Japanese quotes can touch other kana
// and kanji, so require spaces or punctuation only between ASCII word chars.
fn quoted(text: &str, quote: &str) -> bool {
    let word = |b: &u8| b.is_ascii_alphanumeric() || *b == b'_';
    text.match_indices(quote).any(|(at, _)| {
        let before = &text.as_bytes()[..at];
        let after = &text.as_bytes()[at + quote.len()..];
        !(before.last().is_some_and(word) && quote.as_bytes().first().is_some_and(word)
            || after.first().is_some_and(word) && quote.as_bytes().last().is_some_and(word))
    })
}

#[derive(Default)]
pub struct Candidates(Vec<Expression>);

fn flat(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

impl Candidates {
    pub fn add(&mut self, response: Suggestions, sentences: &[Sentence], part: Range<usize>) {
        let before = self.0.len();
        for mut entry in response.expressions {
            entry.quote = flat(&entry.quote);
            entry.situation = flat(&entry.situation);
            entry.variation = flat(&entry.variation);
            if !part.contains(&entry.at)
                || [&entry.quote, &entry.situation, &entry.variation]
                    .iter()
                    .any(|s| !s.chars().any(char::is_alphanumeric) || s.chars().count() > 90)
                || entry.variation.eq_ignore_ascii_case(&entry.quote)
                || !sentences
                    .get(entry.at)
                    .is_some_and(|s| quoted(&flat(&s.text), &entry.quote))
                || self
                    .0
                    .iter()
                    .any(|e| e.at == entry.at || e.quote.eq_ignore_ascii_case(&entry.quote))
            {
                continue;
            }
            self.0.push(entry);
            if self.0.len() == before + COUNT {
                break;
            }
        }
    }

    /// The final model call may only pick candidate numbers, never rewrite
    /// a quote, a variation, or the source sentence number.
    pub fn ballot(&self) -> Option<String> {
        (self.0.len() > COUNT).then(|| {
            self.0
                .iter()
                .enumerate()
                .map(|(i, e)| format!("[{}] {} — {}\n", i + 1, e.quote, e.situation))
                .collect()
        })
    }

    pub fn finish(&self, lang: &str, ranking: Option<Ranking>) -> Result<Value, String> {
        if self.0.is_empty() {
            return Err(say(lang, Say::NoExpressions).into());
        }
        let mut chosen = Vec::new();
        // Fill missing or broken picks with the parts' own recommendations.
        for number in ranking
            .into_iter()
            .flat_map(|r| r.picks)
            .chain(1..=self.0.len())
        {
            if number > 0 && number <= self.0.len() && !chosen.contains(&number) {
                chosen.push(number);
                if chosen.len() == COUNT {
                    break;
                }
            }
        }
        chosen.sort_by_key(|n| self.0[n - 1].at);
        let mut points = Vec::new();
        let mut outline = Vec::new();
        for number in chosen {
            let e = &self.0[number - 1];
            let at = Some(e.at);
            let example = format!("{} {}", say(lang, Say::Try), e.variation);
            points.push(Point {
                text: format!("“{}” — {} · {example}", e.quote, e.situation),
                at,
            });
            let child = |text| Node {
                text,
                at,
                children: vec![],
            };
            outline.push(Node {
                text: e.quote.clone(),
                at,
                children: vec![child(e.situation.clone()), child(example)],
            });
        }
        Ok(answer(
            say(lang, Say::Expressions),
            say(lang, Say::Practice),
            points,
            outline,
        ))
    }
}
