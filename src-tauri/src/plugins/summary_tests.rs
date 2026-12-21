use super::*;
use serde_json::json;

fn sentence(text: &str) -> Sentence {
    Sentence {
        start: 0.0,
        end: 1.0,
        text: text.into(),
        speaker: None,
        unsure: Vec::new(),
        times: Default::default(),
    }
}

fn node(text: &str, children: Vec<Node>) -> Node {
    Node {
        text: text.into(),
        at: None,
        children,
    }
}

#[test]
fn reads_answers_with_odd_numbers_and_fields_it_doesnt_know() {
    let said: Said = serde_json::from_value(json!({
        "title": "Ep 1",
        "summary": "About coffee.",
        "points": [{ "text": "a", "at": -1 }, { "text": "b", "at": "3" }, { "text": "c", "at": 2, "emoji": "☕" }],
        "outline": [{ "text": "x", "at": 1.5, "children": [{ "text": "y", "at": 4 }] }],
        "keywords": ["coffee"]
    }))
    .unwrap();
    assert_eq!(said.points[0].at, None);
    assert_eq!(said.points[1].at, None);
    assert_eq!(said.points[2].at, Some(2));
    assert_eq!(said.outline[0].at, None);
    assert_eq!(said.outline[0].children[0].at, Some(4));
}

#[test]
fn drops_sentence_numbers_past_the_end_and_cuts_long_text() {
    let said = Said {
        title: "  Ep\n 1 ".into(),
        summary: " About coffee. ".into(),
        points: vec![
            Point {
                text: "x".repeat(400),
                at: Some(9),
            },
            Point {
                text: "  ".into(),
                at: Some(0),
            },
            Point {
                text: "ok".into(),
                at: Some(2),
            },
        ],
        outline: vec![],
    };
    let got = checked(said, 3).unwrap();
    assert_eq!(got.title, "Ep 1");
    assert_eq!(got.summary, "About coffee.");
    assert_eq!(got.points.len(), 2, "the empty point is dropped");
    assert_eq!(got.points[0].at, None);
    assert_eq!(got.points[0].text.chars().count(), MAX_POINT);
    assert!(got.points[0].text.ends_with('…'));
    assert_eq!(got.points[1].at, Some(2));
}

#[test]
fn keeps_the_mind_map_to_a_size_that_reads() {
    // Six levels deep: the last two go.
    let deep = node(
        "1",
        vec![node(
            "2",
            vec![node(
                "3",
                vec![node("4", vec![node("5", vec![node("6", vec![])])])],
            )],
        )],
    );
    let got = checked(
        Said {
            outline: vec![deep],
            ..Said::default()
        },
        1,
    )
    .unwrap();
    let mut depth = 0;
    let mut level = &got.outline;
    while let Some(n) = level.first() {
        depth += 1;
        level = &n.children;
    }
    assert_eq!(depth, MAX_DEPTH);

    // Too many branches under one node, and too many nodes in all.
    let wide = (0..50)
        .map(|i| {
            node(
                &i.to_string(),
                (0..50).map(|j| node(&j.to_string(), vec![])).collect(),
            )
        })
        .collect();
    let got = checked(
        Said {
            outline: wide,
            ..Said::default()
        },
        1,
    )
    .unwrap();
    assert_eq!(got.outline.len(), MAX_CHILDREN);
    let count: usize = got.outline.iter().map(|n| 1 + n.children.len()).sum();
    assert!(count <= MAX_NODES);
    assert!(got.outline.iter().all(|n| n.children.len() <= MAX_CHILDREN));
}

#[test]
fn nothing_said_is_no_summary() {
    let said = Said {
        title: "Only a title".into(),
        points: vec![Point {
            text: " ".into(),
            at: None,
        }],
        outline: vec![node("", vec![])],
        ..Said::default()
    };
    assert_eq!(checked(said, 1), None);
}

#[test]
fn a_kept_summary_is_marked_stale_once_the_words_change() {
    let dir = tempfile::tempdir().unwrap();
    let sentences = vec![sentence("one"), sentence("two"), sentence("three")];
    let summary = Summary {
        title: "t".into(),
        summary: "s".into(),
        points: vec![Point {
            text: "p".into(),
            at: Some(2),
        }],
        lang: "en".into(),
        ..Summary::default()
    };
    save(dir.path(), "/a.mp3", &sentences, &summary).unwrap();
    assert_eq!(
        load(dir.path(), "/a.mp3", &sentences),
        Some(summary.clone())
    );
    assert_eq!(
        load(dir.path(), "/b.mp3", &sentences),
        None,
        "another track"
    );

    let fewer = &sentences[..2];
    let stale = load(dir.path(), "/a.mp3", fewer).unwrap();
    assert!(stale.stale);
    assert_eq!(stale.points[0].at, None, "sentence 2 is gone");

    let mut edited = sentences.clone();
    edited[0].text = "uno".into();
    assert!(load(dir.path(), "/a.mp3", &edited).unwrap().stale);
    assert_ne!(fingerprint(&sentences), fingerprint(&edited));

    remove(dir.path(), "/a.mp3").unwrap();
    assert_eq!(load(dir.path(), "/a.mp3", &sentences), None);
    remove(dir.path(), "/a.mp3").unwrap();
}
