//! Optional AI features: which service and model each feature uses, the API
//! keys (a private file on macOS / Credential Manager on Windows), and checking that a service answers. Nothing here is
//! needed for playback or subtitles.

pub mod chat;
pub mod chatgpt;
pub mod check;
pub mod http;
#[cfg(any(target_os = "macos", test))]
pub mod key_file;
pub mod oauth;
pub mod openrouter;
/// Long secrets across several entries: Windows.
#[cfg(any(not(target_os = "macos"), test))]
pub mod pieces;
pub mod providers;
pub mod secrets;

use crate::{local, AppState};
use http::Endpoint;
use providers::{Feature, KeyPolicy, Preset, PRESETS};
use secrets::Secrets;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::Duration;
use tauri::State;

/// How long a request waits for the model list before going ahead without it.
const LIST_WAIT: Duration = Duration::from_secs(8);

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Choice {
    pub provider: Option<String>,
    pub model: String,
    /// The app picked the model, not the user: it may be swapped when the service drops it.
    /// `None` in files from before this was noted.
    pub auto: Option<bool>,
}

/// Saved in state.json. Holds no secrets: keys are in `secrets`, only a hint is kept here.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AiConfig {
    pub transcribe: Choice,
    pub chat: Choice,
    /// Per-provider address: custom servers, or a local server on another port.
    pub base_urls: HashMap<String, String>,
    /// "sk-…abcd" for each provider with a saved key (the account email for ChatGPT).
    pub key_hints: HashMap<String, String>,
    /// Sign in with ChatGPT: the client id OpenAI issued to this app, reused on later sign-ins.
    pub chatgpt_client_id: Option<String>,
    /// Sign in with ChatGPT: this install's stable host id.
    pub chatgpt_host_id: Option<String>,
}

impl AiConfig {
    pub fn choice(&self, feature: Feature) -> &Choice {
        match feature {
            Feature::Transcribe => &self.transcribe,
            Feature::Chat => &self.chat,
        }
    }

    fn choice_mut(&mut self, feature: Feature) -> &mut Choice {
        match feature {
            Feature::Transcribe => &mut self.transcribe,
            Feature::Chat => &mut self.chat,
        }
    }

    /// Fills in `Choice::auto` for choices saved before it existed.
    pub fn note_former_defaults(&mut self) {
        for feature in [Feature::Transcribe, Feature::Chat] {
            let choice = self.choice_mut(feature);
            if choice.auto.is_none() {
                let id = choice.provider.as_deref().unwrap_or_default();
                choice.auto = Some(providers::was_default(id, &choice.model));
            }
        }
    }

    pub fn base_url(&self, preset: &Preset) -> String {
        self.base_urls
            .get(preset.id)
            .filter(|_| preset.url_editable())
            .cloned()
            .unwrap_or_else(|| preset.base_url.to_string())
    }
}

/// A typed-in address, tidied: `None` clears the override.
pub fn normalize_url(url: &str) -> Result<Option<String>, String> {
    let url = url.trim().trim_end_matches('/');
    if url.is_empty() {
        return Ok(None);
    }
    if !(url.starts_with("http://") || url.starts_with("https://"))
        || url.contains(char::is_whitespace)
    {
        return Err(crate::i18n::pick(
            "地址需要以 http:// 或 https:// 开头",
            "The address must start with http:// or https://.",
        )
        .into());
    }
    Ok(Some(url.to_string()))
}

fn preset(id: &str) -> Result<&'static Preset, String> {
    providers::find(id).ok_or_else(|| tr!("未知的服务：{id}", "Unknown service: {id}"))
}

/// Everything needed to call one provider, read out of state and the saved keys.
pub struct Target {
    pub preset: &'static Preset,
    pub base_url: String,
    pub key: Option<String>,
}

impl Target {
    pub fn resolve(state: &AppState, secrets: &Secrets, id: &str) -> Result<Self, String> {
        let preset = preset(id)?;
        let name = preset.name.get();
        let base_url = state.read(|d| d.ai.base_url(preset));
        if base_url.is_empty() {
            return Err(tr!(
                "还没有填写{name}服务的地址",
                "Enter an address for the {name} service first."
            ));
        }
        if preset.key == KeyPolicy::Account && !state.read(|d| d.ai.key_hints.contains_key(id)) {
            return Err(tr!(
                "还没有用 {name} 登录",
                "You're not signed in with your {name} yet."
            ));
        }
        let key = match preset.key {
            // Account tokens are put on by `ready` (they may need refreshing first).
            KeyPolicy::None | KeyPolicy::Account => None,
            _ => secrets.0.get(id)?,
        };
        if preset.key == KeyPolicy::Required && key.is_none() {
            return Err(tr!(
                "还没有填写 {name} 的 API Key",
                "Enter your {name} API key first."
            ));
        }
        Ok(Self {
            preset,
            base_url,
            key,
        })
    }

    /// Finishes what `resolve` can't do synchronously: a fresh account token.
    pub async fn ready(mut self, secrets: &Secrets) -> Result<Self, String> {
        if self.preset.key == KeyPolicy::Account {
            chatgpt::authorize(&mut self, secrets).await?;
        }
        Ok(self)
    }

    pub fn endpoint(&self) -> Endpoint<'_> {
        Endpoint {
            api: self.preset.api,
            base_url: &self.base_url,
            key: self.key.as_deref(),
            name: self.preset.name.get(),
            local: self.preset.local,
        }
    }
}

/// The service and model chosen under 「句子解释」, ready to call.
pub async fn chat_target(state: &AppState, secrets: &Secrets) -> Result<(Target, String), String> {
    let choice = state.read(|d| d.ai.choice(Feature::Chat).clone());
    let id = choice.provider.clone().ok_or(crate::i18n::pick(
        "还没有设置「句子解释」用的 AI 服务",
        "Choose an AI service for explanations first.",
    ))?;
    if choice.model.is_empty() {
        return Err(crate::i18n::pick(
            "还没有选择「句子解释」用的模型",
            "Choose a model for explanations first.",
        )
        .into());
    }
    let target = Target::resolve(state, secrets, &id)?.ready(secrets).await?;
    let model = current_model(state, &target, Feature::Chat, choice).await;
    Ok((target, model))
}

/// The chosen model, still offered: when the app picked it and the service has dropped it since,
/// today's suggestion takes its place (and is saved). Models the user picked are never swapped.
/// Looks at the list once per model and launch; without a list, the model stays as it is.
/// Pass the choice used to resolve the target. Reading settings again after
/// authorization could combine the previous provider with a newly picked model.
pub async fn current_model(
    state: &AppState,
    target: &Target,
    feature: Feature,
    choice: Choice,
) -> String {
    static CHECKED: Mutex<Vec<(&str, String)>> = Mutex::new(Vec::new());
    let seen = (target.preset.id, choice.model.clone());
    if choice.auto != Some(true) || CHECKED.lock().unwrap().contains(&seen) {
        return choice.model;
    }
    let endpoint = target.endpoint();
    let listing = tokio::time::timeout(LIST_WAIT, endpoint.list_models());
    let Ok(Ok(ids)) = listing.await else {
        return choice.model;
    };
    CHECKED.lock().unwrap().push(seen);
    let models = providers::filter_models(target.preset, feature, ids);
    let Some(model) = providers::successor(target.preset, feature, &choice.model, &models) else {
        return choice.model;
    };
    let saved = state.update(|d| {
        let now = d.ai.choice_mut(feature);
        // Unless the user chose something else meanwhile.
        if *now == choice {
            now.model = model.clone();
        }
    });
    if let Err(e) = saved {
        eprintln!("the new model wasn't saved: {e}");
    }
    model
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiOverview {
    presets: Vec<&'static Preset>,
    config: AiConfig,
}

#[tauri::command]
pub fn ai_get(state: State<AppState>) -> AiOverview {
    AiOverview {
        // Transcribing on this Mac is only offered where it runs well.
        presets: PRESETS
            .iter()
            .filter(|p| p.id != local::PROVIDER || local::models::supported())
            .collect(),
        config: state.read(|d| d.ai.clone()),
    }
}

#[tauri::command]
pub fn ai_choose(
    state: State<AppState>,
    feature: Feature,
    provider: Option<String>,
    model: String,
    auto: bool,
) -> Result<AiConfig, String> {
    if let Some(id) = &provider {
        if !preset(id)?.supports(feature) {
            return Err(crate::i18n::pick(
                "这个服务不支持该功能",
                "This service doesn't support that feature.",
            )
            .into());
        }
    }
    let model = model.trim().to_string();
    state.update(|d| {
        *d.ai.choice_mut(feature) = Choice {
            provider,
            model,
            auto: Some(auto),
        }
    })?;
    Ok(state.read(|d| d.ai.clone()))
}

#[tauri::command]
pub fn ai_set_base_url(
    state: State<AppState>,
    provider: String,
    url: String,
) -> Result<AiConfig, String> {
    let preset = preset(&provider)?;
    if !preset.url_editable() {
        let name = preset.name.get();
        return Err(tr!(
            "{name} 的地址不能修改",
            "The address of {name} can't be changed."
        ));
    }
    let url = normalize_url(&url)?.filter(|u| u != preset.base_url);
    state.update(|d| match url {
        Some(url) => drop(d.ai.base_urls.insert(provider, url)),
        None => drop(d.ai.base_urls.remove(&provider)),
    })?;
    Ok(state.read(|d| d.ai.clone()))
}

/// Saves (or with an empty key, deletes) a provider's key.
#[tauri::command]
pub fn ai_set_key(
    state: State<AppState>,
    secrets: State<Secrets>,
    provider: String,
    key: String,
) -> Result<AiConfig, String> {
    if matches!(preset(&provider)?.key, KeyPolicy::None | KeyPolicy::Account) {
        return Err(crate::i18n::pick(
            "这个服务不需要 API Key",
            "This service doesn't need an API key.",
        )
        .into());
    }
    let key = key.trim();
    if key.is_empty() {
        secrets.0.delete(&provider)?;
        state.update(|d| drop(d.ai.key_hints.remove(&provider)))?;
    } else {
        secrets.0.set(&provider, key)?;
        state.update(|d| drop(d.ai.key_hints.insert(provider, secrets::hint(key))))?;
    }
    Ok(state.read(|d| d.ai.clone()))
}

#[derive(Serialize)]
pub struct ModelList {
    models: Vec<String>,
    /// The one to suggest, always out of `models`.
    recommended: Option<String>,
}

/// Models a provider offers for a feature right now, from the provider itself.
#[tauri::command]
pub async fn ai_models(
    state: State<'_, AppState>,
    secrets: State<'_, Secrets>,
    provider: String,
    feature: Feature,
) -> Result<ModelList, String> {
    if provider == local::PROVIDER {
        let models = local::downloaded(&state);
        return Ok(ModelList {
            models: models.into_iter().map(String::from).collect(),
            recommended: None,
        });
    }
    let target = Target::resolve(&state, &secrets, &provider)?
        .ready(&secrets)
        .await?;
    let ids = target.endpoint().list_models().await?;
    let models = providers::filter_models(target.preset, feature, ids);
    Ok(ModelList {
        recommended: providers::recommend(target.preset, feature, &models),
        models,
    })
}

/// Opens the provider's API-key page in the default browser (fixed URLs only).
#[tauri::command]
pub fn ai_open_key_page(provider: String) -> Result<(), String> {
    let url = preset(&provider)?.key_url.ok_or(crate::i18n::pick(
        "这个服务没有 Key 页面",
        "This service has no API key page.",
    ))?;
    oauth::open_browser(url)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn urls_are_tidied_and_checked() {
        assert_eq!(
            normalize_url(" http://localhost:8080/v1/ ")
                .unwrap()
                .as_deref(),
            Some("http://localhost:8080/v1")
        );
        assert_eq!(normalize_url("  ").unwrap(), None);
        assert!(normalize_url("localhost:8080").is_err());
        assert!(normalize_url("https://a b").is_err());
    }

    #[test]
    fn base_url_falls_back_to_the_preset() {
        let mut cfg = AiConfig::default();
        let ollama = providers::find("ollama").unwrap();
        assert_eq!(cfg.base_url(ollama), "http://localhost:11434/v1");
        cfg.base_urls
            .insert("ollama".into(), "http://10.0.0.2:11434/v1".into());
        assert_eq!(cfg.base_url(ollama), "http://10.0.0.2:11434/v1");
    }

    #[test]
    fn fixed_cloud_services_ignore_an_address_override() {
        let mut cfg = AiConfig::default();
        for id in ["openai", "anthropic", "chatgpt"] {
            let preset = providers::find(id).unwrap();
            assert!(!preset.url_editable(), "{id}");
            cfg.base_urls
                .insert(id.into(), "https://elsewhere.example/v1".into());
            assert_eq!(cfg.base_url(preset), preset.base_url, "{id}");
        }
        assert!(providers::find("custom-chat").unwrap().url_editable());
        assert!(providers::find("ollama").unwrap().url_editable());
    }

    #[test]
    fn older_files_tell_the_apps_picks_from_the_users() {
        let auto = |chat: &str| {
            let mut cfg: AiConfig = serde_json::from_str(&format!(r#"{{"chat":{chat}}}"#)).unwrap();
            cfg.note_former_defaults();
            cfg.chat.auto
        };
        assert_eq!(
            auto(r#"{"provider":"openai","model":"gpt-5-mini"}"#),
            Some(true)
        );
        assert_eq!(
            auto(r#"{"provider":"openai","model":"gpt-6-luna"}"#),
            Some(false)
        );
        // Picked by hand since: stays the user's.
        assert_eq!(
            auto(r#"{"provider":"anthropic","model":"claude-haiku-5-5","auto":false}"#),
            Some(false)
        );
    }

    #[test]
    fn config_from_an_older_state_file_is_empty_not_an_error() {
        let cfg: AiConfig = serde_json::from_str(r#"{"chat":{"provider":"openai"}}"#).unwrap();
        assert_eq!(cfg.chat.provider.as_deref(), Some("openai"));
        assert_eq!(cfg.chat.model, "");
        assert_eq!(cfg.transcribe, Choice::default());
    }
}
