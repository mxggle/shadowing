//! Tests for providers.rs.

use super::*;

fn ids(v: &[&str]) -> Vec<String> {
    v.iter().map(|s| s.to_string()).collect()
}

#[test]
fn presets_are_consistent() {
    for p in PRESETS {
        assert!(!p.features.is_empty(), "{}", p.id);
        for f in p.features {
            // Custom servers may name models anything: nothing to suggest.
            if p.base_url.is_empty() {
                assert!(p.lines(*f).is_empty());
            }
        }
        assert_eq!(p.local, p.key == KeyPolicy::None, "{}", p.id);
        assert!(
            p.base_url.is_empty() || !p.base_url.ends_with('/'),
            "{}",
            p.id
        );
    }
    let unique: std::collections::HashSet<_> = PRESETS.iter().map(|p| p.id).collect();
    assert_eq!(unique.len(), PRESETS.len());
}

#[test]
fn transcription_lists_keep_whisper_models() {
    let groq = find("groq").unwrap();
    let got = filter_models(
        groq,
        Feature::Transcribe,
        ids(&[
            "llama-3.3-70b",
            "whisper-large-v3-turbo",
            "whisper-large-v3",
        ]),
    );
    assert_eq!(got, ["whisper-large-v3", "whisper-large-v3-turbo"]);
    let custom = find("custom-transcribe").unwrap();
    assert_eq!(
        filter_models(custom, Feature::Transcribe, ids(&["parakeet"])),
        ["parakeet"]
    );
}

#[test]
fn chat_lists_drop_audio_image_and_embedding_models() {
    let openai = find("openai").unwrap();
    let got = filter_models(
        openai,
        Feature::Chat,
        ids(&[
            "gpt-5-mini",
            "whisper-1",
            "text-embedding-3-small",
            "gpt-4o-mini-transcribe",
            "gpt-live-1.2",
            "dall-e-3",
            "gpt-5",
            "tts-1",
        ]),
    );
    assert_eq!(got, ["gpt-5", "gpt-5-mini"]);
}

#[test]
fn gemini_ids_lose_their_prefix() {
    let gemini = find("gemini").unwrap();
    let got = filter_models(
        gemini,
        Feature::Chat,
        ids(&["models/gemini-3-flash", "models/gemini-3-flash"]),
    );
    assert_eq!(got, ["gemini-3-flash"]);
}

#[test]
fn suggests_the_newest_plain_model_of_the_line_from_the_list() {
    let pick = |id: &str, feature, list: &[&str]| recommend(find(id).unwrap(), feature, &ids(list));
    let openai = [
        "gpt-6-luna",
        "gpt-6-terra",
        "gpt-6.1-terra",
        "gpt-6.1-terra-pro",
        "gpt-6.2-sol",
    ];
    assert_eq!(
        pick("openai", Feature::Chat, &openai).unwrap(),
        "gpt-6.1-terra"
    );
    // Whatever comes next is picked up without an app update.
    assert_eq!(
        pick("openai", Feature::Chat, &["gpt-6.1-terra", "gpt-7-terra"]).unwrap(),
        "gpt-7-terra"
    );
    assert_eq!(
        pick("openai", Feature::Chat, &["gpt-6.2-sol", "gpt-6-luna"]).unwrap(),
        "gpt-6-luna"
    );
    let claude = [
        "claude-haiku-4-5-20251001",
        "claude-haiku-5-5",
        "claude-opus-5-6",
    ];
    assert_eq!(
        pick("anthropic", Feature::Chat, &claude).unwrap(),
        "claude-haiku-5-5"
    );
    assert_eq!(
        pick("anthropic", Feature::Chat, &claude[..1]).unwrap(),
        claude[0]
    );
    let groq = ["whisper-large-v3", "whisper-large-v3-turbo"];
    assert_eq!(pick("groq", Feature::Transcribe, &groq).unwrap(), groq[0]);
    assert_eq!(
        pick("openai", Feature::Transcribe, &["whisper-1"]).unwrap(),
        "whisper-1"
    );
    assert_eq!(pick("openai", Feature::Chat, &["something-new"]), None);
    assert_eq!(pick("gemini", Feature::Chat, &["gemini-3-flash"]), None);
}

#[test]
fn a_model_that_left_the_list_gets_a_successor() {
    let openai = find("openai").unwrap();
    let next = |model: &str, list: &[&str]| successor(openai, Feature::Chat, model, &ids(list));
    let list = ["gpt-6-luna", "gpt-6.1-terra"];
    assert_eq!(next("gpt-5-mini", &list).unwrap(), "gpt-6.1-terra");
    assert_eq!(next("gpt-6-luna", &list), None);
    assert_eq!(next("gpt-5-mini", &[]), None);
}
