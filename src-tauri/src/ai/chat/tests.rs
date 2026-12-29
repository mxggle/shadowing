use super::*;

#[test]
fn reads_openai_style_replies_without_thinking() {
    let body = r#"{"choices":[{"message":{"role":"assistant","content":"<think>hmm</think>\n天气真好呢。"}}]}"#;
    assert_eq!(openai_text(body, "mock").unwrap(), "天气真好呢。");
    assert!(openai_text(r#"{"choices":[{"message":{"content":""}}]}"#, "mock").is_err());
    assert!(openai_text("not json", "mock").is_err());
}

mod matrix;

/// Respond in order on separate connections and capture each request for assertions.
async fn serve(responses: Vec<(u16, String)>) -> (String, tokio::task::JoinHandle<Vec<String>>) {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let url = format!("http://{}", listener.local_addr().unwrap());
    let handle = tokio::spawn(async move {
        let mut requests = Vec::new();
        for (status, reply) in responses {
            let (mut sock, _) = tokio::time::timeout(Duration::from_secs(5), listener.accept())
                .await
                .unwrap()
                .unwrap();
            let mut req = Vec::new();
            let mut buf = vec![0; 8192];
            loop {
                let n = sock.read(&mut buf).await.unwrap();
                assert!(n > 0);
                req.extend_from_slice(&buf[..n]);
                let Some(start) = req.windows(4).position(|w| w == b"\r\n\r\n") else {
                    continue;
                };
                let headers = String::from_utf8_lossy(&req[..start]).to_ascii_lowercase();
                let length = headers
                    .lines()
                    .find_map(|s| s.strip_prefix("content-length: "))
                    .unwrap()
                    .parse::<usize>()
                    .unwrap();
                if req.len() >= start + 4 + length {
                    break;
                }
            }
            let res = format!("HTTP/1.1 {status} Mock\r\nconnection: close\r\ncontent-type: application/json\r\ncontent-length: {}\r\n\r\n{reply}", reply.len());
            sock.write_all(res.as_bytes()).await.unwrap();
            requests.push(String::from_utf8(req).unwrap());
        }
        requests
    });
    (url, handle)
}

async fn serve_once(reply: &str) -> (String, tokio::task::JoinHandle<String>) {
    let (url, requests) = serve(vec![(200, reply.into())]).await;
    (
        url,
        tokio::spawn(async move { requests.await.unwrap().remove(0) }),
    )
}

fn target(id: &str, url: &str) -> Target {
    Target {
        preset: super::super::providers::find(id).unwrap(),
        base_url: url.into(),
        key: Some("k".into()),
    }
}

const PROMPT: Prompt = Prompt {
    system: "sys",
    user: "今日は",
    max_tokens: 64,
};

#[tokio::test]
async fn openai_gets_max_completion_tokens_others_max_tokens() {
    for (id, field) in [
        ("openai", "\"max_completion_tokens\":64"),
        ("deepseek", "\"max_tokens\":64"),
    ] {
        let (url, req) = serve_once(r#"{"choices":[{"message":{"content":"好"}}]}"#).await;
        assert_eq!(
            complete(&target(id, &url), "m", &PROMPT).await.unwrap(),
            "好"
        );
        let req = req.await.unwrap();
        assert!(req.starts_with("POST /chat/completions "), "{id}");
        assert!(
            req.contains(field) && req.contains("\"role\":\"system\""),
            "{id}: {req}"
        );
    }
}

#[tokio::test]
async fn anthropic_sends_system_separately() {
    let (url, req) = serve_once(r#"{"content":[{"type":"text","text":"好"}]}"#).await;
    assert_eq!(
        complete(&target("anthropic", &url), "claude", &PROMPT)
            .await
            .unwrap(),
        "好"
    );
    let req = req.await.unwrap();
    assert!(
        req.starts_with("POST /messages ") && req.contains("\"system\":\"sys\""),
        "{req}"
    );
    assert!(
        req.contains("\"max_tokens\":64") && req.contains("x-api-key: k"),
        "{req}"
    );
}

#[test]
fn reads_anthropic_text_blocks() {
    let body = r#"{"content":[{"type":"thinking","thinking":"x"},{"type":"text","text":"今天天气"},{"type":"text","text":"很好。"}]}"#;
    assert_eq!(anthropic_text(body, "mock").unwrap(), "今天天气很好。");
}

#[test]
fn multipart_replies_preserve_only_answer_text() {
    let body = r#"{"choices":[{"message":{"content":[
        {"type":"reasoning","text":"draft"},
        {"type":"text","text":"<think>draft</think>\n<think>draft again</think>最"},
        {"type":"output_text","text":"后"}
    ]}}]}"#;
    assert_eq!(openai_text(body, "mock").unwrap(), "最后");
    assert_eq!(answer("draft</think>yes", "mock").unwrap(), "yes");
    let literal = r#"{"translation":"<think>example</think>"}"#;
    assert_eq!(answer(literal, "mock").unwrap(), literal);
    assert_eq!(
        answer("<think>draft {}", "mock").unwrap_err(),
        truncated("mock")
    );
    assert!(answer("<think>draft</think>", "mock").is_err());
    let missing =
        r#"{"choices":[{"message":{"content":[{"type":"text","text":"ok"},{"type":"text"}]}}]}"#;
    assert!(openai_text(missing, "mock").is_err());
}

#[test]
fn partial_or_refused_answers_never_become_valid_suggestions() {
    let text = r#"{"fixes":[]}"#;
    for (reason, expected) in [
        ("length", truncated("mock")),
        ("content_filter", refused("mock")),
        ("error", unreadable("mock")),
    ] {
        let body =
            json!({"choices":[{"message":{"content":text},"finish_reason":reason}]}).to_string();
        assert_eq!(openai_text(&body, "mock").unwrap_err(), expected);
    }
    for (reason, expected) in [
        ("max_tokens", truncated("mock")),
        ("refusal", refused("mock")),
    ] {
        let body =
            json!({"content":[{"type":"text","text":text}],"stop_reason":reason}).to_string();
        assert_eq!(anthropic_text(&body, "mock").unwrap_err(), expected);
    }
    let body = json!({"choices":[{"message":{"content":text,"refusal":"no"}}]}).to_string();
    assert_eq!(openai_text(&body, "mock").unwrap_err(), refused("mock"));
}

#[tokio::test]
async fn every_chat_preset_reads_its_own_response_format() {
    use crate::ai::providers::{Feature, PRESETS};
    for preset in PRESETS.iter().filter(|p| p.supports(Feature::Chat)) {
        let (path, reply) = match preset.api {
            Api::OpenAi => (
                "/chat/completions",
                r#"{"choices":[{"finish_reason":"stop","message":{"content":[{"type":"text","text":"ok"}]}}]}"#,
            ),
            Api::Anthropic => (
                "/messages",
                r#"{"stop_reason":"end_turn","content":[{"type":"text","text":"ok"}]}"#,
            ),
            Api::Responses => (
                "/responses",
                r#"data: {"type":"response.completed","response":{"output":[{"type":"message","content":[{"type":"output_text","text":"ok"}]}]}}"#,
            ),
            Api::Builtin => panic!("Unexpected built-in chat provider"),
        };
        let (url, req) = serve_once(reply).await;
        assert_eq!(
            complete(&target(preset.id, &url), "m", &PROMPT)
                .await
                .unwrap(),
            "ok",
            "{}",
            preset.id
        );
        assert!(
            {
                let raw = req.await.unwrap();
                assert!(
                    !raw.contains("response_format")
                        && !raw.contains("output_config")
                        && !raw.contains("json_schema")
                );
                raw.starts_with(&format!("POST {path} "))
            },
            "{}",
            preset.id
        );
    }
}
