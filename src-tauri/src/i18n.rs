//! Interface language: Simplified Chinese, Traditional Chinese, English, Japanese or Korean.
//! Settings keep the learner's choice ("" = follow the system's language, else the code);
//! the resolved language is one global that messages built in Rust read through `tr!` / `pick`.
//! The Chinese and English are written in the code; the other languages' text is in
//! `src-tauri/i18n/<lang>.json`, keyed by the Chinese (`table.rs`). A string a language lacks
//! falls back to English (Traditional Chinese: to the Simplified).

mod table;

use std::sync::atomic::{AtomicU8, Ordering};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Lang {
    Zh,
    ZhHant,
    En,
    Ja,
    Ko,
}

const ALL: [Lang; 5] = [Lang::Zh, Lang::ZhHant, Lang::En, Lang::Ja, Lang::Ko];

impl Lang {
    /// The code the settings and the front end use.
    pub fn code(self) -> &'static str {
        match self {
            Lang::Zh => "zh",
            Lang::ZhHant => "zh-Hant",
            Lang::En => "en",
            Lang::Ja => "ja",
            Lang::Ko => "ko",
        }
    }

    /// The language's name in English, for prompts that ask a model to write in it.
    pub fn english_name(self) -> &'static str {
        match self {
            Lang::Zh => "Simplified Chinese",
            Lang::ZhHant => "Traditional Chinese",
            Lang::En => "English",
            Lang::Ja => "Japanese",
            Lang::Ko => "Korean",
        }
    }
}

static LANG: AtomicU8 = AtomicU8::new(0);

/// The language in use.
pub fn lang() -> Lang {
    ALL[LANG.load(Ordering::Relaxed) as usize]
}

/// The language in use: "zh", "zh-Hant", "en", "ja" or "ko".
pub fn current() -> &'static str {
    lang().code()
}

fn set(lang: Lang) {
    LANG.store(
        ALL.iter().position(|&l| l == lang).unwrap_or(0) as u8,
        Ordering::Relaxed,
    );
}

/// Applies a setting and returns the language now in use.
pub fn apply(setting: &str) -> &'static str {
    set(resolve(setting, sys_locale::get_locales()));
    current()
}

/// The language chosen, or, when it follows the system, the system's first preferred language
/// if it is one of ours (Chinese in Traditional script or from Taiwan, Hong Kong or Macau is
/// Traditional), else English.
fn resolve(setting: &str, mut system: impl Iterator<Item = String>) -> Lang {
    if let Some(&chosen) = ALL.iter().find(|l| l.code() == setting) {
        return chosen;
    }
    let first = system
        .next()
        .unwrap_or_default()
        .to_ascii_lowercase()
        .replace('_', "-");
    let mut parts = first.split('-');
    match parts.next() {
        Some("zh") => {
            let rest: Vec<&str> = parts.collect();
            if rest
                .iter()
                .any(|p| matches!(*p, "hant" | "tw" | "hk" | "mo"))
                && !rest.contains(&"hans")
            {
                Lang::ZhHant
            } else {
                Lang::Zh
            }
        }
        Some("ja") => Lang::Ja,
        Some("ko") => Lang::Ko,
        _ => Lang::En,
    }
}

/// The text for messages without arguments: the Chinese, the English, or the language's own.
pub fn pick(zh: &'static str, en: &'static str) -> &'static str {
    pick_in(lang(), zh, en)
}

fn pick_in(lang: Lang, zh: &'static str, en: &'static str) -> &'static str {
    match lang {
        Lang::Zh => zh,
        Lang::En => en,
        other => table::get(other, zh).unwrap_or(match other {
            Lang::ZhHant => zh,
            _ => en,
        }),
    }
}

/// Whether `text` is `zh` in one of the languages with a table.
pub fn any_of(zh: &str, text: &str) -> bool {
    [Lang::ZhHant, Lang::Ja, Lang::Ko]
        .iter()
        .any(|&l| table::get(l, zh) == Some(text))
}

/// `tr!` in a language with a table: `zh` filled as `filled`, then the slots' text carried over
/// to the language's own template. English when the language has no entry or the slots can't
/// be told apart (Traditional Chinese: the Simplified).
pub fn render(zh: &'static str, filled: String, en: impl FnOnce() -> String) -> String {
    render_in(lang(), zh, filled, en)
}

fn render_in(lang: Lang, zh: &'static str, filled: String, en: impl FnOnce() -> String) -> String {
    let fallback = |filled: String| if lang == Lang::ZhHant { filled } else { en() };
    match table::get(lang, zh).and_then(|own| table::carry(zh, &filled, own)) {
        Some(text) => text,
        None => fallback(filled),
    }
}

/// The macOS wording or the Windows one, for text that names the computer or one of its
/// parts: "这台 Mac" / "这台电脑", "this Mac" / "this PC", "钥匙串" / "Windows 凭据管理器".
/// `pick(os(..), os(..))` for messages; usable in constants too.
pub const fn os(mac: &'static str, windows: &'static str) -> &'static str {
    if cfg!(target_os = "macos") {
        mac
    } else {
        windows
    }
}

/// `format!` with the template in the interface language: `tr!("找不到 {name}", "{name} not found")`.
/// The Chinese and English are formatted directly; another language takes the Chinese as filled and
/// moves each slot's text into its own template (`render`).
/// `#[macro_use]` on the module in lib.rs makes it usable in every module declared after it.
macro_rules! tr {
    ($zh:literal, $en:literal $(, $arg:expr)* $(,)?) => {
        match $crate::i18n::lang() {
            $crate::i18n::Lang::Zh => format!($zh $(, $arg)*),
            $crate::i18n::Lang::En => format!($en $(, $arg)*),
            _ => $crate::i18n::render($zh, format!($zh $(, $arg)*), || format!($en $(, $arg)*)),
        }
    };
}

#[cfg(test)]
mod tests {
    use super::*;

    fn system(langs: &[&str]) -> impl Iterator<Item = String> {
        langs
            .iter()
            .map(|l| l.to_string())
            .collect::<Vec<_>>()
            .into_iter()
    }

    #[test]
    fn follows_the_first_system_language() {
        assert_eq!(resolve("", system(&["zh-Hans-CN", "en-US"])), Lang::Zh);
        assert_eq!(resolve("", system(&["zh-CN"])), Lang::Zh);
        assert_eq!(resolve("", system(&["zh-Hant-TW"])), Lang::ZhHant);
        assert_eq!(resolve("", system(&["zh-TW"])), Lang::ZhHant);
        assert_eq!(resolve("", system(&["zh_HK"])), Lang::ZhHant);
        assert_eq!(resolve("", system(&["zh-Hans-HK"])), Lang::Zh);
        assert_eq!(resolve("", system(&["ja-JP", "zh-Hans-CN"])), Lang::Ja);
        assert_eq!(resolve("", system(&["ko-KR"])), Lang::Ko);
        assert_eq!(resolve("", system(&["en-US"])), Lang::En);
        assert_eq!(resolve("", system(&["fr-FR", "ja-JP"])), Lang::En);
        assert_eq!(resolve("", system(&[])), Lang::En);
    }

    #[test]
    fn a_choice_wins_over_the_system() {
        assert_eq!(resolve("zh", system(&["en-US"])), Lang::Zh);
        assert_eq!(resolve("en", system(&["zh-Hans-CN"])), Lang::En);
        assert_eq!(resolve("ja", system(&["en-US"])), Lang::Ja);
        assert_eq!(resolve("zh-Hant", system(&["en-US"])), Lang::ZhHant);
    }

    #[test]
    fn messages_in_every_language() {
        let (zh, en) = ("这个音频没有字幕", "This audio has no subtitles.");
        assert_eq!(pick_in(Lang::Zh, zh, en), zh);
        assert_eq!(pick_in(Lang::En, zh, en), en);
        assert_eq!(pick_in(Lang::Ja, zh, en), "この音声には字幕がありません");
        assert_eq!(pick_in(Lang::ZhHant, zh, en), "這個音訊沒有字幕");
        let filled = || "无法写入模型文件：boom".to_string();
        let english = || "Couldn't write the model file: boom".to_string();
        assert_eq!(
            render_in(Lang::Ko, "无法写入模型文件：{e}", filled(), english),
            "모델 파일을 쓸 수 없습니다: boom"
        );
        // Text no table has falls back to English (Traditional Chinese: to the Simplified).
        let (zh, en) = ("测试用的句子", "A test sentence");
        assert_eq!(pick_in(Lang::Ko, zh, en), en);
        assert_eq!(pick_in(Lang::ZhHant, zh, en), zh);
        assert_eq!(
            render_in(Lang::Ja, "测试 {e}", "测试 1".into(), || "test 1"
                .into()),
            "test 1"
        );
    }

    #[test]
    fn knows_cancelled_in_every_language() {
        // Jobs tell a stop from a failure by this text (plugins::rpc, transcribe).
        assert!(any_of("已取消", "キャンセルしました"));
        assert!(any_of("已取消", "취소했습니다"));
        assert!(!any_of("已取消", "ダウンロードが止まりました"));
        assert!(crate::plugins::rpc::is_cancelled(pick_in(
            Lang::Ko,
            "已取消",
            "Cancelled"
        )));
        assert!(crate::transcribe::is_cancelled(pick_in(
            Lang::Ja,
            "已取消",
            "Cancelled"
        )));
    }
}
