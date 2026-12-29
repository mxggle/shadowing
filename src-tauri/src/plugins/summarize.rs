//! 总结: a plugin turns the whole transcript into a summary, key points and a
//! mind map (`summarize/run`; what it may answer is in summary.rs). It can't
//! reach the user's AI service or its key, so it asks the app (`ai/chat`), which
//! sends the request to the service set up for 句子解释. Only while summarizing,
//! a fixed number of times, so a plugin can't run up the bill.

use super::import::{open, progress_of};
use super::rpc::{is_cancelled, Refused};
use super::summary::{self, Said, Summary};
use super::{installed, options, Installed};
use crate::ai::chat::{self, Prompt};
use crate::ai::secrets::Secrets;
use crate::ai::{self, Target};
use crate::{transcript, AppState};
use serde::Serialize;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State};

/// Requests to the AI service in one run, at most.
const MAX_ASKS: usize = 40;
/// What one request may hold (characters) and ask back (tokens).
const MAX_SYSTEM: usize = 20_000;
const MAX_USER: usize = 200_000;
const MAX_TOKENS: u64 = 8192;

/// The run in progress, to cancel.
#[derive(Default)]
pub struct Summarizing(Mutex<Option<Arc<AtomicBool>>>);

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct Progress<'a> {
    path: &'a str,
    message: String,
    done: u64,
    total: u64,
}

/// The first installed plugin that summarizes, with its summarizer's id.
fn summarizer(state: &AppState) -> Option<(Installed, String)> {
    installed(state).into_iter().find_map(|p| {
        let id = p.manifest.contributes.summarizers.first()?.id.clone();
        Some((p, id))
    })
}

// These are fixed directory names. The default keeps pre-0.2 summaries in place.
const VARIANTS: [&str; 4] = [
    "outline",
    "outline-original",
    "expressions",
    "expressions-original",
];

fn settings_for(state: &AppState, plugin: &Installed) -> HashMap<String, Value> {
    state.read(|s| {
        let saved = s.plugins.get(&plugin.manifest.id).map(|p| &p.settings);
        options::values(&plugin.manifest.contributes.settings, saved)
    })
}

fn variant(settings: &HashMap<String, Value>) -> &'static str {
    let expressions = settings.get("mode").and_then(Value::as_str) == Some("expressions");
    let original = settings.get("language").and_then(Value::as_str) == Some("original");
    VARIANTS[usize::from(expressions) * 2 + usize::from(original)]
}

fn cache_dir(root: &std::path::Path, variant: &str) -> std::path::PathBuf {
    let dir = root.join("summaries");
    if variant == "outline" {
        dir
    } else {
        dir.join(variant)
    }
}

/// What the plugin asked for in an `ai/chat` request, checked.
pub(super) fn prompt_of(params: &Value) -> Result<(String, String, u32), Refused> {
    let text = |key: &str, max: usize| -> Result<String, Refused> {
        let t = params[key].as_str().unwrap_or_default();
        if t.chars().count() > max {
            return Err(Refused::Failed(
                crate::i18n::pick(
                    "插件发给 AI 的内容太长了",
                    "What the plugin sent to the AI is too long",
                )
                .into(),
            ));
        }
        Ok(t.to_string())
    };
    let user = text("user", MAX_USER)?;
    if user.trim().is_empty() {
        return Err(Refused::Failed("ai/chat: user is empty".into()));
    }
    let tokens = params["maxTokens"]
        .as_u64()
        .unwrap_or(4096)
        .clamp(256, MAX_TOKENS);
    Ok((text("system", MAX_SYSTEM)?, user, tokens as u32))
}

async fn cancelled(flag: &AtomicBool) {
    while !flag.load(Ordering::Relaxed) {
        tokio::time::sleep(Duration::from_millis(200)).await;
    }
}

/// Answers the plugin's `ai/chat` requests with the explanation model.
fn asker(
    target: Target,
    model: String,
    cancel: Arc<AtomicBool>,
) -> impl FnMut(&str, &Value) -> Result<Value, Refused> {
    let mut asked = 0;
    move |method, params| {
        if method != "ai/chat" {
            return Err(Refused::Unknown);
        }
        asked += 1;
        if asked > MAX_ASKS {
            return Err(Refused::Failed(
                crate::i18n::pick(
                    "插件问 AI 的次数太多，停下了",
                    "The plugin asked the AI too many times, so it was stopped",
                )
                .into(),
            ));
        }
        let (system, user, max_tokens) = prompt_of(params)?;
        let prompt = Prompt {
            system: &system,
            user: &user,
            max_tokens,
        };
        let answer = tauri::async_runtime::block_on(async {
            tokio::select! {
                r = chat::complete(&target, &model, &prompt) => r,
                _ = cancelled(&cancel) => Err(crate::transcribe::cancelled_error()),
            }
        });
        answer
            .map(|text| json!({ "text": text }))
            .map_err(Refused::Failed)
    }
}

/// Summarizes a track's transcript with the summarizing plugin, keeps the result
/// and gives it back. Progress goes out as `summary:progress`.
#[tauri::command]
pub async fn plugins_summarize(
    app: AppHandle,
    state: State<'_, AppState>,
    secrets: State<'_, Secrets>,
    running: State<'_, Summarizing>,
    path: String,
    expected: Option<String>,
) -> Result<Summary, String> {
    let audio = state.audio(&path)?.to_string_lossy().into_owned();
    let transcript = transcript::for_track(&state, &path)?.ok_or(crate::i18n::pick(
        "这个音频没有字幕",
        "This audio has no subtitles.",
    ))?;
    let (plugin, id) = summarizer(&state).ok_or(crate::i18n::pick(
        "没有装能总结的插件",
        "No plugin that summarizes is installed",
    ))?;
    // Snapshot the options before any await. A setting changed in another view
    // must never put a result under the wrong in-memory key.
    let settings = settings_for(&state, &plugin);
    let variant = variant(&settings);
    if expected.as_deref().is_some_and(|v| v != variant) {
        return Err(crate::transcribe::cancelled_error());
    }
    let cancel = Arc::new(AtomicBool::new(false));
    if let Some(earlier) = running.0.lock().unwrap().replace(cancel.clone()) {
        earlier.store(true, Ordering::Relaxed);
    }
    let (target, model) = tokio::select! {
        biased;
        _ = cancelled(&cancel) => return Err(crate::transcribe::cancelled_error()),
        result = ai::chat_target(&state, &secrets) => result?,
    };
    let source = format!(
        "{}{} · {model}",
        if target.preset.local {
            crate::i18n::pick("本机 ", "Local ")
        } else {
            ""
        },
        target.preset.name.get()
    );

    let lang = crate::i18n::current();
    let title = std::path::Path::new(&audio)
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_default();
    let sentences = &transcript.sentences;
    let params = json!({
        "summarizer": id,
        "title": title,
        "language": lang,
        "sentences": sentences.iter().map(|s| json!({ "text": s.text, "start": s.start, "end": s.end, "speaker": s.speaker })).collect::<Vec<_>>(),
        "sections": transcript.sections,
        "settings": settings,
    });

    let name = plugin.manifest.name.clone();
    let job = {
        let (app, path, cancel) = (app.clone(), path.clone(), cancel.clone());
        tauri::async_runtime::spawn_blocking(move || {
            let mut process = open(&app, &plugin, &cancel)?;
            let mut notify = |method: &str, params: &Value| {
                if let Some((message, done, total)) = progress_of(method, params) {
                    let note = Progress {
                        path: &path,
                        message,
                        done,
                        total,
                    };
                    let _ = app.emit("summary:progress", note);
                }
            };
            let mut serve = asker(target, model, cancel.clone());
            let result =
                process.call_serving("summarize/run", params, &cancel, &mut notify, &mut serve);
            cancel.store(true, Ordering::Relaxed);
            result
        })
    };
    let result = job.await.map_err(|e| e.to_string())?;
    {
        // Done: unless a newer run took its place.
        let mut current = running.0.lock().unwrap();
        if current.as_ref().is_some_and(|c| Arc::ptr_eq(c, &cancel)) {
            current.take();
        }
    }
    let answer = result.map_err(|e| {
        if is_cancelled(&e) {
            crate::transcribe::cancelled_error()
        } else {
            e
        }
    })?;
    let said = serde_json::from_value::<Said>(answer)
        .ok()
        .and_then(|s| summary::checked(s, sentences.len()))
        .ok_or(crate::i18n::pick(
            "插件没有给出总结",
            "The plugin didn't come back with a summary",
        ))?;
    let made = Summary {
        title: if said.title.is_empty() {
            title
        } else {
            said.title
        },
        summary: said.summary,
        points: said.points,
        outline: said.outline,
        plugin: name,
        source,
        lang: lang.into(),
        stale: false,
    };
    let state = app.state::<AppState>();
    if let Err(e) = summary::save(
        &cache_dir(&state.data_dir(), variant),
        &audio,
        sentences,
        &made,
    ) {
        eprintln!("could not keep the summary: {e}");
    }
    Ok(made)
}

#[tauri::command]
pub fn plugins_summarize_cancel(running: State<Summarizing>) {
    if let Some(flag) = running.0.lock().unwrap().take() {
        flag.store(true, Ordering::Relaxed);
    }
}

/// The summary kept for a track, if one was made.
#[tauri::command]
pub fn plugins_summary(
    state: State<AppState>,
    path: String,
    expected: Option<String>,
) -> Result<Option<Summary>, String> {
    let audio = state.audio(&path)?.to_string_lossy().into_owned();
    let Some(transcript) = transcript::for_track(&state, &path)? else {
        return Ok(None);
    };
    let settings = summarizer(&state)
        .map(|(plugin, _)| settings_for(&state, &plugin))
        .unwrap_or_default();
    let variant = variant(&settings);
    if expected.as_deref().is_some_and(|v| v != variant) {
        return Ok(None);
    }
    Ok(summary::load(
        &cache_dir(&state.data_dir(), variant),
        &audio,
        &transcript.sentences,
    ))
}

/// Forgets a track's summary (its transcript was removed).
pub fn forget(state: &AppState, audio: &str) {
    for variant in VARIANTS {
        let _ = summary::remove(&cache_dir(&state.data_dir(), variant), audio);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_legacy_summaries_and_separates_mode_and_language() {
        let root = tempfile::tempdir().unwrap();
        assert_eq!(
            cache_dir(root.path(), variant(&HashMap::new())),
            root.path().join("summaries")
        );
        for mode in ["outline", "expressions"] {
            for language in ["interface", "original"] {
                let opts = HashMap::from([
                    ("mode".into(), json!(mode)),
                    ("language".into(), json!(language)),
                ]);
                let dir = cache_dir(root.path(), variant(&opts));
                assert_eq!(summary::load(&dir, "track", &[]), None);
                let result = Summary {
                    title: format!("{mode}-{language}"),
                    ..Default::default()
                };
                summary::save(&dir, "track", &[], &result).unwrap();
                assert_eq!(summary::load(&dir, "track", &[]), Some(result));
            }
        }
    }

    #[test]
    fn checks_what_the_plugin_asks_the_ai() {
        let (system, user, tokens) =
            prompt_of(&json!({ "system": "s", "user": "u", "maxTokens": 99999 })).unwrap();
        assert_eq!(
            (system.as_str(), user.as_str(), tokens),
            ("s", "u", MAX_TOKENS as u32)
        );
        assert_eq!(prompt_of(&json!({ "user": "u" })).unwrap().2, 4096);
        assert_eq!(
            prompt_of(&json!({ "user": "u", "maxTokens": 1 }))
                .unwrap()
                .2,
            256
        );
        assert!(prompt_of(&json!({ "user": "  " })).is_err());
        assert!(prompt_of(&json!({ "user": "x".repeat(MAX_USER + 1) })).is_err());
    }

    #[test]
    fn asks_only_for_chat_and_only_so_many_times() {
        let target = Target {
            preset: ai::providers::find("ollama").unwrap(),
            base_url: "http://127.0.0.1:9".into(),
            key: None,
        };
        // Already cancelled: no request goes out, each ask ends at once.
        let cancel = Arc::new(AtomicBool::new(true));
        let mut serve = asker(target, "m".into(), cancel);
        assert_eq!(serve("files/read", &json!({})), Err(Refused::Unknown));
        for _ in 0..MAX_ASKS {
            assert!(matches!(
                serve("ai/chat", &json!({ "user": "u" })),
                Err(Refused::Failed(_))
            ));
        }
        let Err(Refused::Failed(last)) = serve("ai/chat", &json!({ "user": "u" })) else {
            panic!("refused");
        };
        assert!(last.contains("太多") || last.contains("too many"), "{last}");
    }
}
