//! Talking to a plugin: its program runs as a child process and exchanges one
//! JSON-RPC 2.0 message per line on stdin / stdout. Cancelling asks first
//! (`$/cancel`), then ends the process.

use super::os;
use serde_json::{json, Value};
use std::collections::VecDeque;
use std::io::{BufRead, BufReader, Write};
use std::path::Path;
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

pub const CANCELLED: &str = "已取消";
const CANCELLED_EN: &str = "Cancelled";
/// How long a plugin gets to stop by itself after `$/cancel`.
const CANCEL_GRACE: Duration = Duration::from_secs(2);
const STDERR_LINES: usize = 20;

/// The error a cancelled call ends with, in the interface language.
fn cancel_error() -> String {
    crate::i18n::pick(CANCELLED, CANCELLED_EN).into()
}

/// Whether an error says the call was cancelled (in any language: the
/// setting may change while a plugin runs).
pub fn is_cancelled(e: &str) -> bool {
    e == CANCELLED || e == CANCELLED_EN || crate::i18n::any_of(CANCELLED, e)
}

/// Why the app didn't do what a plugin asked of it.
#[derive(Debug, Clone, PartialEq)]
pub enum Refused {
    /// Not something this app answers (or not during this call).
    Unknown,
    /// It tried, and this went wrong; the message is shown to the user as it is.
    Failed(String),
}

impl Refused {
    fn error(&self) -> Value {
        match self {
            Refused::Unknown => json!({ "code": -32601, "message": "Method not found" }),
            Refused::Failed(message) => json!({ "code": 1, "message": message }),
        }
    }
}

pub struct Process {
    child: Child,
    stdin: ChildStdin,
    messages: Receiver<Value>,
    stderr: Arc<Mutex<VecDeque<String>>>,
    next_id: u64,
}

impl Process {
    /// Runs `program` in `cwd` with a clean environment (system PATH, home, proxies; see os.rs).
    pub fn spawn(program: &Path, cwd: &Path) -> Result<Self, String> {
        let mut command = Command::new(program);
        command
            .current_dir(cwd)
            .env_clear()
            .envs(os::environment(cfg!(windows), |key| std::env::var_os(key)))
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        let mut child = os::hide(&mut command).spawn().map_err(|e| {
            tr!(
                "插件程序启动不了：{e}",
                "Couldn't start the plugin's program: {e}"
            )
        })?;
        let (stdin, stdout, stderr) =
            match (child.stdin.take(), child.stdout.take(), child.stderr.take()) {
                (Some(i), Some(o), Some(e)) => (i, o, e),
                _ => {
                    return Err(crate::i18n::pick(
                        "插件程序启动不了",
                        "Couldn't start the plugin's program",
                    )
                    .into())
                }
            };

        let (tx, messages) = mpsc::channel();
        std::thread::spawn(move || {
            for line in BufReader::new(stdout).lines() {
                let Ok(line) = line else { break };
                match serde_json::from_str::<Value>(&line) {
                    Ok(msg) => {
                        if tx.send(msg).is_err() {
                            break;
                        }
                    }
                    Err(_) if cfg!(debug_assertions) => println!("[plugin stdout] {line}"),
                    Err(_) => {}
                }
            }
        });
        let lines = Arc::new(Mutex::new(VecDeque::new()));
        let kept = lines.clone();
        std::thread::spawn(move || {
            for line in BufReader::new(stderr).lines() {
                let Ok(line) = line else { break };
                if cfg!(debug_assertions) {
                    eprintln!("[plugin] {line}");
                }
                let mut kept = kept.lock().unwrap();
                if kept.len() == STDERR_LINES {
                    kept.pop_front();
                }
                kept.push_back(line);
            }
        });
        Ok(Process {
            child,
            stdin,
            messages,
            stderr: lines,
            next_id: 1,
        })
    }

    fn send(&mut self, msg: Value) -> Result<(), String> {
        let mut line = msg.to_string();
        line.push('\n');
        self.stdin
            .write_all(line.as_bytes())
            .and_then(|_| self.stdin.flush())
            .map_err(|_| self.gone())
    }

    fn ended(&mut self, cancelled: bool) -> String {
        if cancelled {
            cancel_error()
        } else {
            self.gone()
        }
    }

    /// What to say when the plugin stopped answering: its last words on stderr.
    fn gone(&mut self) -> String {
        // Give the stderr reader a moment to collect what was said on the way out.
        let _ = self.child.wait();
        std::thread::sleep(Duration::from_millis(50));
        let last = self.stderr.lock().unwrap().back().cloned();
        match last {
            Some(line) => tr!(
                "插件意外退出：{line}",
                "The plugin quit unexpectedly: {line}"
            ),
            None => crate::i18n::pick("插件意外退出", "The plugin quit unexpectedly").into(),
        }
    }

    /// Sends a request and waits for its answer. Notifications that arrive
    /// meanwhile (`progress`, `log`) go to `notify`. When `cancel` is set the
    /// plugin is asked to stop; after a grace period it is ended.
    pub fn call(
        &mut self,
        method: &str,
        params: Value,
        cancel: &AtomicBool,
        notify: &mut dyn FnMut(&str, &Value),
    ) -> Result<Value, String> {
        self.call_serving(method, params, cancel, notify, &mut |_, _| {
            Err(Refused::Unknown)
        })
    }

    /// The same, answering what the plugin asks of the app meanwhile (a request:
    /// a message with a `method` and an `id`, such as `ai/chat`) with `serve`.
    pub fn call_serving(
        &mut self,
        method: &str,
        params: Value,
        cancel: &AtomicBool,
        notify: &mut dyn FnMut(&str, &Value),
        serve: &mut dyn FnMut(&str, &Value) -> Result<Value, Refused>,
    ) -> Result<Value, String> {
        let id = self.next_id;
        self.next_id += 1;
        self.send(json!({ "jsonrpc": "2.0", "id": id, "method": method, "params": params }))?;
        let mut asked_to_stop: Option<Instant> = None;
        // When the program ended. Its stdout may not close at the same moment (a
        // process started meanwhile can hold a copy of the pipe), so this is checked too.
        let mut exited: Option<Instant> = None;
        loop {
            if cancel.load(Ordering::Relaxed) {
                match asked_to_stop {
                    None => {
                        asked_to_stop = Some(Instant::now());
                        let note = json!({ "jsonrpc": "2.0", "method": "$/cancel", "params": { "id": id } });
                        if self.send(note).is_err() {
                            return Err(cancel_error());
                        }
                    }
                    Some(at) if at.elapsed() > CANCEL_GRACE => {
                        os::end(&mut self.child);
                        return Err(cancel_error());
                    }
                    Some(_) => {}
                }
            }
            match self.messages.recv_timeout(Duration::from_millis(100)) {
                // A response: our id and no method (a plugin's own request may reuse the number).
                Ok(msg)
                    if msg.get("method").is_none()
                        && msg.get("id").and_then(Value::as_u64) == Some(id) =>
                {
                    if asked_to_stop.is_some() {
                        return Err(cancel_error());
                    }
                    if let Some(error) = msg.get("error") {
                        let message = error.get("message").and_then(Value::as_str);
                        let fallback =
                            crate::i18n::pick("插件出错了", "The plugin ran into a problem");
                        return Err(message.unwrap_or(fallback).to_string());
                    }
                    return Ok(msg.get("result").cloned().unwrap_or(Value::Null));
                }
                Ok(msg) => {
                    let Some(asked) = msg.get("method").and_then(Value::as_str) else {
                        continue;
                    };
                    let params = msg.get("params").unwrap_or(&Value::Null);
                    match msg.get("id").filter(|id| !id.is_null()) {
                        None => notify(asked, params),
                        Some(their) => {
                            let answer = match serve(asked, params) {
                                Ok(result) => {
                                    json!({ "jsonrpc": "2.0", "id": their, "result": result })
                                }
                                Err(refused) => {
                                    json!({ "jsonrpc": "2.0", "id": their, "error": refused.error() })
                                }
                            };
                            self.send(answer)?;
                        }
                    }
                }
                Err(RecvTimeoutError::Timeout) => {
                    if exited.is_none() && self.child.try_wait().is_ok_and(|s| s.is_some()) {
                        exited = Some(Instant::now());
                    }
                    // Long enough for its last lines to come through the reader.
                    if exited.is_some_and(|at| at.elapsed() > Duration::from_millis(300)) {
                        return Err(self.ended(asked_to_stop.is_some()));
                    }
                }
                Err(RecvTimeoutError::Disconnected) => {
                    return Err(self.ended(asked_to_stop.is_some()));
                }
            }
        }
    }
}

impl Drop for Process {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

#[cfg(test)]
#[path = "rpc_tests.rs"]
mod tests;
