//! Fetching with the system's curl: a feed or Apple's answer as text, and the
//! episode's audio into the app's staging folder with progress.

use crate::run::{run, Output};
use crate::{platform, progress, Ctx};
use shadowing_podcast::words::{fill, say};
use std::fs;
use std::path::Path;
use std::process::Command;

/// Feeds of shows with thousands of episodes run to a few MB; nothing real is this big.
const MAX_TEXT: &str = "50000000";

fn curl(no_revoke: bool) -> Command {
    let mut c = platform::curl();
    c.args([
        "-fsSL",
        "--retry",
        "2",
        "--connect-timeout",
        "20",
        "--proto",
        "=https,http",
    ]);
    c.args([
        "-A",
        concat!("Shadowing-Podcast/", env!("CARGO_PKG_VERSION")),
    ]);
    if no_revoke {
        c.arg("--ssl-no-revoke");
    }
    c
}

/// Runs curl; on Windows once more without the revocation check when it couldn't be
/// done (the certificate itself is still checked).
fn curl_run(
    ctx: &Ctx,
    args: &dyn Fn(&mut Command),
    line: &mut dyn FnMut(&str),
    tick: &mut dyn FnMut(),
) -> Result<Output, String> {
    let mut command = curl(false);
    args(&mut command);
    let out = run(ctx, command, line, tick)?;
    if out.ok || !platform::revocation_unknown(&out.stderr) {
        return Ok(out);
    }
    let mut command = curl(true);
    args(&mut command);
    run(ctx, command, line, tick)
}

/// What went wrong, in words a learner can act on.
fn failure(stderr: &[String]) -> String {
    let last = stderr.last().cloned().unwrap_or_default();
    if last.contains("404") || last.contains("410") {
        say("链接打不开（找不到这个地址）").into()
    } else if last.contains("401") || last.contains("403") {
        say("这个链接不让下载（可能要登录或已经过期）").into()
    } else if last.contains("resolve host")
        || last.contains("connect")
        || last.contains("timed out")
    {
        say("连不上这个网站，请检查网络").into()
    } else if last.is_empty() {
        say("下载失败").into()
    } else {
        fill("下载失败：{e}", &[("e", &last)])
    }
}

/// The text at `url`.
pub fn text(ctx: &Ctx, url: &str) -> Result<String, String> {
    let mut body = String::new();
    let args = |c: &mut Command| {
        c.args(["--max-filesize", MAX_TEXT]).arg(url);
    };
    let out = curl_run(
        ctx,
        &args,
        &mut |l| {
            body.push_str(l);
            body.push('\n');
        },
        &mut || {},
    )?;
    if !out.ok {
        return Err(failure(&out.stderr));
    }
    Ok(body)
}

/// Downloads `url` to `dest` with progress (`size`: bytes expected, 0 = unknown).
pub fn file(ctx: &Ctx, url: &str, dest: &Path, size: u64, message: &str) -> Result<(), String> {
    let part = dest.with_extension("part");
    let _ = fs::remove_file(&part);
    let (dir, name) = (
        part.parent().unwrap_or(&ctx.data),
        part.file_name().unwrap_or_default(),
    );
    let args = |c: &mut Command| {
        c.current_dir(dir).arg("-o").arg(name).arg(url);
    };
    let mut tick = || {
        let done = fs::metadata(&part).map(|m| m.len()).unwrap_or(0);
        // The feed's size is often wrong (or 0): never show more than 100%.
        progress(message, done, if size >= done { size } else { 0 });
    };
    let out = curl_run(ctx, &args, &mut |_| {}, &mut tick)?;
    if !out.ok {
        let _ = fs::remove_file(&part);
        return Err(failure(&out.stderr));
    }
    fs::rename(&part, dest).map_err(|e| e.to_string())
}
