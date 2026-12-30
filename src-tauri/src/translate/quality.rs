//! Apply the same checks to model answers and older cache entries. A rejected
//! entry is missing, never an empty string (which means "already translated").
use crate::bilingual::{script, Script};

pub(super) fn usable(lang: &str, source: &str, answer: &str) -> bool {
    if !matches!(lang, "zh-Hans" | "zh-Hant") {
        return true;
    }
    let answer = answer.trim();
    if answer.is_empty() {
        return !foreign(source);
    }
    // Catch punctuation-only edits too, including kanji-only echoes such as
    // 静電気? → 静電気？. An already-Chinese sentence should have the empty marker.
    let word = |c: &char| c.is_alphanumeric();
    if source.chars().filter(word).eq(answer.chars().filter(word)) {
        return match script(source) {
            None => true, // numbers, symbols
            Some(Script::Latin) => source.split_whitespace().count() <= 1,
            _ => false,
        };
    }
    !foreign(answer)
}

fn foreign(line: &str) -> bool {
    // Even a lone kana particle can survive amid Chinese characters. Conversely
    // the Japanese middle dot in a name is punctuation, not a language signal.
    if line.chars().any(kana) {
        return !chinese_around_quotes(line);
    }
    match script(line) {
        Some(Script::Korean | Script::Cyrillic) => true,
        // Don't reject standalone labels, or Chinese with a long product name.
        Some(Script::Latin) => {
            line.split_whitespace().count() > 1
                && !line.chars().any(|c| matches!(c, '\u{3400}'..='\u{4dbf}' | '\u{4e00}'..='\u{9fff}' | '\u{f900}'..='\u{faff}'))
        }
        _ => false,
    }
}

fn kana(c: char) -> bool {
    matches!(c, 'ぁ'..='ゖ' | 'ァ'..='ヺ' | 'ｦ'..='ﾝ')
}

/// Chinese translations sometimes quote Japanese words or titles. Allow
/// these only when all kana are quoted and there's Chinese outside the quotes.
fn chinese_around_quotes(line: &str) -> bool {
    let mut closing = None;
    let mut outside = String::new();
    for c in line.chars() {
        if let Some(end) = closing {
            if c == end {
                closing = None;
            }
            continue;
        }
        closing = match c {
            '“' => Some('”'),
            '「' => Some('」'),
            '『' => Some('』'),
            '《' => Some('》'),
            '"' => Some('"'),
            _ if kana(c) => return false,
            _ => {
                outside.push(c);
                None
            }
        };
    }
    closing.is_none() && script(&outside) == Some(Script::Han)
}
