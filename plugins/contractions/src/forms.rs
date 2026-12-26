//! A small set of written forms with common, predictable expansions. Avoid
//! guessing from ambiguous endings such as 'd / 's, てる (捨てる) or ちゃ alone.

fn english(word: &str) -> Option<&'static str> {
    Some(match word {
        "gonna" => "going to",
        "wanna" => "want to",
        "gotta" => "got to",
        "lemme" => "let me",
        "gimme" => "give me",
        "kinda" => "kind of",
        "sorta" => "sort of",
        "outta" => "out of",
        "dunno" => "don't know",
        "y'all" => "you all",
        "i'm" => "I am",
        "i'll" => "I will",
        "i've" => "I have",
        "you're" => "you are",
        "we're" => "we are",
        "they're" => "they are",
        "you've" => "you have",
        "we've" => "we have",
        "they've" => "they have",
        "could've" => "could have",
        "should've" => "should have",
        "would've" => "would have",
        "can't" => "cannot",
        "won't" => "will not",
        "don't" => "do not",
        "doesn't" => "does not",
        "didn't" => "did not",
        "isn't" => "is not",
        "aren't" => "are not",
        "wasn't" => "was not",
        "weren't" => "were not",
        "couldn't" => "could not",
        "wouldn't" => "would not",
        "shouldn't" => "should not",
        "haven't" => "have not",
        "hasn't" => "has not",
        "hadn't" => "had not",
        _ => return None,
    })
}

// Match full expressions, including stems, so unrelated words such as
// おもちゃ and 紅茶 don't get grammatical explanations.
const JAPANESE: &[(&str, &str)] = &[
    ("やっちゃった", "やってしまった"),
    ("やっちゃう", "やってしまう"),
    ("しちゃった", "してしまった"),
    ("しちゃう", "してしまう"),
    ("なっちゃった", "なってしまった"),
    ("なっちゃう", "なってしまう"),
    ("行っちゃった", "行ってしまった"),
    ("行っちゃう", "行ってしまう"),
    ("言っちゃった", "言ってしまった"),
    ("言っちゃう", "言ってしまう"),
    ("買っちゃった", "買ってしまった"),
    ("食べちゃった", "食べてしまった"),
    ("食べちゃう", "食べてしまう"),
    ("忘れちゃった", "忘れてしまった"),
    ("忘れちゃう", "忘れてしまう"),
    ("寝ちゃった", "寝てしまった"),
    ("見ちゃった", "見てしまった"),
    ("飲んじゃった", "飲んでしまった"),
    ("読んじゃった", "読んでしまった"),
    ("遊んじゃった", "遊んでしまった"),
    ("やってる", "やっている"),
    ("してる", "している"),
    ("知ってる", "知っている"),
    ("思ってる", "思っている"),
    ("待ってる", "待っている"),
    ("言ってる", "言っている"),
    ("見てる", "見ている"),
    ("食べてる", "食べている"),
    ("読んでる", "読んでいる"),
    ("飲んでる", "飲んでいる"),
    ("しといて", "しておいて"),
    ("やっといて", "やっておいて"),
    ("言っといて", "言っておいて"),
    ("見といて", "見ておいて"),
    ("しなきゃ", "しなければ"),
    ("行かなきゃ", "行かなければ"),
    ("やらなきゃ", "やらなければ"),
    ("なくちゃ", "なくては"),
    ("じゃない", "ではない"),
    ("じゃなかった", "ではなかった"),
    ("っていう", "という"),
];

fn cjk(c: char) -> bool {
    matches!(c, 'ぁ'..='ヿ' | '㐀'..='鿿')
}

fn word_char(c: char) -> bool {
    c.is_alphanumeric() || matches!(c, '_' | '\'' | '’')
}

pub fn expand(mut text: &str, language: Option<&str>) -> String {
    let mut pairs = Vec::new();
    while let Some(first) = text.chars().next() {
        let (short, full) = if word_char(first) && !cjk(first) && language != Some("ja") {
            let end = text.find(|c| !word_char(c) || cjk(c)).unwrap_or(text.len());
            let token = &text[..end];
            text = &text[end..];
            let word = token.trim_matches(['\'', '’']);
            let Some(long) = english(&word.to_ascii_lowercase().replace('’', "'")) else {
                continue;
            };
            (word, long)
        } else if language != Some("en") && cjk(first) {
            let Some(&(word, long)) = JAPANESE.iter().find(|(word, _)| text.starts_with(word))
            else {
                text = &text[first.len_utf8()..];
                continue;
            };
            text = &text[word.len()..];
            (word, long)
        } else {
            text = &text[first.len_utf8()..];
            continue;
        };
        if !pairs.iter().any(|&(_, seen)| seen == full) {
            pairs.push((short, full));
            if pairs.len() == 5 {
                break;
            }
        }
    }
    pairs
        .into_iter()
        .map(|(a, b)| format!("{a} → {b}"))
        .collect::<Vec<_>>()
        .join("  ·  ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn respects_language_and_source_order() {
        let line = "やっちゃった。I’m gonna go, gonna go! 飲んじゃった。";
        let ja = "やっちゃった → やってしまった  ·  飲んじゃった → 飲んでしまった";
        let en = "I’m → I am  ·  gonna → going to";
        assert_eq!(expand(line, Some("ja")), ja);
        assert_eq!(expand(line, Some("en")), en);
        assert_eq!(
            expand(line, Some("both")),
            format!("やっちゃった → やってしまった  ·  {en}  ·  飲んじゃった → 飲んでしまった")
        );
    }

    #[test]
    fn matches_whole_tokens_and_preserves_case() {
        assert_eq!(
            expand("'GONNA' gonna Can’t can't", None),
            "GONNA → going to  ·  Can’t → cannot"
        );
        assert_eq!(
            expand(
                "gonnabe agonna 2gonna _gonna égonna gonna2 gonna_me shouldn't've",
                None
            ),
            ""
        );
        assert_eq!(expand("He's I'd おもちゃを捨てる。紅茶にしよう", None), "");
    }

    #[test]
    fn limits_clutter_and_skips_ordinary_lines() {
        let hints = expand("gonna gotta wanna lemme kinda sorta", None);
        assert_eq!(hints.matches('→').count(), 5);
        assert!(!hints.contains("sorta"));
        assert_eq!(expand("I want to go. 今日はいい日です。", None), "");
    }
}
