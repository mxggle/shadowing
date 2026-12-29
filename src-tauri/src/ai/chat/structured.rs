//! Shared contract for proofreading, translation and sentence explanations.
//! Use the model's native format where possible. Always validate the actual reply.
use super::{complete_with_schema, Prompt, Target};
use serde_json::{json, Value};

/// Closed objects with all fields required are portable across strict schema APIs.
pub(crate) fn object(properties: Value) -> Value {
    let required: Vec<_> = properties
        .as_object()
        .expect("schema properties")
        .keys()
        .collect();
    json!({
        "type": "object", "properties": properties,
        "required": required, "additionalProperties": false
    })
}

/// Only a malformed answer is eligible for a second generation. Never replay
/// transport failures, refusals, explicit truncation or a partial but usable answer.
/// Keep the original service, model and input. Don't echo untrusted output back.
pub(crate) async fn ask<T>(
    target: &Target,
    model: &str,
    prompt: &Prompt<'_>,
    schema: Value,
    parse: impl Fn(&str) -> Result<T, String>,
) -> Result<(String, T), String> {
    let text = complete_with_schema(target, model, prompt, Some(schema)).await?;
    if let Ok(answer) = parse(&text) {
        return Ok((text, answer));
    }
    let system = format!(
        "{}\n\nYour previous answer could not be read. Return one complete JSON object in the exact format above. Use double quotes, escape quotes inside strings and omit Markdown, commentary and trailing commas. Keep the values concise.",
        prompt.system
    );
    let retry = Prompt {
        system: &system,
        ..*prompt
    };
    let text = super::complete(target, model, &retry).await?;
    let answer = parse(&text)?;
    Ok((text, answer))
}

pub(crate) fn unreadable() -> String {
    crate::i18n::pick(
        "AI 的回复不是要求的格式，可以再试一次或换一个模型",
        "The AI's reply wasn't in the expected format. Try again or choose another model.",
    )
    .into()
}

/// Tolerate presentation differences, never invent missing text or closing delimiters.
pub(crate) fn decode(reply: &str) -> Option<Value> {
    let input = reply.trim().trim_start_matches('\u{feff}').trim();
    // A few gateways JSON-encode the entire answer inside the content string.
    let decoded = if input.starts_with('"') {
        serde_json::from_str::<String>(input).ok()
    } else {
        None
    };
    let input = decoded.as_deref().unwrap_or(input);
    let value = parse_container(input).or_else(|| {
        // A single fenced answer can follow an introduction with brackets of its own.
        let (_, tail) = input.split_once("```")?;
        let (body, rest) = tail.split_once("```")?;
        if rest.contains("```") {
            return None;
        }
        parse_container(body)
    })?;
    // Unwrap only unambiguous envelopes, never an error with attached payload.
    if let Some(o) = value.as_object().filter(|o| o.len() == 1) {
        for key in ["data", "result", "response"] {
            if let Some(v) = o.get(key).filter(|v| v.is_object() || v.is_array()) {
                return Some(v.clone());
            }
        }
    }
    Some(value)
}

fn parse_container(input: &str) -> Option<Value> {
    let start = input.find(['{', '['])?;
    let end = input.rfind(['}', ']'])?;
    let s = input.get(start..=end)?;
    let value = serde_json::from_str::<Value>(s)
        .or_else(|_| {
            // Remove trailing commas outside strings. Only after a real value:
            // "[,]" must never turn into a successful empty list.
            let mut repaired = String::with_capacity(s.len());
            let (mut quoted, mut escape) = (false, false);
            for (i, c) in s.char_indices() {
                if quoted {
                    if escape {
                        escape = false;
                    } else if c == '\\' {
                        escape = true;
                    } else if c == '"' {
                        quoted = false;
                    }
                } else if c == '"' {
                    quoted = true;
                } else if c == ','
                    && s[i + 1..].trim_start().starts_with([']', '}'])
                    && !repaired.trim_end().ends_with(['[', '{', ','])
                {
                    continue;
                }
                repaired.push(c);
            }
            serde_json::from_str(&repaired)
        })
        .ok()?;
    (value.get("error").is_none_or(Value::is_null)).then_some(value)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decorations_never_change_text_inside_strings() {
        let s = r#"{"text":"a,] b,} \"c\" [ok]", "parts":[1,],}"#;
        let expected = json!({"text":"a,] b,} \"c\" [ok]", "parts":[1]});
        for decorated in [
            format!("\u{feff}{s}"),
            format!("Here [JSON]:\n```json\n{s}\n```"),
            serde_json::to_string(&s).unwrap(),
            format!(r#"{{"result":{s}}}"#),
        ] {
            assert_eq!(decode(&decorated), Some(expected.clone()));
        }
    }

    #[test]
    fn no_partial_ambiguous_or_failed_answer() {
        for s in [
            r#"{"fixes":[{"id":1}"#,
            r#"{"fixes":[,]}"#,
            r#"{"fixes":[]}{ "fixes":[] }"#,
            r#"{"error":"failed","fixes":[]}"#,
            "no reply",
            "][",
            "[] []",
        ] {
            assert!(decode(s).is_none(), "{s}");
        }
    }
}
