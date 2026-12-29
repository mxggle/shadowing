//! Tests for proofreading: what is sent, and which replies become suggestions.

use super::reply::{check, parse, Suggestion};
use super::*;

fn sentence(text: &str) -> Sentence {
    Sentence {
        start: 0.0,
        end: 1.0,
        text: text.into(),
        speaker: None,
        unsure: Vec::new(),
        times: Vec::new(),
    }
}

#[test]
fn unsure_parts_are_bracketed_in_utf16_ranges() {
    let mut s = sentence("ねえ、寝蔵アートって知ってる?");
    s.unsure = vec![[4, 5]];
    assert_eq!(marked(&s), "ねえ、寝〔蔵〕アートって知ってる?");
    let mut s = sentence("𠮷野家と来た");
    s.unsure = vec![[2, 3], [5, 6], [9, 12]];
    assert_eq!(marked(&s), "𠮷〔野〕家と〔来〕た");
}

#[test]
fn long_transcripts_go_in_chunks_with_context_around_them() {
    let line = "あ".repeat(1500);
    let sentences: Vec<Sentence> = (0..7).map(|_| sentence(&line)).collect();
    let parts = chunks(&sentences);
    assert_eq!(parts, [0..2, 2..4, 4..6, 6..7]);
    let message = user_message(&sentences, &parts[1]);
    assert!(message.starts_with("Fix only lines 2–3; the others are context.\n\n0: "));
    assert!(message.ends_with(&format!("6: {line}")));

    let short = [sentence("一行目。"), sentence("二行目。")];
    assert_eq!(chunks(&short), vec![0..2usize]);
    assert_eq!(user_message(&short, &(0..2)), "0: 一行目。\n1: 二行目。");
    assert!(chunks(&[]).is_empty());
}

#[test]
fn replies_are_read_through_fences_prose_and_string_ids() {
    let sentences = [
        sentence("ねえ、寝蔵アートって知ってる?"),
        sentence("ん?寝蔵アート?"),
    ];
    let reply = "Here you go:\n```json\n{\"fixes\": [{\"id\": \"1\", \"from\": \"寝蔵\", \"to\": \"寝相\", \"reason\": \"睡相\"}]}\n```";
    assert_eq!(
        check(&sentences, 0..2, parse(reply).unwrap()),
        [Suggestion {
            index: 1,
            from: "寝蔵".into(),
            to: "寝相".into(),
            reason: "睡相".into()
        }]
    );
    assert!(parse(r#"{"fixes": []}"#).unwrap().is_empty());
    assert!(parse("I could not find anything.").is_err());
    assert!(parse("} nope {").is_err());
}

#[test]
fn one_malformed_fix_does_not_discard_the_rest() {
    let sentences = [sentence("寝蔵アート"), sentence("来たい")];
    let reply = r#"{"fixes": [
        {"id": 0, "from": "寝蔵", "to": "寝相", "reason": null},
        null,
        {"id": 1, "from": "来たい", "to": ["着たい"]},
        {"id": "1", "from": "来たい", "to": "着たい", "reason": "衣服"}
    ]}"#;
    let found = check(&sentences, 0..2, parse(reply).unwrap());
    assert_eq!(found.len(), 2);
    assert_eq!(found[0].to, "寝相");
    assert_eq!(found[0].reason, "");
    assert_eq!(found[1].to, "着たい");
    assert_eq!(found[1].reason, "衣服");
}

#[test]
fn predicted_line_must_match_the_exact_word_edit() {
    let sentences = [
        sentence("この服を来たい。"),
        sentence("She enjoys sailing."),
        sentence("会場で公園を聴く。"),
    ];
    let reply = r#"{"fixes":[
        {"id":0,"from":"来","to":"着たい","after":"この服を着たい。"},
        {"id":1,"from":"sail","to":"singing","after":"She enjoys singing."},
        {"id":2,"from":"公園","to":"講演","after":"別の会場で講演を聴く。"},
        {"id":2,"from":"公園","to":"講演","after":false},
        {"id":2,"from":"公園","to":"講演","after":"会場で〔講演〕を聴く。"},
        {"id":0,"from":"来たい","to":"着たい","after":"この服を着たい。"}
    ]}"#;
    let found = check(&sentences, 0..3, parse(reply).unwrap());
    assert_eq!(found.len(), 2);
    assert_eq!(found[0].from, "公園");
    assert_eq!(found[1].from, "来たい");
}

#[test]
fn bare_lists_still_require_exact_matches() {
    let sentences = [sentence("お皿どうぞ。")];
    let reply = r#"```json
    [
        {"id": "0", "from": "お皿", "to": "おさら"},
        {"id": 0, "from": "公園", "to": "講演"}
    ]
    ```"#;
    let found = check(&sentences, 0..1, parse(reply).unwrap());
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].from, "お皿");
    assert!(parse("[]").unwrap().is_empty());
}

#[test]
fn unusable_replies_are_not_a_clean_proofread() {
    for reply in [
        r#"{}"#,
        r#"{"translation":"hello"}"#,
        r#"{"fixes":null}"#,
        r#"{"fixes":[{"id":null,"from":"a","to":"b"}]}"#,
        r#"{"fixes":[{"id":0,"from":"a"}]}"#,
        r#"{"fixes":[{"id":0,"from":"a","to":"b"}"#,
        r#"[{"id":0,"from":"a","to":"b"}"#,
    ] {
        assert!(parse(reply).is_err(), "{reply}");
    }
}

#[test]
fn only_small_exact_fixes_in_the_chunk_survive() {
    let sentences = [
        sentence("ねえ、寝蔵アート"),
        sentence("寝蔵と寝蔵"),
        sentence("何それ?"),
        sentence("私、これが来たいなー。"),
    ];
    let fix = |id: usize, from: &str, to: &str| {
        format!(r#"{{"id": {id}, "from": "{from}", "to": "{to}"}}"#)
    };
    let fixes = [
        fix(0, "寝〔蔵〕", "寝相"),    // brackets copied by mistake: still fine
        fix(0, "寝〔蔵〕", "寝相"),    // the same fix twice
        fix(1, "寝蔵", "寝相"),        // ambiguous: twice in the line
        fix(2, "何それ?", "何それ？"), // punctuation only
        fix(2, "それ", ""),            // deleting words
        fix(3, "これが来たいなー", "これが着たいと思っているのですが"), // a rewrite
        fix(3, "来たい", "着たい"),
        fix(3, "見たい", "着たい"), // not in the line
        fix(9, "x", "y"),           // no such line
    ];
    let reply = format!(r#"{{"fixes": [{}]}}"#, fixes.join(","));
    let got: Vec<(usize, String, String)> = check(&sentences, 0..4, parse(&reply).unwrap())
        .into_iter()
        .map(|s| (s.index, s.from, s.to))
        .collect();
    assert_eq!(
        got,
        [
            (0, "寝蔵".into(), "寝相".into()),
            (3, "来たい".into(), "着たい".into())
        ]
    );
    // Lines sent only as context are not the chunk's to fix.
    let reply = format!(r#"{{"fixes": [{}]}}"#, fix(3, "来たい", "着たい"));
    assert!(check(&sentences, 0..3, parse(&reply).unwrap()).is_empty());
}

#[test]
fn reasons_come_in_the_interface_language() {
    use crate::i18n::Lang;
    let en = super::system(Lang::En);
    assert!(en.contains(super::REASON_EN));
    assert!(!en.contains("Simplified Chinese"));
    assert!(!en.contains("应为"));
    assert_eq!(super::system(Lang::Zh), super::SYSTEM);
    let ja = super::system(Lang::Ja);
    assert!(ja.contains(
        "written in Japanese whatever the transcript's language (the learner reads Japanese)"
    ));
    let hant = super::system(Lang::ZhHant);
    assert!(hant.contains("written in Traditional Chinese") && hant.contains("應為"));
}

#[test]
fn retries_reuse_only_completed_chunks_for_the_exact_same_request() {
    let input = || Input {
        path: "a".into(),
        provider: "custom-chat",
        url: "local".into(),
        model: "m".into(),
        lang: Lang::Zh,
        sentences: vec![sentence("来たい")],
    };
    let failed = || Session {
        stop: None,
        failed: Some(Checkpoint {
            input: input(),
            done: 1,
            found: vec![Suggestion {
                index: 0,
                from: "来たい".into(),
                to: "着たい".into(),
                reason: String::new(),
            }],
        }),
    };
    let mut session = failed();
    let (done, found) = session.resume(&input());
    assert_eq!(done, 1);
    assert_eq!(found[0].to, "着たい");
    assert_eq!(session.resume(&input()), (0, vec![]));
    for changed in [
        Input {
            model: "other".into(),
            ..input()
        },
        Input {
            lang: Lang::En,
            ..input()
        },
        Input {
            sentences: vec![sentence("違う")],
            ..input()
        },
        Input {
            url: "elsewhere".into(),
            ..input()
        },
        Input {
            path: "b".into(),
            ..input()
        },
    ] {
        assert_eq!(failed().resume(&changed), (0, vec![]));
    }
}
