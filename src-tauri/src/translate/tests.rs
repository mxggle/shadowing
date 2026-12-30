use super::*;

fn s(text: &str) -> Sentence {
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
fn numbers_the_batch_after_its_context() {
    let sentences: Vec<Sentence> = ["一", "二", "三", "四", "五"].map(s).to_vec();
    let m = user_message(&sentences, &[3, 4]);
    assert!(m.starts_with("Earlier lines, for context only"));
    assert!(m.contains("- 一\n- 二\n- 三\n"));
    assert!(m.ends_with("Lines to translate:\n1. 四\n2. 五\n"));
    assert!(user_message(&sentences, &[0]).starts_with("Lines to translate:\n1. 一"));
}

#[test]
fn reads_numbered_answers_leniently() {
    let reply =
        "Here you go:\n```json\n{\"1\": \"今天好热\", \"3\": \" 是啊\\n真的 \", \"2\": \"\"}\n```";
    assert_eq!(
        parse(reply, 4).unwrap(),
        [
            Some("今天好热".to_string()),
            Some(String::new()),
            Some("是啊 真的".to_string()),
            None
        ]
    );
    let wrapped = r#"{"translations": {"1": "Hi"}}"#;
    assert_eq!(parse(wrapped, 1).unwrap(), [Some("Hi".to_string())]);
    assert!(parse("sorry", 1).is_err());
}

#[test]
fn only_known_languages() {
    assert_eq!(language("zh-Hans").unwrap(), "Simplified Chinese");
    assert!(language("xx").is_err());
}

#[test]
fn kept_by_text_and_language() {
    let dir = std::env::temp_dir().join(format!("shadowing-translate-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    let audio = "/a/b.mp3";
    let sentences = vec![s("今日は"), s("暑いね")];
    let found = vec![
        ("今日は".into(), "今天".into()),
        ("暑いね".into(), "好热".into()),
    ];
    saved::save(&dir, audio, &sentences, "zh-Hans", found).unwrap();
    saved::save(
        &dir,
        audio,
        &sentences,
        "en",
        vec![("今日は".into(), "Today".into())],
    )
    .unwrap();
    let zh = saved::load(&dir, audio, &sentences, "zh-Hans");
    assert_eq!(zh.get("暑いね").map(String::as_str), Some("好热"));
    assert_eq!(saved::load(&dir, audio, &sentences, "en").len(), 1);
    // A corrected sentence has no translation, and saving again forgets the old text's.
    let edited = vec![s("今日は"), s("暑いよね")];
    assert_eq!(saved::load(&dir, audio, &edited, "zh-Hans").len(), 1);
    saved::save(
        &dir,
        audio,
        &edited,
        "zh-Hans",
        vec![("暑いよね".into(), "好热啊".into())],
    )
    .unwrap();
    assert_eq!(saved::load(&dir, audio, &sentences, "zh-Hans").len(), 1);
    assert!(saved::any(&dir, audio, "今日は").is_some());
    saved::remove(&dir, audio).unwrap();
    assert!(saved::load(&dir, audio, &edited, "zh-Hans").is_empty());
    let _ = std::fs::remove_dir_all(&dir);
}

#[test]
fn accepts_unambiguous_lists_but_never_shifts_missing_lines() {
    let rows = r#"{"translations":[{"id":"3","translation":"C"},{"id":1,"translation":"A"}]}"#;
    assert_eq!(
        parse(rows, 3).unwrap(),
        [Some("A".into()), None, Some("C".into())]
    );
    assert_eq!(
        parse(r#"["A",""]"#, 2).unwrap(),
        [Some("A".into()), Some("".into())]
    );
    assert_eq!(
        parse(r#"{"data":{"1":{"translation":"A"},"2":null}}"#, 2).unwrap(),
        [Some("A".into()), None]
    );
    for wrong in [
        r#"["A"]"#,
        r#"{"0":"A","1":"B"}"#,
        r#"{"1":"A","3":"B"}"#,
        r#"{"1":"a","01":"b"}"#,
        r#"[{"id":1,"translation":"a"},{"id":1,"translation":"b"}]"#,
        r#"{"result":"n/a"}"#,
    ] {
        assert!(parse(wrong, 2).is_err(), "{wrong}");
    }
}

#[test]
fn checks_chinese_translations_without_rejecting_quoted_terms_or_intentional_blanks() {
    for lang in ["zh-Hans", "zh-Hant"] {
        for (source, answer) in [
            ("私も怖かったもん。", "私も怖かったもん。"),
            ("そうなの?", "そうなの？"),
            ("静電気?", "静電気？"),
            ("あ、ザーッと。", "あ、ザーっと。"),
            ("That hurt.", "痛かった。"),
            ("雨の日は読書にぴったり", "下雨天最适合待在家里看喜欢の书。"),
            ("こんばんは", "「こんばんは」"),
            ("うん", "  "),
            ("I like this new song.", ""),
        ] {
            assert!(
                !quality::usable(lang, source, answer),
                "{source} → {answer}"
            );
        }
        for (source, answer) in [
            ("私も怖かったもん。", "我也吓了一跳啊。"),
            ("ありがとうの意味は？", "“ありがとう”是什么意思？"),
            ("はいかいいえ", "请用「はい」或「いいえ」回答。"),
            ("うん", "嗯。"),
            ("中文原句", ""),
            ("…", ""),
            ("12:30", "12:30"),
            ("OK", "OK"),
            ("ケンです", "我是 Sample Radio 的阿健。"),
            ("名前", "安娜・李"),
        ] {
            assert!(quality::usable(lang, source, answer), "{source} → {answer}");
        }
    }
    assert!(quality::usable("ja", "そうなの？", ""));
    assert!(quality::usable("ja", "是吗？", "そうなの？"));
    assert!(quality::usable("en", "Good morning.", ""));
}

#[test]
fn old_bad_translations_are_missing_until_replaced_without_losing_other_languages() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let audio = "/old.mp3";
    let lines = ["怖かった。", "そうなの？", "猫です。", "中文"].map(s);
    let keep = |lang, entries: &[(usize, &str)]| {
        let found = entries
            .iter()
            .map(|&(i, a)| (lines[i].text.clone(), a.into()))
            .collect();
        saved::save(dir, audio, &lines, lang, found).unwrap();
    };
    keep(
        "zh-Hans",
        &[(0, "怖かった。"), (1, ""), (2, "是猫。"), (3, "")],
    );
    let cached = saved::load(dir, audio, &lines, "zh-Hans");
    assert_eq!(cached.len(), 2);
    assert_eq!(cached["猫です。"], "是猫。");
    assert_eq!(cached["中文"], "");
    assert!(saved::any(dir, audio, "怖かった。").is_none());
    keep("en", &[(0, "It was scary.")]);
    keep("zh-Hans", &[(0, "吓了一跳。"), (1, "是吗？")]);
    let repaired = saved::load(dir, audio, &lines, "zh-Hans");
    assert_eq!(repaired.len(), 4);
    assert_eq!(repaired["怖かった。"], "吓了一跳。");
    assert_eq!(
        saved::load(dir, audio, &lines, "en")["怖かった。"],
        "It was scary."
    );
}
