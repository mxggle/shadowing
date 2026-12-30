//! Plugins (docs/plugin-plan.md): folders in app data, each with a
//! `manifest.json` and either a program (rpc.rs) or a bounded plan (exercise.rs).
//! Extension points: 从链接导入 (import.rs, accept.rs), 标注 (annotate.rs) and
//! 总结 (summarize.rs, summary.rs: the plugin asks the app's AI service through the app);
//! a plugin's own options are in options.rs.
//! A plugin's lasting files live in `data/`, kept across updates and removal.
//! Installing: from the plugin list on the website (catalog.rs, get.rs), or the
//! native folder picker, then 安装 in settings (plugins_pick, plugins_install).

pub mod accept;
pub mod annotate;
pub mod catalog;
mod clipboard;
mod direct;
pub mod exercise;
pub mod get;
pub mod import;
pub mod install;
mod job;
mod locales;
pub mod manifest;
mod names;
pub mod options;
mod os;
pub mod rpc;
pub mod summarize;
pub mod summary;

use crate::AppState;
use manifest::{Importer, Manifest, Permissions};
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::State;
use walkdir::WalkDir;

/// Where plugins are installed (app data, beside state.json).
pub fn root(state: &AppState) -> PathBuf {
    state.data_dir().join("plugins")
}

pub struct Installed {
    pub dir: PathBuf,
    pub manifest: Manifest,
}

impl Installed {
    pub fn program(&self) -> Result<PathBuf, String> {
        Ok(self.dir.join(self.manifest.program_path()?))
    }

    /// The plugin's own folder for files it keeps (downloaded tools, caches).
    pub fn data_dir(&self) -> PathBuf {
        self.dir.join("data")
    }
}

/// Every plugin folder, with its manifest or why it can't be used.
pub(super) fn scan(root: &Path) -> Vec<(String, PathBuf, Result<Manifest, String>)> {
    let Ok(entries) = fs::read_dir(root) else {
        return Vec::new();
    };
    let mut found: Vec<_> = entries
        .filter_map(Result::ok)
        .filter(|e| e.file_type().is_ok_and(|t| t.is_dir()))
        .filter_map(|e| {
            let name = e.file_name().into_string().ok()?;
            (!name.starts_with('.')).then(|| (name, e.path()))
        })
        .map(|(name, dir)| {
            let manifest = install::installable(&dir).and_then(|m| {
                if m.id == name {
                    Ok(m)
                } else {
                    let id = &m.id;
                    Err(tr!(
                        "文件夹名和插件 id “{id}” 不一样",
                        "The folder name doesn't match the plugin ID “{id}”"
                    ))
                }
            });
            (name, dir, manifest)
        })
        .collect();
    found.sort_by(|a, b| a.0.cmp(&b.0));
    found
}

pub fn installed(state: &AppState) -> Vec<Installed> {
    scan(&root(state))
        .into_iter()
        .filter(|(_, dir, _)| !install::disabled(dir))
        .filter_map(|(_, dir, m)| m.ok().map(|manifest| Installed { dir, manifest }))
        .collect()
}

/// The installed plugin (and its importer) that takes this link: one whose pattern
/// names the link's site before one that takes any site (YouTube before 播客 for a
/// YouTube link, even when the podcast plugin's `https://*/*feed*` fits too).
pub fn importer_for(
    state: &AppState,
    url: &str,
    library_feed: Option<&str>,
) -> Option<(Installed, Importer)> {
    choose_importer(
        installed(state),
        url,
        library_feed,
        crate::discovery::verified_feed,
    )
}

fn choose_importer(
    plugins: Vec<Installed>,
    url: &str,
    library_feed: Option<&str>,
    verified: impl FnOnce(&str) -> bool,
) -> Option<(Installed, Importer)> {
    let mut any_site = None;
    let mut podcast = None;
    for p in plugins {
        let library_podcast = library_feed.is_some() && p.manifest.id == "podcast";
        if install::disabled(&p.dir) {
            continue;
        }
        match p.manifest.importer_for(url) {
            Some((importer, true)) => {
                let importer = importer.clone();
                return Some((p, importer));
            }
            Some((importer, false)) if any_site.is_none() => {
                let importer = importer.clone();
                any_site = Some((p, importer));
            }
            None if library_podcast => podcast = Some(p),
            _ => {}
        }
    }
    // A public RSS URL can be opaque. Only the Library may fall back to the
    // podcast importer, for the verified feed or its encoded episode link.
    any_site.or_else(|| {
        let plugin = podcast?;
        let feed = library_feed?;
        if feed.contains('#') || !is_feed_choice(url, feed) || !verified(feed) {
            return None;
        }
        let importer = plugin
            .manifest
            .contributes
            .importers
            .iter()
            .find(|i| i.id == "episode")?
            .clone();
        Some((plugin, importer))
    })
}

fn is_feed_choice(url: &str, feed: &str) -> bool {
    use shadowing_podcast::episode;
    url == feed
        || episode::split(url)
            .1
            .is_some_and(|guid| !guid.is_empty() && episode::choice_url(feed, &guid) == url)
}

fn verified_choice(url: &str, feed: Option<&str>) -> bool {
    feed.is_some_and(|base| {
        !base.contains('#') && is_feed_choice(url, base) && crate::discovery::verified_feed(base)
    })
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginInfo {
    disabled: bool,
    exercise: Option<exercise::Exercise>,
    id: String,
    name: String,
    version: String,
    author: String,
    description: String,
    /// What it can import from (“YouTube”).
    importers: Vec<String>,
    /// How it marks up sentences (标注: “日语注音”).
    annotators: Vec<String>,
    /// What it summarizes into (总结: “总结和思维导图”).
    summarizers: Vec<String>,
    /// Its own settings, with the value in use.
    settings: Vec<options::SettingInfo>,
    permissions: Permissions,
    /// Disk used, its downloaded tools included.
    bytes: u64,
    /// Why it can't be used (broken manifest, needs a newer app…).
    problem: Option<String>,
}

fn settings(state: &AppState, m: &Manifest) -> Vec<options::SettingInfo> {
    state.read(|s| {
        options::shown(
            &m.contributes.settings,
            s.plugins.get(&m.id).map(|p| &p.settings),
        )
    })
}

fn size(dir: &Path) -> u64 {
    WalkDir::new(dir)
        .into_iter()
        .filter_map(Result::ok)
        .filter_map(|e| e.metadata().ok())
        .filter(|m| m.is_file())
        .map(|m| m.len())
        .sum()
}

pub(super) fn list(state: &AppState) -> Vec<PluginInfo> {
    scan(&root(state))
        .into_iter()
        .map(|(id, dir, manifest)| {
            let bytes = size(&dir);
            match manifest {
                Ok(m) => PluginInfo {
                    disabled: install::disabled(&dir),
                    exercise: m.exercise.clone(),
                    problem: (!m.contributes.usable()).then(|| manifest::unusable().to_string()),
                    id,
                    importers: m
                        .contributes
                        .importers
                        .iter()
                        .map(|i| i.title.clone())
                        .collect(),
                    annotators: m
                        .contributes
                        .annotators
                        .iter()
                        .map(|a| a.title.clone())
                        .collect(),
                    summarizers: m
                        .contributes
                        .summarizers
                        .iter()
                        .map(|a| a.title.clone())
                        .collect(),
                    settings: settings(state, &m),
                    name: m.name,
                    version: m.version,
                    author: m.author,
                    description: m.description,
                    permissions: m.permissions,
                    bytes,
                },
                Err(problem) => PluginInfo {
                    disabled: true,
                    exercise: None,
                    name: id.clone(),
                    id,
                    version: String::new(),
                    author: String::new(),
                    description: String::new(),
                    importers: Vec::new(),
                    annotators: Vec::new(),
                    summarizers: Vec::new(),
                    settings: Vec::new(),
                    permissions: Permissions::default(),
                    bytes,
                    problem: Some(problem),
                },
            }
        })
        .collect()
}

#[tauri::command(async)]
pub fn plugins_list(state: State<AppState>) -> Vec<PluginInfo> {
    list(&state)
}

/// The same lifecycle applies to all plugins, including folder installations.
#[tauri::command(async)]
pub fn plugins_set_enabled(
    state: State<AppState>,
    id: String,
    enabled: bool,
) -> Result<Vec<PluginInfo>, String> {
    install::set_enabled(&root(&state), &id, enabled)?;
    Ok(list(&state))
}

#[tauri::command(async)]
pub fn plugins_remove(state: State<AppState>, id: String) -> Result<Vec<PluginInfo>, String> {
    install::remove(&root(&state), &id)?;
    Ok(list(&state))
}

/// Nothing is enumerated on the core audio path. Called only for an explicit
/// exercise operation, or for a file inside an installed exercise.
pub fn exercise_dir(state: &AppState, kind: &str) -> Result<PathBuf, String> {
    installed(state)
        .into_iter()
        .find(|p| {
            p.manifest
                .exercise
                .as_ref()
                .is_some_and(|e| e.kind() == kind)
        })
        .map(|p| p.dir)
        .ok_or_else(|| {
            crate::i18n::pick(
                "请先安装并启用这个插件。",
                "Install and enable this plugin first.",
            )
            .to_string()
        })
}

#[cfg(test)]
mod real_tests;

#[cfg(test)]
mod importer_tests {
    use super::*;

    const FEED: &str = "https://audio.example.org/SKq37?show=14";

    fn podcast(dir: &Path) -> Installed {
        Installed {
            dir: dir.into(),
            manifest: serde_json::from_str(include_str!("../../../plugins/podcast/manifest.json"))
                .unwrap(),
        }
    }

    #[test]
    fn library_routing_requires_the_exact_verified_feed_or_its_episode() {
        let dir = tempfile::tempdir().unwrap();
        let route = |url: &str, feed: Option<&str>, verified: bool| {
            choose_importer(vec![podcast(dir.path())], url, feed, |base| {
                verified && base == FEED
            })
            .map(|(_, importer)| importer.id)
        };
        assert_eq!(route(FEED, None, true), None);
        assert_eq!(route(FEED, Some(FEED), false), None);
        for url in [FEED, &format!("{FEED}#episode=id%3A%E6%97%A5-._~")] {
            assert_eq!(route(url, Some(FEED), true).as_deref(), Some("episode"));
        }
        for suffix in [
            "2",
            "&x=3",
            "#other",
            "#episode=",
            "#episode=%zz",
            "#episode=x#episode=y",
        ] {
            assert_eq!(route(&format!("{FEED}{suffix}"), Some(FEED), true), None);
        }
        fs::write(dir.path().join(".disabled"), []).unwrap();
        assert_eq!(route(FEED, Some(FEED), true), None);
    }

    #[test]
    fn library_routing_respects_existing_matchers_and_plugin_identity() {
        let dir = tempfile::tempdir().unwrap();
        let mut other = podcast(dir.path());
        other.manifest.id = "other".into();
        assert!(choose_importer(vec![other], FEED, Some(FEED), |_| true).is_none());
        let mut exact = podcast(dir.path());
        exact.manifest.id = "exact".into();
        exact.manifest.contributes.importers[0].matches = vec![FEED.into()];
        let mut base_only = podcast(dir.path());
        base_only.manifest.contributes.importers[0].matches = vec![FEED.into()];
        let choice = shadowing_podcast::episode::choice_url(FEED, "今日 #1");
        assert!(choose_importer(vec![base_only], &choice, Some(FEED), |_| true).is_some());
        let matched = choose_importer(
            vec![podcast(dir.path()), exact],
            FEED,
            Some(FEED),
            |_| panic!(),
        );
        assert_eq!(matched.unwrap().0.manifest.id, "exact");
    }
}
