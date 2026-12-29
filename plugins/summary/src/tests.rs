use super::reply::{parse, Chapter, Full, Node, Part, Point, Whole};
use super::*;

fn s(text: &str, speaker: Option<u8>) -> Sentence {
    Sentence {
        text: text.into(),
        speaker,
    }
}

fn node(text: &str, at: Option<usize>) -> Node {
    Node {
        text: text.into(),
        at,
        children: vec![],
    }
}

fn point(text: &str, at: Option<usize>) -> Point {
    Point {
        text: text.into(),
        at,
    }
}

#[test]
fn numbers_the_lines_and_names_voices_only_when_there_are_two() {
    assert_eq!(
        lines(&[s("Hi  there\n", None), s("Bye", None)]),
        ["[0] Hi there", "[1] Bye"]
    );
    assert_eq!(
        lines(&[s("a", Some(0)), s("b", Some(1))]),
        ["[0] S1: a", "[1] S2: b"]
    );
    assert_eq!(
        lines(&[s("a", Some(0)), s("b", Some(0))]),
        ["[0] a", "[1] b"]
    );
}

#[test]
fn cuts_long_transcripts_into_parts_at_line_ends() {
    let lines: Vec<String> = (0..10)
        .map(|i| format!("[{i}] {}", "x".repeat(16)))
        .collect();
    let got = parts(&lines, 50);
    assert_eq!(got.len(), 5);
    assert!(got.iter().all(|p| p.chars().count() <= 50));
    assert_eq!(
        got.concat(),
        lines.iter().map(|l| format!("{l}\n")).collect::<String>()
    );
    // A line longer than a part is a part of its own.
    assert_eq!(parts(&["y".repeat(80)], 50).len(), 1);
    assert!(parts(&[], 50).is_empty());
}

#[test]
fn reads_answers_wrapped_in_fences_with_odd_numbers() {
    let answer = "Sure! Here it is:\n```json\n{\"title\": \"Coffee\", \"summary\": \"About coffee.\", \"points\": [{\"text\": \"Beans\", \"at\": \"12\"}, {\"text\": 3}, \"broken\"], \"outline\": [{\"text\": \"Roasting\", \"at\": 4.0, \"children\": [{\"text\": \"Dark\", \"at\": -2}]}]}\n```";
    let full: Full = parse(answer).unwrap();
    assert_eq!(full.title, "Coffee");
    assert_eq!(full.points[0], point("Beans", Some(12)));
    assert_eq!(full.points[1], point("", None), "a number isn't text");
    assert_eq!(full.points.len(), 2, "the string is dropped");
    assert_eq!(full.outline[0].at, Some(4));
    assert_eq!(full.outline[0].children[0].at, None);
    assert!(parse::<Full>("no json here").is_err());
}

#[test]
fn chapters_take_topics_by_number_and_keep_the_rest_in_place() {
    let whole: Whole = parse(r#"{"chapters": [{"text": "Start", "topics": ["T1", "T2"]}, {"text": "Solo", "topics": [4]}, {"text": "Ghost", "topics": [9]}]}"#).unwrap();
    assert_eq!(
        whole.chapters[0],
        Chapter {
            text: "Start".into(),
            topics: vec![1, 2]
        }
    );
    let topics = vec![
        node("a", Some(0)),
        node("b", Some(5)),
        node("c", Some(9)),
        node("d", Some(12)),
    ];
    let got = chapters(&whole, topics);
    assert_eq!(got.len(), 3);
    assert_eq!(got[0].text, "Start");
    assert_eq!(got[0].at, Some(0));
    assert_eq!(got[0].children.len(), 2);
    assert_eq!(got[1], node("c", Some(9)), "no chapter took it");
    assert_eq!(
        got[2],
        node("d", Some(12)),
        "a chapter of one topic is the topic"
    );

    // No chapters: the topics as they are.
    let flat = chapters(&Whole::default(), vec![node("a", None), node("b", None)]);
    assert_eq!(flat, [node("a", None), node("b", None)]);
}

#[test]
fn points_are_picked_by_number_or_written_anew() {
    let parts_points = vec![point("first", Some(1)), point("second", Some(30))];
    let whole = Whole {
        points: vec![
            point("P2", None),
            point("A new one", Some(50)),
            point(" ", None),
            point("P9", None),
        ],
        ..Whole::default()
    };
    let got = picked(&whole, &parts_points);
    assert_eq!(
        got,
        [
            point("second", Some(30)),
            point("A new one", Some(50)),
            point("P9", None)
        ]
    );
    assert_eq!(picked(&Whole::default(), &parts_points), parts_points);
}

#[test]
fn the_digest_numbers_points_and_topics_across_parts() {
    let parts = vec![
        Part {
            summary: "One.".into(),
            points: vec![point("p1", Some(0))],
            outline: vec![node("t1", Some(0))],
        },
        Part {
            summary: "Two.".into(),
            points: vec![point("p2", Some(9))],
            outline: vec![node("t2", Some(9)), node("t3", Some(12))],
        },
    ];
    let (text, points, topics) = digest(&parts);
    assert!(
        text.contains("Part 2 of 2:\nTwo.\nP2: p2\nT2: t2\nT3: t3"),
        "{text}"
    );
    assert_eq!(points.len(), 2);
    assert_eq!(topics.len(), 3);
}

#[test]
fn writes_in_the_interface_language_or_the_spoken_one() {
    assert_eq!(prompt::language("ja", false), "Japanese");
    assert_eq!(prompt::language("fr", false), "English");
    assert!(prompt::language("ja", true).contains("transcript"));
    assert!(prompt::full("Korean").contains("Write in Korean"));
    assert!(prompt::part("Korean", 2, 5).contains("part 2 of 5"));
    assert!(prompt::whole("Korean").contains("Write in Korean"));
    assert_eq!(words::reading("zh", 2, 5), "整理第 2/5 部分");
    assert_eq!(words::reading("de", 2, 5), "Going through part 2 of 5");
}

#[test]
fn long_transcripts_get_longer_parts_so_the_requests_fit_the_budget() {
    let short: Vec<String> = (0..100).map(|i| format!("[{i}] hello")).collect();
    assert_eq!(part_size(&short), PART);
    // Ten hours of speech: about 3.6 million characters.
    let long: Vec<String> = (0..36_000)
        .map(|i| format!("[{i}] {}", "x".repeat(95)))
        .collect();
    let got = parts(&long, part_size(&long));
    assert!(got.len() <= MAX_PARTS, "{}", got.len());
    // Every part and the last request, with retries to spare.
    assert!(got.len() + 1 < BUDGET);

    let uneven = vec!["x".repeat(PART / 2); 48];
    assert!(parts(&uneven, part_size(&uneven)).len() > BUDGET);
    let packed = transcript_parts(&uneven);
    assert!(packed.len() <= MAX_PARTS);
    assert_eq!(packed.concat().lines().count(), uneven.len());
}

#[test]
fn requires_substance_and_preserves_wrapped_summary_fields() {
    for bad in [
        r#"{}"#,
        r#"{"error":"Bad request"}"#,
        r#"{"summary":null,"points":[null,{"text":"  "}],"outline":[{}]}"#,
        r#"{"title":"Only the title"}"#,
        r#"{"summary":"cut off""#,
        r#"[{"summary":"incomplete array"}"#,
        r#"{"summary":"one"} {"summary":"two"}"#,
    ] {
        assert!(parse::<Full>(bad).is_err(), "{bad}");
        assert!(parse::<Part>(bad).is_err(), "{bad}");
        assert!(parse::<Whole>(bad).is_err(), "{bad}");
    }
    let wrapped = "Requested {summary}:\n```json\n{\"result\":{\"summary\":\"{Coffee}\"}}\n```";
    assert_eq!(parse::<Full>(wrapped).unwrap().summary, "{Coffee}");
    assert!(parse::<Part>(r#"{"data":{"points":[{"text":"One"}]}}"#).is_ok());
    assert!(parse::<Full>(r#"{"outline":[{"text":"Only topic"}]}"#).is_ok());
}

#[test]
fn invalid_indices_and_chapters_cannot_steal_a_topic_or_move_playback() {
    let full: Full = parse(r#"{"summary":"OK","points":[{"at":"[1]"},{"at":"-1"},{"at":"wrong 1"},{"at":"T2"},{"at":"2.0"}]}"#).unwrap();
    assert_eq!(
        full.points.iter().map(|p| p.at).collect::<Vec<_>>(),
        [Some(1), None, None, None, None]
    );
    let whole: Whole = parse(r#"{"summary":"OK","chapters":[{"text":" ","topics":[1,2]},{"text":"Bad","topics":["-2","P1"]}]}"#).unwrap();
    let topics = vec![node("one", Some(1)), node("two", Some(2))];
    assert_eq!(chapters(&whole, topics.clone()), topics);
}
