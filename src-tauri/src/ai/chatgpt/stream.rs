use super::super::{chat, providers};
use super::PROVIDER;
use serde_json::Value;

fn incomplete() -> String {
    crate::i18n::pick(
        "ChatGPT 的回答不完整，请重试",
        "ChatGPT's answer was incomplete. Try again.",
    )
    .into()
}

/// Prefer the complete assistant message over incremental text, which may be
/// missing or damaged. Never concatenate the same answer from both sources.
fn completed(response: &Value, name: &str, deltas: &str, damaged: bool) -> Result<String, String> {
    if !response["error"].is_null()
        || response["status"]
            .as_str()
            .is_some_and(|s| s != "completed")
    {
        return Err(incomplete());
    }
    let Some(output) = response.get("output") else {
        return if damaged {
            Err(incomplete())
        } else {
            chat::answer(deltas, name)
        };
    };
    let mut text = String::new();
    for item in output.as_array().ok_or_else(incomplete)? {
        if item["type"] != "message"
            || item["phase"] == "commentary"
            || item["role"].as_str().is_some_and(|r| r != "assistant")
        {
            continue;
        }
        if item["status"].as_str().is_some_and(|s| s != "completed") {
            return Err(incomplete());
        }
        text.push_str(&chat::block_text(&item["content"], name)?);
    }
    chat::answer(&text, name)
}

/// Text from a streamed Responses API reply (`stream: true` is required here).
pub fn read_stream(body: &str) -> Result<String, String> {
    let name = providers::find(PROVIDER).map_or("ChatGPT", |p| p.name.get());
    let mut text = String::new();
    let mut done = String::new();
    let mut damaged = false;
    for line in body.lines() {
        let Some(data) = line.strip_prefix("data:") else {
            continue;
        };
        let Ok(event) = serde_json::from_str::<Value>(data.trim()) else {
            damaged = true;
            continue;
        };
        match event["type"].as_str().unwrap_or_default() {
            "response.output_text.delta" => match event["delta"].as_str() {
                Some(delta) => text.push_str(delta),
                None => damaged = true,
            },
            "response.output_text.done" => match event["text"].as_str() {
                Some(part) => done.push_str(part),
                None => damaged = true,
            },
            "response.refusal.delta" | "response.refusal.done" => return Err(chat::refused(name)),
            "response.completed" => {
                if text.is_empty() {
                    text = done;
                } else if !done.is_empty() && done != text {
                    damaged = true;
                }
                return completed(&event["response"], name, &text, damaged);
            }
            "response.incomplete" => {
                return Err(
                    match event["response"]["incomplete_details"]["reason"].as_str() {
                        Some("max_output_tokens") => chat::truncated(name),
                        Some("content_filter") => chat::refused(name),
                        _ => incomplete(),
                    },
                );
            }
            "response.failed" | "error" => {
                let error = &event["response"]["error"];
                let code = error["code"]
                    .as_str()
                    .or(event["code"].as_str())
                    .unwrap_or_default();
                return Err(match code {
                    "subscription_sharing_usage_limit_exceeded" => crate::i18n::pick(
                        "ChatGPT 套餐额度暂时用完了，请稍后再试",
                        "You've used up your ChatGPT plan's usage limit for now. Try again later.",
                    )
                    .into(),
                    "subscription_sharing_usage_unavailable" => crate::i18n::pick(
                        "这个 ChatGPT 账号现在不能共享额度给其他应用",
                        "This ChatGPT account can't share its usage with other apps right now.",
                    )
                    .into(),
                    _ => {
                        let reason = error["message"].as_str().unwrap_or(code);
                        tr!(
                            "ChatGPT 回答失败：{reason}",
                            "ChatGPT couldn't answer: {reason}"
                        )
                    }
                });
            }
            _ => {}
        }
    }
    Err(crate::i18n::pick(
        "ChatGPT 的回答中断了，请重试",
        "ChatGPT's answer was cut off. Try again.",
    )
    .into())
}
