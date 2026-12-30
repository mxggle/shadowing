//! Run all three structured requests through every shipped chat preset over loopback.
use super::*;
use crate::ai::providers::{Feature, PRESETS};
use crate::{i18n::Lang, proofread, transcript::Sentence, translate};

fn response(api: Api, text: &str) -> String {
    match api {
        Api::OpenAi => json!({"choices":[{"message":{"content":text}}]}).to_string(),
        Api::Anthropic => json!({"content":[{"type":"text","text":text}]}).to_string(),
        Api::Responses => format!(
            "data: {}",
            json!({
                "type":"response.completed","response":{"output":[
                    {"type":"message","content":[{"type":"output_text","text":text}]}
                ]}
            })
        ),
        Api::Builtin => unreachable!(),
    }
}

fn body(raw: &str) -> Value {
    serde_json::from_str(raw.split_once("\r\n\r\n").unwrap().1).unwrap()
}

fn verify_format(id: &str, body: &Value, field: &str) {
    let schema = match id {
        "custom-chat" => {
            assert!(body.get("response_format").is_none());
            return;
        }
        "deepseek" => {
            assert_eq!(body["response_format"], json!({"type":"json_object"}));
            return;
        }
        "anthropic" => &body["output_config"]["format"]["schema"],
        "chatgpt" => {
            assert_eq!(body["stream"], true);
            assert_eq!(body["store"], false);
            assert_eq!(body["text"]["format"]["strict"], true);
            &body["text"]["format"]["schema"]
        }
        _ => {
            assert_eq!(body["response_format"]["type"], "json_schema", "{id}");
            assert_eq!(body["response_format"]["json_schema"]["strict"], true);
            &body["response_format"]["json_schema"]["schema"]
        }
    };
    assert_eq!(schema["additionalProperties"], false, "{id}");
    assert!(
        schema["required"]
            .as_array()
            .unwrap()
            .contains(&json!(field)),
        "{id}: {schema}"
    );
    if field == "fixes" {
        let item = &schema["properties"]["fixes"]["items"];
        let fields = item["required"].as_array().unwrap();
        for key in ["id", "from", "to", "after", "reason"] {
            assert!(fields.contains(&json!(key)), "{id}: missing {key}");
        }
        assert_eq!(item["additionalProperties"], false);
    }
}

#[tokio::test]
async fn all_presets_proofread_explain_and_translate() {
    let lines = [Sentence {
        start: 0.,
        end: 1.,
        text: "来たい".into(),
        speaker: None,
        unsure: vec![],
        times: vec![],
    }];
    for preset in PRESETS.iter().filter(|p| p.supports(Feature::Chat)) {
        let replies = [
            r#"{"fixes":[{"id":"0","from":"来たい","to":"着たい","after":"着たい","reason":null}]}"#,
            r#"{"translation":"想穿","parts":[{"text":"来たい","note":"检查原文"}]}"#,
            r#"{"1":"想穿"}"#,
        ]
        .into_iter()
        .map(|s| (200, response(preset.api, s)))
        .collect();
        let (url, requests) = serve(replies).await;
        let service = target(preset.id, &url);
        let (_, found) = proofread::ask(&service, "m", &lines, 0..1, Lang::Zh)
            .await
            .unwrap();
        assert_eq!(found[0].to, "着たい");
        let sample = crate::ai::check::trial(&service, "m", "来たい")
            .await
            .unwrap();
        assert_eq!(sample, "想穿\n来たい · 检查原文");
        let got = translate::ask(&service, "m", "zh-Hans", &lines, &[0])
            .await
            .unwrap();
        assert_eq!(got, [Some("想穿".into())]);
        for (raw, key) in requests
            .await
            .unwrap()
            .iter()
            .zip(["fixes", "translation", "1"])
        {
            verify_format(preset.id, &body(raw), key);
        }
    }
}

#[tokio::test]
async fn explicit_format_rejection_downgrades_without_changing_the_prompt() {
    for (id, field) in [
        ("openai", "response_format"),
        ("anthropic", "output_config"),
        ("chatgpt", "text.format"),
        ("gemini", "json_schema"),
    ] {
        let api = crate::ai::providers::find(id).unwrap().api;
        let (url, requests) = serve(vec![
            (400, format!("unsupported parameter: {field}")),
            (200, response(api, r#"{"fixes":[]}"#)),
        ])
        .await;
        proofread::ask(&target(id, &url), "m", &[], 0..0, Lang::En)
            .await
            .unwrap();
        let req = requests.await.unwrap();
        let mut first = body(&req[0]);
        verify_format(id, &first, "fixes");
        let key = match api {
            Api::Responses => "text",
            Api::Anthropic => "output_config",
            _ => "response_format",
        };
        first.as_object_mut().unwrap().remove(key);
        assert_eq!(first, body(&req[1]));
    }
}

#[tokio::test]
async fn malformed_generation_has_one_recovery_and_never_echoes_the_reply() {
    for valid in [true, false] {
        let broken = response(Api::OpenAi, "{\"bad\": \"private-draft\"}");
        let last = if valid {
            response(Api::OpenAi, r#"{"fixes":[]}"#)
        } else {
            broken.clone()
        };
        let (url, requests) = serve(vec![(200, broken), (200, last)]).await;
        let result = proofread::ask(&target("custom-chat", &url), "m", &[], 0..0, Lang::Zh).await;
        assert_eq!(result.is_ok(), valid);
        let req = requests.await.unwrap();
        assert!(req[1].contains("previous answer") && !req[1].contains("private-draft"));
        if !valid {
            assert_eq!(result.unwrap_err(), structured::unreadable());
        }
    }
}

#[tokio::test]
async fn rate_limits_credential_errors_and_truncation_are_not_replayed() {
    for status in [400, 401, 403, 429, 500] {
        let error = if status == 400 {
            "invalid model"
        } else {
            "response_format"
        };
        let (url, req) = serve(vec![(status, error.into())]).await;
        let service = target("openai", &url);
        let result = proofread::ask(&service, "m", &[], 0..0, Lang::En)
            .await
            .unwrap_err();
        assert_eq!(
            result,
            crate::ai::http::describe_status(status, error, "OpenAI")
        );
        req.await.unwrap();
    }
    let (url, req) =
        serve_once(r#"{"choices":[{"finish_reason":"length","message":{"content":"{}"}}]}"#).await;
    assert_eq!(
        proofread::ask(&target("openai", &url), "m", &[], 0..0, Lang::En)
            .await
            .unwrap_err(),
        truncated("OpenAI")
    );
    req.await.unwrap();
}

#[tokio::test]
async fn translation_retries_just_invalid_lines_once_and_keeps_original_positions() {
    let lines = [
        "前の文。",
        "うん。",
        "忘れちゃった。",
        "元気？",
        "そうなの？",
        "中文",
    ]
    .map(|text| Sentence {
        start: 0.,
        end: 1.,
        text: text.into(),
        speaker: None,
        unsure: vec![],
        times: vec![],
    });
    for (status, retry, expected) in [
        (
            200,
            r#"{"2":"是吗？","1":"忘了。"}"#,
            [Some("忘了。"), Some("是吗？")],
        ),
        (
            200,
            r#"{"1":"忘れちゃった。","2":"是吗？"}"#,
            [None, Some("是吗？")],
        ),
        (200, "malformed", [None, None]),
        (429, "quota", [None, None]),
    ] {
        let first = r#"{"1":"嗯。","2":"忘れちゃった。","3":"还好吗？","4":"","5":""}"#;
        let (url, requests) = serve(vec![
            (200, response(Api::OpenAi, first)),
            (status, response(Api::OpenAi, retry)),
        ])
        .await;
        let got = translate::ask(
            &target("openai", &url),
            "m",
            "zh-Hans",
            &lines,
            &[1, 2, 3, 4, 5],
        )
        .await
        .unwrap();
        assert_eq!(
            got.iter().map(|s| s.as_deref()).collect::<Vec<_>>(),
            [
                Some("嗯。"),
                expected[0],
                Some("还好吗？"),
                expected[1],
                Some("")
            ]
        );
        let req = requests.await.unwrap();
        let second = body(&req[1]);
        let user = second["messages"][1]["content"].as_str().unwrap();
        assert!(user.ends_with("Lines to translate:\n1. 忘れちゃった。\n2. そうなの？\n"));
        assert!(second["messages"][0]["content"]
            .as_str()
            .unwrap()
            .contains("Simplified Chinese"));
        assert_eq!(
            second["response_format"]["json_schema"]["schema"]["required"],
            json!(["1", "2"])
        );
    }
}
