//! The Rust text in Traditional Chinese, Japanese and Korean: `src-tauri/i18n/<lang>.json`, each a
//! map from the Chinese in the code to the language's own text, read once. A `tr!` template keeps
//! the Chinese's slots (`{e}`, `{need:.1}`, `{}`); `carry` moves their text across.
//! src/lib/i18nRust.test.ts checks every string in the code has an entry with the same slots.

use super::Lang;
use std::collections::HashMap;
use std::sync::OnceLock;

type Table = HashMap<&'static str, &'static str>;

fn parse(json: &'static str) -> Table {
    let map: HashMap<String, String> = serde_json::from_str(json).unwrap_or_default();
    map.into_iter()
        .map(|(k, v)| {
            (
                &*Box::leak(k.into_boxed_str()),
                &*Box::leak(v.into_boxed_str()),
            )
        })
        .collect()
}

fn table(lang: Lang) -> Option<&'static Table> {
    static ZH_HANT: OnceLock<Table> = OnceLock::new();
    static JA: OnceLock<Table> = OnceLock::new();
    static KO: OnceLock<Table> = OnceLock::new();
    Some(match lang {
        Lang::ZhHant => ZH_HANT.get_or_init(|| parse(include_str!("../../i18n/zh-Hant.json"))),
        Lang::Ja => JA.get_or_init(|| parse(include_str!("../../i18n/ja.json"))),
        Lang::Ko => KO.get_or_init(|| parse(include_str!("../../i18n/ko.json"))),
        Lang::Zh | Lang::En => return None,
    })
}

/// The language's text for the Chinese `zh`.
pub fn get(lang: Lang, zh: &str) -> Option<&'static str> {
    table(lang)?.get(zh).copied()
}

#[derive(Debug, PartialEq)]
enum Piece {
    Text(String),
    /// A slot by name; `{}` is numbered in order (#0, #1…).
    Slot(String),
}

/// A format string as text and slots (`{{` and `}}` are text).
fn pieces(template: &str) -> Vec<Piece> {
    let mut out = Vec::new();
    let mut text = String::new();
    let mut numbered = 0;
    let mut chars = template.chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            '{' if chars.peek() == Some(&'{') => {
                chars.next();
                text.push('{');
            }
            '}' if chars.peek() == Some(&'}') => {
                chars.next();
                text.push('}');
            }
            '{' => {
                let inside: String = chars.by_ref().take_while(|&c| c != '}').collect();
                let name = inside.split(':').next().unwrap_or_default();
                if !text.is_empty() {
                    out.push(Piece::Text(std::mem::take(&mut text)));
                }
                out.push(Piece::Slot(if name.is_empty() {
                    numbered += 1;
                    format!("#{}", numbered - 1)
                } else {
                    name.to_string()
                }));
            }
            c => text.push(c),
        }
    }
    if !text.is_empty() {
        out.push(Piece::Text(text));
    }
    out
}

/// What each slot of `zh` holds in `filled` (zh formatted); None when it doesn't match, or two
/// slots touch and can't be told apart.
fn values(zh: &str, filled: &str) -> Option<HashMap<String, String>> {
    let pieces = pieces(zh);
    let mut out = HashMap::new();
    let mut rest = filled;
    for (i, piece) in pieces.iter().enumerate() {
        match piece {
            Piece::Text(text) => rest = rest.strip_prefix(text.as_str())?,
            Piece::Slot(name) => {
                let value = match pieces.get(i + 1) {
                    None => std::mem::take(&mut rest),
                    Some(Piece::Slot(_)) => return None,
                    Some(Piece::Text(next)) if i + 2 == pieces.len() => {
                        let end = rest.len().checked_sub(next.len())?;
                        rest.ends_with(next.as_str()).then_some(())?;
                        let (value, tail) = rest.split_at(end);
                        rest = tail;
                        value
                    }
                    Some(Piece::Text(next)) => {
                        let at = rest.find(next.as_str())?;
                        let (value, tail) = rest.split_at(at);
                        rest = tail;
                        value
                    }
                };
                out.insert(name.clone(), value.to_string());
            }
        }
    }
    rest.is_empty().then_some(out)
}

/// `own` (the language's template) with the text each slot of `zh` holds in `filled`.
pub fn carry(zh: &str, filled: &str, own: &str) -> Option<String> {
    let values = values(zh, filled)?;
    let mut out = String::new();
    for piece in pieces(own) {
        match piece {
            Piece::Text(text) => out.push_str(&text),
            Piece::Slot(name) => out.push_str(values.get(&name)?),
        }
    }
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn carries_slots_across() {
        let zh = "下载中断：{e}（已下载的部分会保留）";
        let filled = "下载中断：超时（已下载的部分会保留）";
        let own = "ダウンロードが止まりました：{e}（ダウンロード済みの分は残ります）";
        assert_eq!(
            carry(zh, filled, own).as_deref(),
            Some("ダウンロードが止まりました：超时（ダウンロード済みの分は残ります）")
        );
        // Order can change; formatting was done on the Chinese, so `{free:.1}` keeps its digits.
        assert_eq!(
            carry(
                "还需 {need:.1} GB，只剩 {free:.1} GB",
                "还需 3.2 GB，只剩 1.0 GB",
                "{free} GB 남음, {need} GB 필요"
            )
            .as_deref(),
            Some("1.0 GB 남음, 3.2 GB 필요")
        );
        assert_eq!(carry("{} 和 {}", "甲 和 乙", "{1}、{0}"), None);
        assert_eq!(
            carry("{} 和 {}", "甲 和 乙", "{}・{}").as_deref(),
            Some("甲・乙")
        );
        assert_eq!(
            carry("{{x}} {a}", "{x} 1", "[{a}] {{x}}").as_deref(),
            Some("[1] {x}")
        );
    }

    #[test]
    fn gives_up_when_slots_cant_be_told_apart() {
        assert_eq!(carry("{a}{b}", "12", "{a} {b}"), None);
        assert_eq!(
            carry("找不到 {name}", "别的文字", "{name} がありません"),
            None
        );
    }

    #[test]
    fn every_table_reads() {
        for lang in [Lang::ZhHant, Lang::Ja, Lang::Ko] {
            assert!(table(lang).is_some_and(|t| !t.is_empty()), "{lang:?}");
        }
    }
}
