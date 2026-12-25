//! The services the app knows how to talk to. Every one speaks either the
//! OpenAI-compatible API or Anthropic's own; the rest is a label and a URL.

use crate::library::natural_cmp;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Feature {
    /// Audio → timed sentences.
    Transcribe,
    /// Sentence explanation and word lookup.
    Chat,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Api {
    OpenAi,
    Anthropic,
    /// Runs inside the app (whisper.cpp), no HTTP at all.
    Builtin,
    /// OpenAI Responses API, streamed (Sign in with ChatGPT).
    Responses,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum KeyPolicy {
    Required,
    /// Custom servers may or may not want one.
    Optional,
    None,
    /// Signed in with an account in the browser; tokens kept in the Keychain / Credential Manager.
    Account,
}

/// A label in both interface languages, sent to the UI in the one in use.
#[derive(Debug, Clone, Copy)]
pub struct Text {
    zh: &'static str,
    en: &'static str,
}

impl Text {
    pub const fn new(zh: &'static str, en: &'static str) -> Self {
        Self { zh, en }
    }

    /// A name that reads the same in both languages ("Groq").
    pub const fn same(text: &'static str) -> Self {
        Self::new(text, text)
    }

    pub fn get(&self) -> &'static str {
        crate::i18n::pick(self.zh, self.en)
    }
}

impl Serialize for Text {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(self.get())
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Preset {
    pub id: &'static str,
    pub name: Text,
    pub api: Api,
    /// Empty for custom servers: the user types it.
    pub base_url: &'static str,
    /// Runs on this Mac; nothing leaves the device.
    pub local: bool,
    pub key: KeyPolicy,
    /// Where to create an API key.
    pub key_url: Option<&'static str>,
    pub features: &'static [Feature],
    /// Which line of the service's models to suggest, best first ("haiku"). Never a model id: ids
    /// come and go, so the actual model is always taken from the service's own list (`recommend`).
    #[serde(skip)]
    pub transcribe_lines: &'static [&'static str],
    /// USD per hour of audio, per transcription model, for the estimate shown before starting.
    pub transcribe_prices: &'static [(&'static str, f64)],
    #[serde(skip)]
    pub chat_lines: &'static [&'static str],
    /// One line under the choice, in the UI language.
    pub note: Text,
}

impl Preset {
    /// Whether the user may point this service at another address: servers on this Mac
    /// and custom ones. A fixed cloud service (and an account sign-in, whose token is
    /// only for that service) always uses its own address, so a key can't be sent elsewhere.
    pub fn url_editable(&self) -> bool {
        self.key != KeyPolicy::Account && (self.local || self.base_url.is_empty())
    }

    fn lines(&self, feature: Feature) -> &'static [&'static str] {
        match feature {
            Feature::Transcribe => self.transcribe_lines,
            Feature::Chat => self.chat_lines,
        }
    }

    pub fn supports(&self, feature: Feature) -> bool {
        self.features.contains(&feature)
    }
}

const CLOUD: Preset = Preset {
    id: "",
    name: Text::same(""),
    api: Api::OpenAi,
    base_url: "",
    local: false,
    key: KeyPolicy::Required,
    key_url: None,
    features: &[Feature::Chat],
    transcribe_lines: &[],
    transcribe_prices: &[],
    chat_lines: &[],
    note: Text::same(""),
};

pub const PRESETS: &[Preset] = &[
    Preset {
        id: crate::local::PROVIDER,
        name: Text::new("本机", "On this Mac"),
        api: Api::Builtin,
        local: true,
        key: KeyPolicy::None,
        features: &[Feature::Transcribe],
        note: Text::new(
            "在这台 Mac 上用 Whisper 转写：免费、可离线，需要先下载一个模型",
            "Transcribes with Whisper on this Mac: free, works offline, needs a model downloaded first",
        ),
        ..CLOUD
    },
    Preset {
        id: "groq",
        name: Text::same("Groq"),
        base_url: "https://api.groq.com/openai/v1",
        key_url: Some("https://console.groq.com/keys"),
        features: &[Feature::Transcribe],
        transcribe_lines: &["large"],
        transcribe_prices: &[
            ("whisper-large-v3", 0.111),
            ("whisper-large-v3-turbo", 0.04),
        ],
        note: Text::new(
            "Whisper 转写，约 $0.11 / 小时音频，速度很快",
            "Whisper transcription, about $0.11 per hour of audio, very fast",
        ),
        ..CLOUD
    },
    Preset {
        id: "openai",
        name: Text::same("OpenAI"),
        base_url: "https://api.openai.com/v1",
        key_url: Some("https://platform.openai.com/api-keys"),
        features: &[Feature::Transcribe, Feature::Chat],
        transcribe_lines: &["whisper"],
        transcribe_prices: &[("whisper-1", 0.36)],
        chat_lines: &["terra", "luna", "mini"],
        note: Text::new(
            "转写用 Whisper（约 $0.36 / 小时）；解释可选 GPT 系列",
            "Transcription with Whisper (about $0.36 per hour); GPT models for explanations",
        ),
        ..CLOUD
    },
    Preset {
        id: super::chatgpt::PROVIDER,
        name: Text::new("ChatGPT 账号", "ChatGPT account"),
        api: Api::Responses,
        base_url: "https://api.openai.com/v1",
        key: KeyPolicy::Account,
        note: Text::new(
            "用 ChatGPT Plus / Pro 套餐的额度，不需要 API Key（OpenAI 的预览功能，可能变化）",
            "Uses your ChatGPT Plus / Pro plan instead of an API key (an OpenAI preview feature that may change)",
        ),
        ..CLOUD
    },
    Preset {
        id: "anthropic",
        name: Text::same("Anthropic"),
        api: Api::Anthropic,
        base_url: "https://api.anthropic.com/v1",
        key_url: Some("https://console.anthropic.com/settings/keys"),
        chat_lines: &["haiku", "sonnet"],
        note: Text::new("Claude 系列", "Claude models"),
        ..CLOUD
    },
    Preset {
        id: "gemini",
        name: Text::same("Google Gemini"),
        base_url: "https://generativelanguage.googleapis.com/v1beta/openai",
        key_url: Some("https://aistudio.google.com/apikey"),
        note: Text::new(
            "Gemini 系列；免费额度的数据可能被 Google 用于改进模型",
            "Gemini models; on the free tier, Google may use your data to improve its models",
        ),
        ..CLOUD
    },
    Preset {
        id: "deepseek",
        name: Text::same("DeepSeek"),
        base_url: "https://api.deepseek.com",
        key_url: Some("https://platform.deepseek.com/api_keys"),
        note: Text::new("价格低，中文好", "Low prices, good at Chinese"),
        ..CLOUD
    },
    Preset {
        id: "openrouter",
        name: Text::same("OpenRouter"),
        base_url: "https://openrouter.ai/api/v1",
        key_url: Some("https://openrouter.ai/keys"),
        note: Text::new("一个 Key 使用多家的模型", "One key for models from many providers"),
        ..CLOUD
    },
    Preset {
        id: "ollama",
        name: Text::same("Ollama"),
        base_url: "http://localhost:11434/v1",
        local: true,
        key: KeyPolicy::None,
        note: Text::new(
            "本机运行，需要先安装并启动 Ollama",
            crate::i18n::os(
                "Runs on this Mac; install and start Ollama first",
                "Runs on this PC; install and start Ollama first",
            ),
        ),
        ..CLOUD
    },
    Preset {
        id: "lmstudio",
        name: Text::same("LM Studio"),
        base_url: "http://localhost:1234/v1",
        local: true,
        key: KeyPolicy::None,
        note: Text::new(
            "本机运行，需要在 LM Studio 里启动本地服务",
            crate::i18n::os(
                "Runs on this Mac; start the local server in LM Studio first",
                "Runs on this PC; start the local server in LM Studio first",
            ),
        ),
        ..CLOUD
    },
    Preset {
        id: "custom-transcribe",
        name: Text::new("自定义", "Custom"),
        key: KeyPolicy::Optional,
        features: &[Feature::Transcribe],
        note: Text::new(
            "任何 OpenAI 兼容的转写服务（需要支持 verbose_json 时间戳）",
            "Any OpenAI-compatible transcription service (it must support verbose_json timestamps)",
        ),
        ..CLOUD
    },
    Preset {
        id: "custom-chat",
        name: Text::new("自定义", "Custom"),
        key: KeyPolicy::Optional,
        note: Text::new("任何 OpenAI 兼容的服务", "Any OpenAI-compatible service"),
        ..CLOUD
    },
];

pub fn find(id: &str) -> Option<&'static Preset> {
    PRESETS.iter().find(|p| p.id == id)
}

/// Models that versions up to 0.30 filled in by themselves, without noting that they had.
const FORMER_DEFAULTS: &[(&str, &str)] = &[
    ("openai", "gpt-5-mini"),
    ("openai", "whisper-1"),
    ("anthropic", "claude-haiku-5-5"),
    ("groq", "whisper-large-v3"),
];

/// Whether a choice saved before `Choice::auto` existed was the app's own pick.
pub fn was_default(provider: &str, model: &str) -> bool {
    FORMER_DEFAULTS.contains(&(provider, model))
}

/// The model to suggest out of the ones the service lists right now: the newest plain one of the
/// preferred line ("gpt-6.1-terra", not "gpt-6.1-terra-something"). `None` when nothing fits.
pub fn recommend(preset: &Preset, feature: Feature, models: &[String]) -> Option<String> {
    let version = |t: &str| {
        let t = t.strip_prefix('v').unwrap_or(t);
        !t.is_empty() && t.chars().all(|c| c.is_ascii_digit() || c == '.')
    };
    // A dated snapshot ("…-20251001", "…-2025-08-07") only when there is no plain name.
    let dated = |id: &str| {
        id.split('-').any(|t| {
            t.chars().all(|c| c.is_ascii_digit())
                && (t.len() == 8 || (t.len() == 4 && t.starts_with("20")))
        })
    };
    preset.lines(feature).iter().find_map(|line| {
        models
            .iter()
            .filter(|id| {
                id.split('-').any(|t| t == *line)
                    && id.split('-').skip(1).all(|t| t == *line || version(t))
            })
            .max_by(|a, b| dated(b).cmp(&dated(a)).then_with(|| natural_cmp(a, b)))
            .cloned()
    })
}

/// What to use instead of a model the app picked that the service no longer lists.
pub fn successor(
    preset: &Preset,
    feature: Feature,
    model: &str,
    models: &[String],
) -> Option<String> {
    if models.is_empty() || models.iter().any(|m| m == model) {
        return None;
    }
    recommend(preset, feature, models)
}

const NOT_CHAT: &[&str] = &[
    "whisper",
    "tts",
    "embed",
    "dall-e",
    "image",
    "audio",
    "realtime",
    "gpt-live",
    "moderation",
    "transcribe",
    "search",
    "computer-use",
    "sora",
    "guard",
    "davinci",
    "babbage",
];

/// Model ids worth offering for a feature, tidied and sorted. Custom servers
/// may name models anything, so their transcription list is left alone.
pub fn filter_models(preset: &Preset, feature: Feature, ids: Vec<String>) -> Vec<String> {
    let mut out: Vec<String> = ids
        .into_iter()
        .map(|id| id.strip_prefix("models/").map(str::to_string).unwrap_or(id))
        .filter(|id| {
            let lower = id.to_ascii_lowercase();
            match feature {
                Feature::Transcribe => preset.base_url.is_empty() || lower.contains("whisper"),
                Feature::Chat => !NOT_CHAT.iter().any(|n| lower.contains(n)),
            }
        })
        .collect();
    out.sort_by(|a, b| natural_cmp(a, b));
    out.dedup();
    out
}

#[cfg(test)]
#[path = "providers_tests.rs"]
mod tests;
