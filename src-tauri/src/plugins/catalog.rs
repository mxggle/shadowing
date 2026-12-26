//! The plugin list on the website (site/plugins.json, served at
//! shadowing.nihongo.day/plugins.json): what settings offers to install, and which
//! plugin to suggest when no installed one takes a pasted link. Every version's
//! zip is pinned by its SHA-256 in the list (get.rs checks it before unpacking).

use super::locales::{said, Locales};
use super::manifest::{matches, names_site, older, platforms, Permissions};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

// A review build must opt in at compile time. Release builds always use the public catalog.
pub const PREVIEW: bool =
    cfg!(debug_assertions) && option_env!("SHADOWING_PLUGIN_PREVIEW").is_some();
pub const URL: &str = if PREVIEW {
    "http://127.0.0.1:17734/plugins.json"
} else {
    "https://shadowing.nihongo.day/plugins.json"
};

#[derive(Debug, Deserialize)]
pub struct List {
    pub version: u32,
    #[serde(default)]
    pub plugins: Vec<Listed>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Listed {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub author: String,
    #[serde(default)]
    pub official: bool,
    #[serde(default)]
    pub description: String,
    /// Sites it imports from, for showing (“YouTube”).
    #[serde(default)]
    pub imports: Vec<String>,
    /// The link patterns of its importers (as in its manifest), for suggesting it.
    #[serde(default, rename = "match")]
    pub matches: Vec<String>,
    pub version: String,
    #[serde(default)]
    pub min_app_version: Option<String>,
    #[serde(default)]
    pub permissions: Permissions,
    #[serde(default)]
    pub packages: HashMap<String, Package>,
    /// Its texts in other languages (locales.rs).
    #[serde(default)]
    pub locales: Locales,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Package {
    pub url: String,
    pub sha256: String,
    pub size: u64,
}

/// A listed plugin as settings shows it.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Offer {
    pub id: String,
    pub name: String,
    pub author: String,
    pub official: bool,
    pub description: String,
    pub imports: Vec<String>,
    pub version: String,
    pub permissions: Permissions,
    /// Download size.
    pub size: u64,
    /// The version installed now, if any.
    pub installed: Option<String>,
    /// Listed in a newer version than the one installed.
    pub update: bool,
}

impl Listed {
    /// The package for this computer, best first (see `platforms`).
    pub fn package(&self, platforms: &[&str]) -> Option<&Package> {
        platforms.iter().find_map(|p| self.packages.get(*p))
    }

    pub fn offer(&self, platforms: &[&str], installed: Option<&str>) -> Offer {
        let say = |text: &String| said(text, &self.locales);
        Offer {
            id: self.id.clone(),
            name: say(&self.name),
            author: self.author.clone(),
            official: self.official,
            description: say(&self.description),
            imports: self.imports.iter().map(say).collect(),
            version: self.version.clone(),
            permissions: Permissions {
                runs: say(&self.permissions.runs),
                ..self.permissions.clone()
            },
            size: self.package(platforms).map(|p| p.size).unwrap_or(0),
            installed: installed.map(str::to_string),
            update: installed.is_some_and(|v| older(v, &self.version)),
        }
    }
}

pub fn parse(json: &str) -> Result<List, String> {
    let list: List = serde_json::from_str(json).map_err(|_| {
        crate::i18n::pick("插件列表看不懂", "Couldn't read the plugin list").to_string()
    })?;
    if list.version != 1 {
        return Err(crate::i18n::pick(
            "插件列表是给更新的应用的，请先更新 Shadowing",
            "The plugin list is for a newer app. Update Shadowing first.",
        )
        .into());
    }
    Ok(list)
}

/// The listed plugins this app can install here: a package for this computer, and
/// not needing a newer app.
pub fn usable<'a>(list: &'a List, platforms: &[&str], app: &str) -> Vec<&'a Listed> {
    list.plugins
        .iter()
        .filter(|p| p.id != "shadowing-scenes")
        .filter(|p| p.package(platforms).is_some())
        .filter(|p| {
            p.min_app_version
                .as_deref()
                .is_none_or(|min| !older(app, min))
        })
        .collect()
}

/// The plugin to suggest for a link no installed plugin takes: one not installed
/// (or installed in an older version) whose patterns take it; a pattern naming the
/// link's site before one taking any site, official plugins first.
pub fn suggest<'a>(
    usable: &[&'a Listed],
    url: &str,
    installed: &dyn Fn(&str) -> Option<String>,
) -> Option<&'a Listed> {
    let wanted = |p: &&&Listed| installed(&p.id).is_none_or(|v| older(&v, &p.version));
    let takes = |named: bool| {
        let mut hits: Vec<&&Listed> = usable
            .iter()
            .filter(wanted)
            .filter(|p| {
                p.matches
                    .iter()
                    .any(|m| names_site(m) == named && matches(m, url))
            })
            .collect();
        hits.sort_by_key(|p| !p.official);
        hits.first().map(|p| **p)
    };
    takes(true).or_else(|| takes(false))
}

/// The platforms this computer installs.
pub fn here() -> &'static [&'static str] {
    platforms()
}

#[cfg(test)]
#[path = "catalog_tests.rs"]
mod tests;
