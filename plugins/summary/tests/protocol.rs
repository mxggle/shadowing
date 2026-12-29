//! Exercise the binary with a scripted host. No model, keys or network.
use serde_json::{json, Value};
use std::io::{BufRead, BufReader, Write};
use std::process::{Command, Stdio};

fn run(params: Value, answers: &[Value]) -> (Value, Vec<Value>) {
    let mut plugin = Command::new(env!("CARGO_BIN_EXE_shadowing-summary"))
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    let mut input = plugin.stdin.take().unwrap();
    writeln!(
        input,
        "{}",
        json!({"jsonrpc":"2.0","id":2,"method":"summarize/run","params":params})
    )
    .unwrap();
    let mut asked = vec![];
    let mut result = None;
    for line in BufReader::new(plugin.stdout.take().unwrap()).lines() {
        let msg: Value = serde_json::from_str(&line.unwrap()).unwrap();
        if msg["method"] == "progress" {
            continue;
        }
        if msg["method"] == "ai/chat" {
            let reply = &answers[asked.len()];
            asked.push(msg["params"].clone());
            writeln!(
                input,
                "{}",
                json!({"jsonrpc":"2.0","id":msg["id"],"result":{"text":reply.to_string()}})
            )
            .unwrap();
        } else {
            assert_eq!(msg["id"], 2);
            result = Some(msg);
            break;
        }
    }
    drop(input);
    assert!(plugin.wait().unwrap().success());
    assert_eq!(asked.len(), answers.len());
    (result.unwrap(), asked)
}

fn example(index: usize, quote: &str) -> Value {
    json!({"at":index,"quote":quote,"situation":"When asking a friend","variation":"How about Tuesday?"})
}

#[test]
fn keeps_the_normal_summary_as_default() {
    let params = json!({"sentences":[{"text":"Coffee?"}]});
    let (msg, asked) = run(params, &[json!({"summary":"An invitation."})]);
    assert_eq!(msg["result"]["summary"], "An invitation.");
    assert!(asked[0]["system"].as_str().unwrap().contains("mind map"));
}

#[test]
fn rejects_wrong_sources_and_malformed_or_repeated_items() {
    let params = json!({
        "language":"ja", "settings":{"mode":"expressions","language":"original"},
        "sentences":[{"text":"Really?"},{"text":"Well, how  about\nFriday?", "speaker":1},{"text":"how about Friday?"}]
    });
    let items = json!({"expressions":[
        null, {"at":-1}, example(0,"how about Friday?"),example(1,"invented"),
        example(9,"Really?"),example(0,"?"),example(1,"how about Friday?"),
        example(1,"Well"),example(2,"how about Friday?"),
        {"at":0,"quote":"Really?","situation":"surprise","variation":"Really?"}
    ]});
    let (msg, asked) = run(params, &[items]);
    let system = asked[0]["system"].as_str().unwrap();
    assert!(system.contains("same language as the transcript"));
    assert!(system.contains("sponsor"));
    assert!(asked[0]["user"]
        .as_str()
        .unwrap()
        .contains("[1] S2: Well, how about Friday?"));
    let points = msg["result"]["points"].as_array().unwrap();
    assert_eq!(points.len(), 1);
    assert_eq!(points[0]["at"], 1);
    assert!(points[0]["text"]
        .as_str()
        .unwrap()
        .contains("How about Tuesday?"));
    let branch = &msg["result"]["outline"][0];
    assert_eq!(branch["text"], "how about Friday?");
    assert_eq!(branch["at"], 1);
    assert_eq!(branch["children"][0]["at"], 1);
    assert_eq!(branch["children"][1]["at"], 1);
}

#[test]
fn ranks_across_parts_preserving_global_playback_indices() {
    let mut sentences: Vec<_> = (0..7)
        .map(|i| json!({"text":format!("Line {i}.")}))
        .collect();
    sentences[3] = json!({"text":"x".repeat(12000)});
    let params = json!({"settings":{"mode":"expressions"},"sentences":sentences});
    let (msg, asked) = run(
        params,
        &[
            json!({"expressions":[example(0,"Line 0."),example(1,"Line 1."),example(2,"Line 2."),example(4,"Line 4.")]}),
            json!({"expressions":[]}),
            json!({"expressions":[example(4,"Line 4."),example(5,"Line 5."),example(6,"Line 6.")]}),
            json!({"picks":["[6]","5",0,99,6,"bad",4,3]}),
        ],
    );
    assert!(asked[2]["user"].as_str().unwrap().contains("[4] Line 4."));
    let indices: Vec<_> = msg["result"]["points"]
        .as_array()
        .unwrap()
        .iter()
        .map(|p| p["at"].as_u64().unwrap())
        .collect();
    assert_eq!(indices, [0, 2, 4, 5, 6]);
}

#[test]
fn retries_unreadable_answers_and_never_manufactures_quotes() {
    let params = json!({"settings":{"mode":"expressions"},"sentences":[{"text":"Hello!"}]});
    let (msg, _) = run(
        params,
        &[
            json!({"summary":"wrong format"}),
            json!({"expressions":[example(0,"Hi!")]}),
        ],
    );
    assert!(msg["error"]["message"]
        .as_str()
        .unwrap()
        .contains("No suitable"));
    assert!(msg.get("result").is_none());
}

#[test]
fn accepts_bracketed_indices_and_quotes_inside_japanese_sentences() {
    let params = json!({"settings":{"mode":"expressions"},"sentences":[
        {"text":"The party starts now."},{"text":"もう帰っちゃったの？"}
    ]});
    let mut japanese = example(1, "帰っちゃった");
    japanese["at"] = json!("[1]");
    let mut bad = example(0, "party");
    bad["at"] = json!("-0");
    let (msg, _) = run(
        params,
        &[json!({"expressions":[example(0,"art"),bad,japanese]})],
    );
    let points = msg["result"]["points"].as_array().unwrap();
    assert_eq!(points.len(), 1);
    assert_eq!(points[0]["at"], 1);
}

#[test]
fn empty_objects_use_the_existing_retry_and_preserve_readable_parts() {
    let params = json!({"sentences":[{"text":"Coffee?"}]});
    let (msg, _) = run(params, &[json!({}), json!({"summary":"Coffee break."})]);
    assert_eq!(msg["result"]["summary"], "Coffee break.");

    let params = json!({"sentences":[{"text":"x".repeat(12000)},{"text":"Bye!"}]});
    let (msg, _) = run(
        params,
        &[
            json!({"title":"Insufficient"}),
            json!({"summary":"One."}),
            json!({"summary":"Two."}),
            json!({"error":"Error"}),
            json!({}),
        ],
    );
    assert_eq!(msg["result"]["summary"], "One.\n\nTwo.");
}

#[test]
fn malformed_expressions_are_not_the_same_as_an_empty_list() {
    let params = json!({"settings":{"mode":"expressions"},"sentences":[{"text":"Hello!"}]});
    for bad in [
        json!({"expressions":null}),
        json!({"expressions":[null,{"at":"-1"}]}),
    ] {
        let (msg, _) = run(
            params.clone(),
            &[bad, json!({"expressions":[example(0, "Hello!")]})],
        );
        assert_eq!(msg["result"]["points"][0]["at"], 0);
    }
    let (msg, _) = run(params, &[json!({"expressions":[]})]);
    assert!(msg["error"]["message"]
        .as_str()
        .unwrap()
        .contains("No suitable"));
}

#[test]
fn retries_leave_room_for_every_remaining_part_and_the_final_request() {
    let sentences = vec![json!({"text":"x".repeat(12000)}); 24];
    let mut responses = Vec::new();
    for i in 0..sentences.len() {
        if i < shadowing_summary::BUDGET - sentences.len() - 1 {
            responses.push(json!({}));
        }
        responses.push(json!({"summary":format!("Part {i}.")}));
    }
    responses.push(json!({"summary":"All covered."}));
    let (msg, asked) = run(json!({"sentences":sentences}), &responses);
    assert_eq!(asked.len(), shadowing_summary::BUDGET);
    assert!(asked.last().unwrap()["user"]
        .as_str()
        .unwrap()
        .contains("Part 23."));
    assert_eq!(msg["result"]["summary"], "All covered.");
}
