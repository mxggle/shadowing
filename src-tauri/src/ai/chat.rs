//! One-shot chat completion over three wire formats: OpenAI-compatible
//! `/chat/completions` (OpenAI, Gemini, DeepSeek, OpenRouter, Ollama, LM Studio,
//! custom), Anthropic's own `/messages`, and ChatGPT's streamed `/responses`.

mod format;
pub(crate) mod structured;

use super::providers::Api;
use super::Target;
use serde_json::{json, Value};
use std::time::Duration;

/// Time for a short answer. Replies aren't streamed, so the whole answer has to arrive
/// within the limit; a long one (`max_tokens`) gets more, and a model on this Mac
/// (slower, and it may first have to load into memory) gets double.
const BASE_TIMEOUT: Duration = Duration::from_secs(120);
const TOKENS_PER_SEC: u64 = 20;

pub struct Prompt<'a> {
    pub system: &'a str,
    pub user: &'a str,
    pub max_tokens: u32,
}

fn timeout(target: &Target, prompt: &Prompt<'_>) -> Duration {
    let t = BASE_TIMEOUT.max(Duration::from_secs(
        u64::from(prompt.max_tokens) / TOKENS_PER_SEC,
    ));
    if target.preset.local {
        t * 2
    } else {
        t
    }
}

pub async fn complete(target: &Target, model: &str, prompt: &Prompt<'_>) -> Result<String, String> {
    complete_with_schema(target, model, prompt, None).await
}

pub(crate) async fn complete_with_schema(
    target: &Target,
    model: &str,
    prompt: &Prompt<'_>,
    schema: Option<Value>,
) -> Result<String, String> {
    let wait = timeout(target, prompt);
    let name = target.preset.name.get();
    match target.preset.api {
        Api::OpenAi => {
            // OpenAI's own reasoning models reject `max_tokens`; everyone else expects it.
            let limit = if target.preset.id == "openai" {
                "max_completion_tokens"
            } else {
                "max_tokens"
            };
            let mut body = json!({
                "model": model,
                "messages": [
                    { "role": "system", "content": prompt.system },
                    { "role": "user", "content": prompt.user },
                ],
            });
            body[limit] = json!(prompt.max_tokens);
            let text = format::send(target, "/chat/completions", body, schema, wait).await?;
            openai_text(&text, name)
        }
        Api::Anthropic => {
            let body = json!({
                "model": model,
                "max_tokens": prompt.max_tokens,
                "system": prompt.system,
                "messages": [{ "role": "user", "content": prompt.user }],
            });
            let text = format::send(target, "/messages", body, schema, wait).await?;
            anthropic_text(&text, name)
        }
        Api::Responses => {
            // This route requires streaming and no server-side storage; length limits aren't accepted.
            let body = json!({
                "model": model,
                "instructions": prompt.system,
                "input": [{ "role": "user", "content": prompt.user }],
                "store": false,
                "stream": true,
            });
            let text = format::send(target, "/responses", body, schema, wait).await?;
            super::chatgpt::read_stream(&text)
        }
        Api::Builtin => Err(crate::i18n::pick(
            "这个服务不能用于解释",
            "This service can't be used for explanations.",
        )
        .into()),
    }
}

fn unreadable(name: &str) -> String {
    tr!(
        "{name} 的回复无法识别，或者回答为空（可能被截断）",
        "The reply from {name} couldn't be read, or it was empty (it may have been cut off)."
    )
}

pub(crate) fn truncated(name: &str) -> String {
    tr!(
        "{name} 的回答被截断，请缩短内容或换一个模型",
        "The reply from {name} was cut off. Try a shorter input or another model."
    )
}

pub(crate) fn refused(name: &str) -> String {
    tr!(
        "{name} 未提供回答，请检查内容或换一个模型",
        "{name} didn't provide an answer. Check the content or try another model."
    )
}

/// A model can stop at a valid-looking JSON boundary and still have more to say.
/// Some compatible servers omit the reason entirely.
fn check_stop(reason: &Value, name: &str) -> Result<(), String> {
    match reason
        .as_str()
        .unwrap_or_default()
        .to_ascii_lowercase()
        .as_str()
    {
        "length" | "max_tokens" | "max_output_tokens" | "model_context_window_exceeded" => {
            Err(truncated(name))
        }
        "content_filter" | "refusal" | "safety" | "blocked" => Err(refused(name)),
        "tool_calls"
        | "function_call"
        | "tool_use"
        | "pause_turn"
        | "error"
        | "insufficient_system_resource" => Err(unreadable(name)),
        _ => Ok(()),
    }
}

fn openai_text(body: &str, name: &str) -> Result<String, String> {
    let v: Value = serde_json::from_str(body).map_err(|_| unreadable(name))?;
    let choice = &v["choices"][0];
    let message = &choice["message"];
    if !v["error"].is_null() || !choice["error"].is_null() {
        return Err(unreadable(name));
    }
    if message["refusal"]
        .as_str()
        .is_some_and(|s| !s.trim().is_empty())
    {
        return Err(refused(name));
    }
    check_stop(&choice["finish_reason"], name)?;
    match &message["content"] {
        Value::String(s) => answer(s, name),
        blocks => block_text(blocks, name),
    }
}

fn anthropic_text(body: &str, name: &str) -> Result<String, String> {
    let v: Value = serde_json::from_str(body).map_err(|_| unreadable(name))?;
    if !v["error"].is_null() {
        return Err(unreadable(name));
    }
    check_stop(&v["stop_reason"], name)?;
    block_text(&v["content"], name)
}

/// Collect only user-visible text. Thinking blocks can contain draft answers.
pub(super) fn block_text(blocks: &Value, name: &str) -> Result<String, String> {
    let mut text = String::new();
    for part in blocks.as_array().ok_or_else(|| unreadable(name))? {
        match part["type"].as_str() {
            Some("text" | "output_text") => {
                text.push_str(part["text"].as_str().ok_or_else(|| unreadable(name))?);
            }
            Some("refusal") => return Err(refused(name)),
            _ => {}
        }
    }
    answer(&text, name)
}

/// Some local reasoning models put one or more thinking blocks before the
/// answer. Never interpret an unfinished block as the final response.
pub(super) fn answer(text: &str, name: &str) -> Result<String, String> {
    let mut s = text.trim();
    // A server may have consumed the initial opening tag as part of its prompt.
    if !s.starts_with(['{', '[', '`']) && !s.starts_with("<think>") {
        if let Some((_, rest)) = s.split_once("</think>") {
            s = rest.trim_start();
        }
    }
    while let Some(reasoning) = s.strip_prefix("<think>") {
        let (_, rest) = reasoning
            .split_once("</think>")
            .ok_or_else(|| truncated(name))?;
        s = rest.trim_start();
    }
    if s.is_empty() {
        return Err(unreadable(name));
    }
    Ok(s.to_string())
}

#[cfg(test)]
mod tests;
