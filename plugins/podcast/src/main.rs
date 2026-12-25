//! Shadowing plugin: 播客导入. Speaks the app's plugin protocol (JSON-RPC 2.0,
//! one message per line on stdin / stdout; see docs/plugin-dev.md). Reading the
//! link, the feed and the transcript is in the library (lib.rs); this program
//! fetches with the system's curl and answers the app.

mod net;
mod platform;
mod run;

use serde_json::{json, Value};
use shadowing_podcast::episode::{self, Found};
use shadowing_podcast::transcript::{self, Kind};
use shadowing_podcast::words::{self, say};
use std::io::{BufRead, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc};

pub const CANCELLED: &str = "已取消";

fn send(msg: Value) {
    let mut out = std::io::stdout().lock();
    let _ = writeln!(out, "{msg}");
    let _ = out.flush();
}

/// A `progress` note: what is happening, and bytes done of total (0 = unknown).
pub fn progress(message: &str, done: u64, total: u64) {
    send(json!({
        "jsonrpc": "2.0",
        "method": "progress",
        "params": { "message": message, "done": done, "total": total },
    }));
}

pub struct Ctx {
    pub data: PathBuf,
    pub cancel: Arc<AtomicBool>,
}

impl Ctx {
    pub fn cancelled(&self) -> bool {
        self.cancel.load(Ordering::Relaxed)
    }
}

fn find(ctx: &Ctx, url: &str) -> Result<Found, String> {
    progress(say("读取节目"), 0, 0);
    episode::find(url, &mut |u| net::text(ctx, u))
}

/// Downloads the episode (and its transcript when asked) into `out`.
fn download(ctx: &Ctx, url: &str, out: &Path, subtitles: Option<&str>) -> Result<Value, String> {
    let found = find(ctx, url)?;
    let e = &found.episode;
    let (ext, video) = episode::audio_file(e)?;
    let mut files = Vec::new();
    // The transcript first: small, and a broken one shouldn't cost the audio download.
    if subtitles.is_some() {
        if let Some((t, kind)) = episode::transcript(&found) {
            let lang = episode::transcript_language(&found, t);
            match fetch_transcript(ctx, &t.url, kind, out, &lang) {
                Ok(name) => files.push(json!({ "path": name, "kind": "subtitle", "lang": lang })),
                // Without it the episode can still be transcribed in the app.
                Err(e) if e != CANCELLED => eprintln!("transcript: {e}"),
                Err(e) => return Err(e),
            }
        }
    }
    let name = format!("episode.{ext}");
    let message = if video {
        say("下载视频")
    } else {
        say("下载音频")
    };
    net::file(ctx, &e.audio, &out.join(&name), e.audio_size, message)?;
    files.insert(
        0,
        json!({ "path": name, "kind": if video { "video" } else { "audio" } }),
    );
    Ok(json!({ "title": e.title, "files": files }))
}

fn fetch_transcript(
    ctx: &Ctx,
    url: &str,
    kind: Kind,
    out: &Path,
    lang: &str,
) -> Result<String, String> {
    progress(say("下载字幕"), 0, 0);
    let text = net::text(ctx, url)?;
    let text = match kind {
        Kind::Json => transcript::json_to_vtt(&text)?,
        Kind::Vtt | Kind::Srt => text,
    };
    let name = format!("episode.{lang}.{}", kind.extension());
    std::fs::write(out.join(&name), text).map_err(|e| e.to_string())?;
    Ok(name)
}

fn handle(
    ctx: &mut Option<Ctx>,
    cancel: &Arc<AtomicBool>,
    method: &str,
    params: &Value,
) -> Result<Value, String> {
    if method == "initialize" {
        words::set(params["language"].as_str());
        let data = params["dataDir"]
            .as_str()
            .map(PathBuf::from)
            .or_else(|| std::env::current_dir().ok())
            .ok_or("No data folder")?;
        *ctx = Some(Ctx {
            data,
            cancel: cancel.clone(),
        });
        return Ok(json!({ "name": "播客导入", "version": env!("CARGO_PKG_VERSION") }));
    }
    let ctx = ctx.as_ref().ok_or("Not initialized")?;
    let url = params["url"].as_str().unwrap_or_default();
    match method {
        "import/resolve" => Ok(episode::resolved(&find(ctx, url)?)),
        "import/run" => {
            let out = params["outDir"].as_str().ok_or("No outDir")?;
            download(ctx, url, Path::new(out), params["subtitles"].as_str())
        }
        other => Err(format!("Unknown method “{other}”")),
    }
}

fn main() {
    let cancel = Arc::new(AtomicBool::new(false));
    let (tx, requests) = mpsc::channel::<Value>();
    // Reads ahead so `$/cancel` is seen while a request is being worked on.
    std::thread::spawn({
        let cancel = cancel.clone();
        move || {
            for line in std::io::stdin().lock().lines() {
                let Ok(line) = line else { break };
                let Ok(msg) = serde_json::from_str::<Value>(&line) else {
                    continue;
                };
                if msg["method"] == "$/cancel" {
                    cancel.store(true, Ordering::Relaxed);
                } else if tx.send(msg).is_err() {
                    break;
                }
            }
        }
    });

    let mut ctx = None;
    for msg in requests {
        let (Some(id), Some(method)) = (msg.get("id").cloned(), msg["method"].as_str()) else {
            continue;
        };
        cancel.store(false, Ordering::Relaxed);
        let reply = match handle(&mut ctx, &cancel, method, &msg["params"]) {
            Ok(result) => json!({ "jsonrpc": "2.0", "id": id, "result": result }),
            Err(message) => {
                json!({ "jsonrpc": "2.0", "id": id, "error": { "code": 1, "message": message } })
            }
        };
        send(reply);
    }
}
