//! 从文件夹安装…: the native folder picker, then 安装 in settings. The copy keeps
//! the `data/` of the version it replaces.

use super::manifest::{Manifest, Permissions};
use super::os;
use super::{list, root, PluginInfo};
use crate::AppState;
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;
use walkdir::WalkDir;

// Serialize mutations, including folder installs and verified catalog updates.
// The marker belongs to the installed folder, never a downloaded archive.
static CHANGE: Mutex<()> = Mutex::new(());
pub(super) fn disabled(dir: &Path) -> bool {
    dir.join(".disabled").try_exists().unwrap_or(true)
}

fn existing(root: &Path, id: &str) -> Result<PathBuf, String> {
    super::scan(root)
        .into_iter()
        .find(|(name, _, _)| name == id)
        .map(|(_, dir, _)| dir)
        .ok_or_else(|| {
            crate::i18n::pick("这个插件已经不在了", "This plugin is no longer installed")
                .to_string()
        })
}

pub(super) fn set_enabled(root: &Path, id: &str, enabled: bool) -> Result<(), String> {
    let _lock = CHANGE.lock().unwrap();
    let dir = existing(root, id)?;
    let marker = dir.join(".disabled");
    if enabled {
        let m = installable(&dir)?;
        if m.id != id || !m.contributes.usable() {
            return Err(super::manifest::unusable().into());
        }
        if disabled(&dir) {
            fs::remove_file(marker).map_err(|e| e.to_string())?;
        }
    } else if !disabled(&dir) {
        fs::File::create_new(marker).map_err(|e| e.to_string())?;
    }
    Ok(())
}

// On interruption the old folder still owns its data until commit. A leftover
// backup beside a new complete package is finished before scanning on startup.
fn recover(root: &Path, id: &str) -> Result<(), String> {
    let old = root.join(format!(".previous-{id}"));
    let target = root.join(id);
    // A crash between moving retained data and removing (or reinstalling)
    // the package leaves one valid target and one retained-data directory.
    if target.is_dir() && !target.join("data").exists() {
        transfer_data(&root.join(format!(".kept-{id}")), &target)?;
    }
    if !old.is_dir() {
        return Ok(());
    }
    if !target.exists() {
        return fs::rename(old, target).map_err(|e| e.to_string());
    }
    transfer_data(&old, &target)?;
    fs::remove_dir_all(old).map_err(|e| e.to_string())
}

fn transfer_data(from: &Path, to: &Path) -> Result<(), String> {
    let data = from.join("data");
    if data.try_exists().map_err(|e| e.to_string())? {
        if to.join("data").exists() || !data.symlink_metadata().is_ok_and(|m| m.is_dir()) {
            return Err(crate::i18n::pick(
                "无法安全迁移插件数据，请检查文件夹后重试。",
                "Cannot move plugin data safely",
            )
            .into());
        }
        fs::rename(data, to.join("data")).map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub(crate) fn recover_all(root: &Path) {
    let Ok(entries) = fs::read_dir(root) else {
        return;
    };
    for entry in entries.flatten() {
        let name = entry.file_name();
        let Some(id) = name.to_str().and_then(|s| {
            s.strip_prefix(".previous-")
                .or_else(|| s.strip_prefix(".kept-"))
        }) else {
            continue;
        };
        if (1..=40).contains(&id.len())
            && id.starts_with(|c: char| c.is_ascii_lowercase() || c.is_ascii_digit())
            && id
                .chars()
                .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
            && entry.file_type().is_ok_and(|f| f.is_dir())
        {
            if let Err(e) = recover(root, id) {
                eprintln!("[plugin {id}] {e}");
            }
        }
    }
}

/// Remove the package, preserving data independently of the installation.
/// Options are keyed by plugin id in state.json and are never discarded here.
pub(super) fn remove(root: &Path, id: &str) -> Result<(), String> {
    let _lock = CHANGE.lock().unwrap();
    let dir = existing(root, id)?;
    recover(root, id)?;
    let kept = root.join(format!(".kept-{id}"));
    fs::create_dir_all(&kept).map_err(|e| e.to_string())?;
    let trash = tempfile::Builder::new()
        .prefix(".remove-")
        .tempdir_in(root)
        .map_err(|e| e.to_string())?;
    let package = trash.path().join("package");
    // Move user data out before anything enters the disposable directory.
    transfer_data(&dir, &kept)?;
    if let Err(e) = fs::rename(&dir, &package) {
        transfer_data(&kept, &dir)?;
        return Err(e.to_string());
    }
    Ok(())
}

/// Copies a plugin folder into app data, keeping the `data/` of the version it replaces.
/// The source's own `data/` and hidden files (`.git`) are left behind.
pub fn copy_in(source: &Path, root: &Path, manifest: &Manifest) -> Result<(), String> {
    let _lock = CHANGE.lock().unwrap();
    let id = &manifest.id;
    let target = root.join(id);
    recover(root, id)?;
    let old = root.join(format!(".previous-{id}"));
    let kept = root.join(format!(".kept-{id}"));
    if source.canonicalize().ok() == target.canonicalize().ok() {
        return Err(crate::i18n::pick(
            "这个文件夹就是已安装的插件",
            "This folder is the installed plugin itself",
        )
        .into());
    }
    fs::create_dir_all(root).map_err(|e| e.to_string())?;
    if root
        .canonicalize()
        .map_err(|e| e.to_string())?
        .starts_with(source.canonicalize().map_err(|e| e.to_string())?)
    {
        return Err(crate::i18n::pick(
            "请选择单独的插件文件夹。",
            "Choose a separate plugin folder",
        )
        .into());
    }
    let stage = tempfile::Builder::new()
        .prefix(".install-")
        .tempdir_in(root)
        .map_err(|e| e.to_string())?;
    let staging = stage.path();
    let walk = WalkDir::new(source).min_depth(1).follow_links(false);
    let skip = |e: &walkdir::DirEntry| {
        let name = e.file_name().to_string_lossy();
        name.starts_with('.') || (e.depth() == 1 && name == "data")
    };
    for entry in walk.into_iter().filter_entry(|e| !skip(e)) {
        let entry = entry.map_err(|e| e.to_string())?;
        let rel = entry
            .path()
            .strip_prefix(source)
            .map_err(|e| e.to_string())?;
        let to = staging.join(rel);
        let kind = entry.file_type();
        if kind.is_dir() {
            fs::create_dir_all(&to).map_err(|e| e.to_string())?;
        } else if kind.is_file() {
            fs::copy(entry.path(), &to).map_err(|e| {
                tr!(
                    "复制插件文件失败：{e}",
                    "Couldn't copy the plugin's files: {e}"
                )
            })?;
            if manifest.exercise.is_none() {
                os::clear_download_mark(&to);
            }
        }
    }
    // Validate the actual copy, before touching an existing installation.
    let staged = installable(staging)?;
    if staged.id != *id
        || staged.version != manifest.version
        || staged.exercise.is_some() != manifest.exercise.is_some()
    {
        return Err(crate::i18n::pick(
            "复制时插件发生了变化，请重新选择文件夹。",
            "Plugin changed while copying. Choose the folder again.",
        )
        .into());
    }
    if let Some(plan) = staged.exercise.as_ref() {
        if super::scan(root).into_iter().any(|(name, _, m)| {
            name != *id
                && m.ok()
                    .and_then(|m| m.exercise)
                    .is_some_and(|p| p.kind() == plan.kind())
        }) {
            return Err(crate::i18n::pick(
                "已安装提供同一练习的插件，请先移除再安装。",
                "Remove the existing plugin for this exercise first.",
            )
            .into());
        }
    }
    if staged.exercise.is_none() {
        os::make_executable(&staging.join(staged.program_path()?)).map_err(|e| e.to_string())?;
    }
    let replacing = target.exists();
    if replacing {
        if disabled(&target) {
            fs::write(staging.join(".disabled"), []).map_err(|e| e.to_string())?;
        }
        fs::rename(&target, &old).map_err(|e| e.to_string())?;
    }
    if let Err(e) = fs::rename(staging, &target) {
        if replacing {
            recover(root, id)?;
        }
        return Err(e.to_string());
    }
    if let Err(e) = transfer_data(if replacing { &old } else { &kept }, &target) {
        fs::rename(&target, staging).map_err(|e| e.to_string())?;
        if replacing {
            recover(root, id)?;
        }
        return Err(e);
    }
    if replacing {
        let _ = fs::remove_dir_all(old);
    }
    Ok(())
}

/// The folder picked, or the one plugin folder inside it: picking the folder a plugin
/// sits in (its `dist/`, a download folder) is easy to do and means the same thing.
pub fn plugin_folder(picked: PathBuf) -> PathBuf {
    if picked.join("manifest.json").is_file() {
        return picked;
    }
    let inside: Vec<PathBuf> = fs::read_dir(&picked)
        .map(|entries| {
            entries
                .filter_map(Result::ok)
                .map(|e| e.path())
                .filter(|p| p.join("manifest.json").is_file())
                .collect()
        })
        .unwrap_or_default();
    match <[PathBuf; 1]>::try_from(inside) {
        Ok([one]) => one,
        Err(_) => picked,
    }
}

/// The folder picked in 从文件夹安装…, waiting for 安装 in settings. Only a folder
/// chosen in the native picker gets here, so the page can't name another one.
#[derive(Default)]
pub struct Picked(Mutex<Option<PathBuf>>);

/// What settings shows before 安装: what the plugin is and says it does.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Offer {
    name: String,
    version: String,
    author: String,
    description: String,
    permissions: Permissions,
    /// The version it replaces, when one is installed.
    replacing: Option<String>,
}

/// Reads a plugin folder that is about to be installed.
pub(super) fn installable(source: &Path) -> Result<Manifest, String> {
    let manifest = Manifest::read(source)?;
    if manifest.exercise.is_none() && !source.join(manifest.program_path()?).is_file() {
        return Err(crate::i18n::pick(
            "插件文件夹里没有它的程序，可能还没有构建",
            "The plugin folder doesn't contain its program. It may not have been built yet.",
        )
        .into());
    }
    Ok(manifest)
}

/// 从文件夹安装…: the native picker, then what the plugin is (null when cancelled).
/// Nothing is copied until `plugins_install`. (Not a native confirmation: an alert
/// shown as the picker closes sometimes answered itself.)
#[tauri::command]
pub async fn plugins_pick(
    app: AppHandle,
    state: State<'_, AppState>,
    picked: State<'_, Picked>,
) -> Result<Option<Offer>, String> {
    let Some(folder) = app
        .dialog()
        .file()
        .set_title(crate::i18n::pick(
            "选择插件文件夹（里面有 manifest.json）",
            "Choose a plugin folder (one with manifest.json)",
        ))
        .blocking_pick_folder()
    else {
        return Ok(None);
    };
    let source = plugin_folder(folder.into_path().map_err(|e| e.to_string())?);
    let manifest = installable(&source)?;
    let replacing = Manifest::read(&root(&state).join(&manifest.id))
        .ok()
        .map(|m| m.version);
    *picked.0.lock().unwrap() = Some(source);
    Ok(Some(Offer {
        name: manifest.name,
        version: manifest.version,
        author: manifest.author,
        description: manifest.description,
        permissions: manifest.permissions,
        replacing,
    }))
}

/// 安装 in settings: copies in the folder `plugins_pick` offered.
#[tauri::command(async)]
pub fn plugins_install(
    state: State<AppState>,
    picked: State<Picked>,
) -> Result<Vec<PluginInfo>, String> {
    let source = picked.0.lock().unwrap().take().ok_or(crate::i18n::pick(
        "请重新选择插件文件夹",
        "Choose the plugin folder again",
    ))?;
    let manifest = installable(&source)?;
    let root = root(&state);
    fs::create_dir_all(&root).map_err(|e| e.to_string())?;
    copy_in(&source, &root, &manifest)?;
    Ok(list(&state))
}

#[cfg(test)]
#[path = "install_tests.rs"]
mod tests;
