//! Portable exercise packages contribute bounded data, never webview code.
//! Player, microphone and file access stay in the host. No default plans.
use serde::{Deserialize, Serialize};
use std::{fs, path::Path};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase",
    deny_unknown_fields
)]
pub enum Exercise {
    Dialogue {
        prefer_speakers: bool,
        turn_pattern: Vec<u8>,
        learner: u8,
    },
    Pitch {
        min_coverage: f64,
        rules: Vec<Rule>,
    },
    Phrases {
        current: Order,
        batch_size: u8,
        page_size: u8,
        reveal: bool,
    },
    Scenes {
        lessons: Vec<String>,
    },
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Order {
    First,
    Last,
    Exclude,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Step {
    Opposite,
    Missed,
    Extra,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Rule {
    pub step: Step,
    pub strong: f64,
    pub weak: f64,
}

pub(super) fn invalid() -> String {
    crate::i18n::pick(
        "练习文件缺失或格式不正确，请重新安装插件。",
        "Missing or invalid exercise file. Reinstall the plugin.",
    )
    .into()
}

fn regular(path: &Path) -> bool {
    path.symlink_metadata()
        .is_ok_and(|m| m.is_file() && m.len() > 0)
}

impl Exercise {
    pub fn kind(&self) -> &'static str {
        match self {
            Self::Dialogue { .. } => "dialogue",
            Self::Pitch { .. } => "pitch",
            Self::Phrases { .. } => "phrases",
            Self::Scenes { .. } => "scenes",
        }
    }

    pub fn read(dir: &Path) -> Result<Self, String> {
        let file = dir.join("exercise.json");
        if !regular(&file) || file.metadata().map_err(|_| invalid())?.len() > 65536 {
            return Err(invalid());
        }
        let plan: Self = serde_json::from_slice(&fs::read(file).map_err(|_| invalid())?)
            .map_err(|_| invalid())?;
        let valid = match &plan {
            Self::Dialogue {
                turn_pattern,
                learner,
                ..
            } => {
                (2..=32).contains(&turn_pattern.len())
                    && *learner < 2
                    && turn_pattern.contains(&0)
                    && turn_pattern.contains(&1)
                    && turn_pattern.iter().all(|role| *role <= 1)
            }
            Self::Pitch {
                min_coverage,
                rules,
            } => {
                (0.0..=1.0).contains(min_coverage)
                    && (1..=16).contains(&rules.len())
                    && rules
                        .iter()
                        .all(|r| r.strong > r.weak && r.weak >= 0.0 && r.strong <= 24.0)
            }
            Self::Phrases {
                batch_size,
                page_size,
                ..
            } => (1..=20).contains(batch_size) && (1..=10).contains(page_size),
            Self::Scenes { lessons } => {
                let folder = dir.join("scenes");
                folder.symlink_metadata().is_ok_and(|m| m.is_dir())
                    && (1..=200).contains(&lessons.len())
                    && lessons
                        .iter()
                        .collect::<std::collections::HashSet<_>>()
                        .len()
                        == lessons.len()
                    && lessons.iter().all(|name| {
                        !name.is_empty()
                            && name.len() <= 175
                            && !name.starts_with('.')
                            && !name.contains(['/', '\\', ':'])
                            && ["mp3", "srt"]
                                .iter()
                                .all(|ext| regular(&folder.join(format!("{name}.{ext}"))))
                    })
            }
        };
        if !valid {
            return Err(invalid());
        }
        Ok(plan)
    }
}
