//! iOS/Android stand-in for src/update.rs: apps there are updated by their store, so there is no
//! updater plugin and no app menu. The commands keep their names so the webview needs no change.

use tauri::AppHandle;

#[derive(Default)]
pub struct Pending(());

pub fn retitle_menu(_app: &AppHandle) {}

/// Never an update: the store installs new versions.
#[tauri::command]
pub async fn update_check() -> Result<Option<()>, String> {
    Ok(None)
}

#[tauri::command]
pub async fn update_install() -> Result<(), String> {
    Err("Updates come from the App Store on this device.".into())
}
