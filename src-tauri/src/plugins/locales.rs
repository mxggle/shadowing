//! A plugin's texts (name, description, titles, options, what it runs) in the interface
//! language. `locales` in its manifest, and in the plugin list, gives them by language, keyed
//! by the text as the manifest has it: `{"en": {"播客导入": "Podcast import"}}`. A language it
//! lacks gets its English (Traditional Chinese: its Simplified), then the text as written.
//! The official plugins' own are built in too, for versions installed before they had any.

use crate::i18n::Lang;
use std::collections::HashMap;
use std::sync::OnceLock;

/// Language code ("zh", "zh-Hant", "en", "ja", "ko") → text → translation.
pub type Locales = HashMap<String, HashMap<String, String>>;

const OFFICIAL: [&str; 4] = [
    include_str!("../../../plugins/youtube/manifest.json"),
    include_str!("../../../plugins/furigana/manifest.json"),
    include_str!("../../../plugins/podcast/manifest.json"),
    include_str!("../../../plugins/summary/manifest.json"),
];

fn official() -> &'static Locales {
    static WORDS: OnceLock<Locales> = OnceLock::new();
    WORDS.get_or_init(|| {
        let mut all = Locales::new();
        for text in OFFICIAL {
            let manifest: serde_json::Value = serde_json::from_str(text).unwrap_or_default();
            let own: Locales =
                serde_json::from_value(manifest["locales"].clone()).unwrap_or_default();
            for (lang, words) in own {
                all.entry(lang).or_default().extend(words);
            }
        }
        all
    })
}

/// The text in the interface language.
pub fn said(text: &str, own: &Locales) -> String {
    said_in(crate::i18n::lang(), text, own)
}

fn said_in(lang: Lang, text: &str, own: &Locales) -> String {
    let langs: &[&str] = match lang {
        Lang::Zh => &["zh"],
        Lang::ZhHant => &["zh-Hant", "zh"],
        Lang::En => &["en"],
        Lang::Ja => &["ja", "en"],
        Lang::Ko => &["ko", "en"],
    };
    langs
        .iter()
        .flat_map(|l| [own.get(*l), official().get(*l)])
        .flatten()
        .find_map(|words| words.get(text))
        .cloned()
        .unwrap_or_else(|| text.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn a_plugins_own_words_with_fallbacks() {
        let own: Locales = serde_json::from_value(json!({
            "en": { "词典": "Dictionary" },
            "ja": { "词典": "辞書" }
        }))
        .unwrap();
        assert_eq!(said_in(Lang::Zh, "词典", &own), "词典");
        assert_eq!(said_in(Lang::ZhHant, "词典", &own), "词典");
        assert_eq!(said_in(Lang::Ja, "词典", &own), "辞書");
        assert_eq!(said_in(Lang::Ko, "词典", &own), "Dictionary");
        assert_eq!(said_in(Lang::En, "别的", &own), "别的");
        // Written in English, translated into Chinese only.
        let own: Locales =
            serde_json::from_value(json!({ "zh": { "Dictionary": "词典" } })).unwrap();
        assert_eq!(said_in(Lang::ZhHant, "Dictionary", &own), "词典");
        assert_eq!(said_in(Lang::Ja, "Dictionary", &own), "Dictionary");
    }

    #[test]
    fn official_plugins_from_before_they_had_translations() {
        let none = Locales::new();
        assert_eq!(said_in(Lang::Ja, "日语注音", &none), "日本語ふりがな");
        assert_eq!(said_in(Lang::En, "播客", &none), "Podcasts");
        assert_eq!(said_in(Lang::Zh, "播客", &none), "播客");
    }
}
