//! Installing from the plugin list (catalog.rs): settings' 浏览, and 安装并导入
//! when a pasted link needs a plugin. The list is read when settings or the
//! import sheet asks (kept 10 minutes); a zip is installed only when its size and
//! SHA-256 are the ones listed, then unpacked and copied in like a picked folder.

use super::catalog::{self, List, Offer};
use super::install::{copy_in, installable, plugin_folder};
use super::{list, os, root, scan, PluginInfo};
use crate::ai::http::client;
use crate::AppState;
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, State};

const KEEP: Duration = Duration::from_secs(600);

/// The list last read, and when.
#[derive(Default)]
pub struct Catalog(Mutex<Option<(Instant, Arc<List>)>>);

fn offline() -> String {
    crate::i18n::pick(
        "读不到插件列表，请检查网络后重试",
        "Couldn't load the plugin list. Check your network and try again.",
    )
    .into()
}

async fn read(cache: &Catalog, fresh: bool) -> Result<Arc<List>, String> {
    if !fresh {
        if let Some((at, list)) = cache.0.lock().unwrap().as_ref() {
            if at.elapsed() < KEEP {
                return Ok(list.clone());
            }
        }
    }
    let res = client()
        .get(catalog::URL)
        .send()
        .await
        .map_err(|_| offline())?;
    if !res.status().is_success() {
        return Err(offline());
    }
    let list = Arc::new(catalog::parse(&res.text().await.map_err(|_| offline())?)?);
    *cache.0.lock().unwrap() = Some((Instant::now(), list.clone()));
    Ok(list)
}

/// Installed plugins: id → version.
fn versions(state: &AppState) -> HashMap<String, String> {
    scan(&root(state))
        .into_iter()
        .filter_map(|(id, _, m)| Some((id, m.ok()?.version)))
        .collect()
}

fn app_version(app: &AppHandle) -> String {
    app.package_info().version.to_string()
}

/// 浏览: the listed plugins this computer can install, with what is installed.
#[tauri::command]
pub async fn plugins_catalog(
    app: AppHandle,
    state: State<'_, AppState>,
    cache: State<'_, Catalog>,
    fresh: bool,
) -> Result<Vec<Offer>, String> {
    let listed = read(&cache, fresh).await?;
    let installed = versions(&state);
    let here = catalog::here();
    Ok(catalog::usable(&listed, here, &app_version(&app))
        .into_iter()
        .map(|p| p.offer(here, installed.get(&p.id).map(String::as_str)))
        .collect())
}

/// A plugin that could import this link, when no installed one does (None when
/// the list can't be read: the sheet then just says no plugin takes it).
#[tauri::command]
pub async fn plugins_suggest(
    app: AppHandle,
    state: State<'_, AppState>,
    cache: State<'_, Catalog>,
    url: String,
    library_feed: Option<String>,
) -> Result<Option<Offer>, String> {
    if super::direct::Direct::parse(url.trim()).is_some() {
        return Ok(None);
    }
    let Ok(listed) = read(&cache, false).await else {
        return Ok(None);
    };
    let installed = versions(&state);
    let here = catalog::here();
    let usable = catalog::usable(&listed, here, &app_version(&app));
    let found =
        catalog::suggest(&usable, url.trim(), &|id| installed.get(id).cloned()).or_else(|| {
            // Some RSS URLs have no recognizable suffix or platform name.
            if installed.contains_key("podcast")
                || !super::verified_choice(url.trim(), library_feed.as_deref())
            {
                return None;
            }
            usable.iter().copied().find(|p| p.id == "podcast")
        });
    Ok(found.map(|p| p.offer(here, installed.get(&p.id).map(String::as_str))))
}

/// 安装 / 更新 / 安装并导入: downloads the listed zip, checks it, installs it.
#[tauri::command]
pub async fn plugins_install_listed(
    app: AppHandle,
    state: State<'_, AppState>,
    cache: State<'_, Catalog>,
    id: String,
) -> Result<Vec<PluginInfo>, String> {
    let listed = read(&cache, false).await?;
    let here = catalog::here();
    let usable = catalog::usable(&listed, here, &app_version(&app));
    let wanted = usable.iter().find(|p| p.id == id).ok_or(crate::i18n::pick(
        "插件列表里没有这个插件了",
        "This plugin is no longer in the list",
    ))?;
    let package = wanted.package(here).ok_or(offline())?.clone();

    let failed = || {
        crate::i18n::pick(
            "插件下载失败，请检查网络后重试",
            "Couldn't download the plugin. Check your network and try again.",
        )
        .to_string()
    };
    let res = client()
        .get(&package.url)
        .timeout(Duration::from_secs(600))
        .send()
        .await
        .map_err(|_| failed())?;
    if !res.status().is_success() {
        return Err(failed());
    }
    let bytes = res.bytes().await.map_err(|_| failed())?;
    let digest = format!("{:x}", Sha256::digest(&bytes));
    if bytes.len() as u64 != package.size || digest != package.sha256 {
        return Err(crate::i18n::pick(
            "下载的插件和列表里的不一样，没有安装",
            "The downloaded plugin doesn't match the list, so it wasn't installed",
        )
        .into());
    }

    let root = root(&state);
    let workspace = tempfile::tempdir().map_err(|e| e.to_string())?;
    let work = workspace.path();
    let zip = work.join("plugin.zip");
    fs::write(&zip, &bytes).map_err(|e| e.to_string())?;
    let unpacked = work.join("files");
    os::unzip(&zip, &unpacked)?;
    let folder = plugin_folder(unpacked);
    let manifest = installable(&folder)?;
    if manifest.id != id || manifest.version != wanted.version {
        return Err(crate::i18n::pick(
            "下载的插件和列表里的不一样，没有安装",
            "The downloaded plugin doesn't match the list, so it wasn't installed",
        )
        .into());
    }
    copy_in(&folder, &root, &manifest)?;
    Ok(list(&state))
}
