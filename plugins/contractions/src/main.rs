//! Protocol 1 annotator. Only contributes a line below the sentence so the
//! original text, including any furigana from another plugin, stays intact.

mod forms;

use serde_json::{json, Value};
use std::io::{BufRead, Write};

fn annotate(params: &Value) -> Result<Value, String> {
    let language = params["settings"]["language"].as_str();
    let texts = params["texts"].as_array().ok_or("Expected texts")?;
    let results: Vec<_> = texts
        .iter()
        .map(|text| {
            let below = forms::expand(text.as_str().unwrap_or_default(), language);
            if below.is_empty() {
                Value::Null
            } else {
                json!({ "below": below })
            }
        })
        .collect();
    Ok(json!({ "results": results }))
}

fn main() {
    let mut out = std::io::stdout().lock();
    for line in std::io::stdin().lock().lines().map_while(Result::ok) {
        let Ok(msg) = serde_json::from_str::<Value>(&line) else {
            continue;
        };
        let Some(id) = msg.get("id") else { continue };
        let result = match msg["method"].as_str().unwrap_or_default() {
            "initialize" => {
                Ok(json!({ "name": "口语缩略形式", "version": env!("CARGO_PKG_VERSION") }))
            }
            "annotate/run" => annotate(&msg["params"]),
            other => Err(format!("Unknown method {other}")),
        };
        let reply = match result {
            Ok(result) => json!({ "jsonrpc": "2.0", "id": id, "result": result }),
            Err(message) => {
                json!({ "jsonrpc": "2.0", "id": id, "error": { "code": -32000, "message": message } })
            }
        };
        if writeln!(out, "{reply}").and_then(|_| out.flush()).is_err() {
            break;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preserves_alignment_and_leaves_ruby_to_other_plugins() {
        let request = json!({"texts":["やっちゃった", "", "Gonna go!", "Hello"]});
        assert_eq!(
            annotate(&request).unwrap(),
            json!({"results":[
                {"below":"やっちゃった → やってしまった"}, null, {"below":"Gonna → going to"}, null
            ]})
        );
        assert!(annotate(&json!({})).is_err());
    }
}
