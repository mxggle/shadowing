//! Shadowing plugin: 总结和思维导图. Speaks the app's plugin protocol (JSON-RPC 2.0,
//! one message per line on stdin / stdout; see docs/plugin-dev.md): a summarizer
//! (`summarize/run`). It has no key and doesn't go online: each question for the
//! AI goes to the app (`ai/chat`), which sends it to the service set up there.
//! A long transcript is gone through in parts, then the parts are joined.

use serde_json::{json, Value};
use shadowing_summary::expressions::{Candidates, Suggestions};
use shadowing_summary::reply::{self, Full, Part, Whole};
use shadowing_summary::words::{self, Say};
use shadowing_summary::{
    answer, chapters, digest, lines, picked, prompt, transcript_parts, Sentence, BUDGET,
};
use std::io::{BufRead, Lines, StdinLock, Write};

fn send(msg: Value) {
    let mut out = std::io::stdout().lock();
    let _ = writeln!(out, "{msg}");
    let _ = out.flush();
}

/// Steps done of all of them (one per part, and the last one).
fn progress(message: &str, done: usize, total: usize) {
    send(json!({
        "jsonrpc": "2.0",
        "method": "progress",
        "params": { "message": message, "done": done, "total": total },
    }));
}

struct App {
    input: Lines<StdinLock<'static>>,
    asked: u64,
}

impl App {
    /// Asks the AI through the app and waits for the answer. `$/cancel` meanwhile ends the plugin.
    fn ask(&mut self, system: &str, user: &str, max_tokens: u32) -> Result<String, String> {
        self.asked += 1;
        let id = format!("ai-{}", self.asked);
        send(json!({
            "jsonrpc": "2.0", "id": id, "method": "ai/chat",
            "params": { "system": system, "user": user, "maxTokens": max_tokens },
        }));
        for line in self.input.by_ref() {
            let Ok(msg) = serde_json::from_str::<Value>(&line.map_err(|e| e.to_string())?) else {
                continue;
            };
            if msg["method"] == "$/cancel" {
                std::process::exit(0);
            }
            if msg["id"] == id.as_str() && msg.get("method").is_none() {
                if let Some(error) = msg.get("error") {
                    return Err(error["message"]
                        .as_str()
                        .unwrap_or("ai/chat failed")
                        .to_string());
                }
                return Ok(msg["result"]["text"]
                    .as_str()
                    .unwrap_or_default()
                    .to_string());
            }
        }
        std::process::exit(0)
    }

    /// Asks, and once more if the answer can't be read and the app's budget still leaves room
    /// for the `after` requests that must follow.
    fn ask_for<T: reply::Answer>(
        &mut self,
        system: &str,
        user: &str,
        max_tokens: u32,
        after: usize,
    ) -> Result<Option<T>, String> {
        for attempt in 0..2 {
            if attempt == 1 && self.asked as usize + 1 + after > BUDGET {
                break;
            }
            let text = self.ask(system, user, max_tokens)?;
            match reply::parse::<T>(&text) {
                Ok(read) => return Ok(Some(read)),
                Err(e) => eprintln!("unreadable answer: {e}"),
            }
        }
        Ok(None)
    }

    fn expressions(
        &mut self,
        lang: &str,
        write_in: &str,
        title: &str,
        sentences: &[Sentence],
        pieces: &[String],
    ) -> Result<Value, String> {
        let system = prompt::expressions(write_in);
        let steps = pieces.len() + usize::from(pieces.len() > 1);
        let mut candidates = Candidates::default();
        let mut start = 0;
        let mut readable = false;
        for (k, piece) in pieces.iter().enumerate() {
            progress(words::say(lang, Say::Selecting), k, steps);
            let end = start + piece.lines().count();
            if let Some(response) = self.ask_for::<Suggestions>(
                &system,
                &prompt::transcript(title, piece),
                2048,
                steps - k - 1,
            )? {
                readable = true;
                candidates.add(response, sentences, start..end);
            }
            start = end;
        }
        if !readable {
            return Err(words::say(lang, Say::Unreadable).into());
        }
        let ranking = if let Some(ballot) = candidates.ballot() {
            progress(words::say(lang, Say::Selecting), pieces.len(), steps);
            self.ask_for(prompt::RANK, &ballot, 256, 0)?
        } else {
            None
        };
        candidates.finish(lang, ranking)
    }

    fn summarize(&mut self, params: &Value) -> Result<Value, String> {
        let lang = params["language"].as_str().unwrap_or("en");
        let original = params["settings"]["language"] == "original";
        let write_in = prompt::language(lang, original);
        let title = params["title"].as_str().unwrap_or_default();
        let sentences: Vec<Sentence> =
            serde_json::from_value(params["sentences"].clone()).unwrap_or_default();
        if sentences.iter().all(|s| s.text.trim().is_empty()) {
            return Err(words::say(lang, Say::Empty).into());
        }
        let unreadable = || words::say(lang, Say::Unreadable).to_string();
        let numbered = lines(&sentences);
        let pieces = transcript_parts(&numbered);
        if params["settings"]["mode"] == "expressions" {
            return self.expressions(lang, &write_in, title, &sentences, &pieces);
        }
        let steps = pieces.len() + usize::from(pieces.len() > 1);

        if let [only] = pieces.as_slice() {
            progress(words::say(lang, Say::Writing), 0, steps);
            let full: Full = self
                .ask_for(
                    &prompt::full(&write_in),
                    &prompt::transcript(title, only),
                    4096,
                    0,
                )?
                .ok_or_else(unreadable)?;
            return Ok(answer(
                &full.title,
                &full.summary,
                full.points,
                full.outline,
            ));
        }

        let mut said: Vec<Part> = Vec::new();
        for (k, piece) in pieces.iter().enumerate() {
            progress(&words::reading(lang, k + 1, pieces.len()), k, steps);
            let system = prompt::part(&write_in, k + 1, pieces.len());
            // The parts after this one, and the last request.
            let after = pieces.len() - k;
            // A part whose answer can't be read is left out: the others still make a summary.
            if let Some(part) =
                self.ask_for::<Part>(&system, &prompt::transcript(title, piece), 3072, after)?
            {
                said.push(part);
            }
        }
        if said.is_empty() {
            return Err(unreadable());
        }
        progress(words::say(lang, Say::Writing), pieces.len(), steps);
        let (text, points, topics) = digest(&said);
        let mut whole: Whole = self
            .ask_for(
                &prompt::whole(&write_in),
                &prompt::digest(title, &text),
                3072,
                0,
            )?
            .unwrap_or_default();
        // A partial answer may contain useful chapter groupings but no summary.
        if whole.summary.trim().is_empty() {
            whole.summary = said
                .iter()
                .map(|p| p.summary.trim())
                .filter(|s| !s.is_empty())
                .collect::<Vec<_>>()
                .join("\n\n");
        }
        let points = picked(&whole, &points);
        Ok(answer(
            &whole.title,
            &whole.summary,
            points,
            chapters(&whole, topics),
        ))
    }
}

fn main() {
    let mut app = App {
        input: std::io::stdin().lock().lines(),
        asked: 0,
    };
    while let Some(Ok(line)) = app.input.next() {
        let Ok(msg) = serde_json::from_str::<Value>(&line) else {
            continue;
        };
        let Some(id) = msg.get("id").cloned() else {
            continue;
        };
        let result = match msg["method"].as_str().unwrap_or_default() {
            "initialize" => {
                Ok(json!({ "name": "总结和思维导图", "version": env!("CARGO_PKG_VERSION") }))
            }
            "summarize/run" => app.summarize(&msg["params"]),
            other => Err(format!("unknown method {other}")),
        };
        send(match result {
            Ok(result) => json!({ "jsonrpc": "2.0", "id": id, "result": result }),
            Err(message) => {
                json!({ "jsonrpc": "2.0", "id": id, "error": { "code": 1, "message": message } })
            }
        });
    }
}
