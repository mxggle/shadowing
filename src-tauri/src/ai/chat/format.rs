//! Negotiate output format separately from the task. A gateway may implement
//! chat completions but reject an optional parameter for a particular model.
use super::{Api, Target};
use crate::ai::http::describe_status;
use serde_json::{json, Value};
use std::time::Duration;

fn option(target: &Target, schema: Value) -> Option<(&'static str, Value)> {
    let strict = || json!({"name": "result", "schema": schema, "strict": true});
    Some(match target.preset.api {
        Api::OpenAi => match target.preset.id {
            "deepseek" => ("response_format", json!({"type": "json_object"})),
            "openai" | "gemini" | "openrouter" | "lmstudio" | "ollama" => (
                "response_format",
                json!({"type": "json_schema", "json_schema": strict()}),
            ),
            // User-supplied servers promise only basic chat. Don't require
            // extensions; they still use the same prompt, validation and retry.
            _ => return None,
        },
        Api::Anthropic => (
            "output_config",
            json!({"format": {"type": "json_schema", "schema": schema}}),
        ),
        Api::Responses => {
            let mut format = strict();
            format["type"] = json!("json_schema");
            ("text", json!({"format": format}))
        }
        Api::Builtin => return None,
    })
}

/// Only downgrade on a request rejected before generation for the format
/// field. Never replay arbitrary 4xx responses, quota failures or timeouts.
fn rejected(status: u16, body: &str, provider: &str) -> bool {
    if !matches!(status, 400 | 404 | 422) {
        return false;
    }
    // Do not mistake a copy of the request in the error envelope for the
    // provider actually complaining about the response format.
    let reason = match serde_json::from_str::<Value>(body) {
        Ok(v) => {
            let error = v.get("error").unwrap_or(&v);
            [
                error.as_str(),
                error["message"].as_str(),
                error["param"].as_str(),
                error["code"].as_str(),
                error["detail"].as_str(),
            ]
            .into_iter()
            .flatten()
            .collect::<Vec<_>>()
            .join(" ")
        }
        Err(_) => body.to_string(),
    }
    .to_ascii_lowercase();
    if status == 404 && provider == "openrouter" {
        return reason.contains("no endpoints found that support the requested parameters");
    }
    matches!(status, 400 | 422)
        && [
            "response_format",
            "json_schema",
            "json schema",
            "structured output",
            "output_config",
            "text.format",
            "json mode",
            "json output",
            "unsupported parameter: 'text'",
        ]
        .iter()
        .any(|field| reason.contains(field))
}

#[test]
fn downgrade_only_for_a_format_error() {
    assert!(!rejected(
        400,
        r#"{"error":{"message":"bad input"},"request":{"response_format":{}}}"#,
        "openai"
    ));
    assert!(rejected(
        422,
        r#"{"error":{"param":"response_format","message":"not supported"}}"#,
        "openai"
    ));
    assert!(rejected(
        400,
        r#"{"error":"JSON mode not supported"}"#,
        "deepseek"
    ));
    assert!(rejected(
        404,
        "No endpoints found that support the requested parameters.",
        "openrouter"
    ));
    assert!(!rejected(404, "model not found", "openrouter"));
}

pub(super) async fn send(
    target: &Target,
    path: &str,
    mut body: Value,
    schema: Option<Value>,
    wait: Duration,
) -> Result<String, String> {
    let ep = target.endpoint();
    let request = |payload: &Value| ep.post(path).json(payload).timeout(wait);
    if let Some((field, value)) = schema.and_then(|schema| option(target, schema)) {
        body[field] = value;
        let (status, response) = ep.send_status(request(&body)).await?;
        if (200..300).contains(&status) {
            return Ok(response);
        }
        if !rejected(status, &response, target.preset.id) {
            return Err(describe_status(status, &response, ep.name));
        }
        body.as_object_mut().unwrap().remove(field);
    }
    ep.send(request(&body)).await
}
