#[macro_use]
mod i18n;
mod ai;
mod anki;
mod audio;
mod bilingual;
mod book;
mod discovery;
mod explain;
mod feedback;
mod feedback_shots;
mod folders;
mod guide;
mod library;
mod local;
mod lrc;
mod media;
mod nowplaying;
mod phrase_search;
mod plugins;
mod practice;
mod proofread;
mod record;
mod reshape;
mod sections;
mod smoke;
mod speakers;
mod store;
mod subtitles;
mod support;
mod timing;
mod transcribe;
mod transcript;
mod translate;
mod update;

use library::FolderListing;
use serde::Serialize;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use store::{Persisted, Progress, Saver, Settings};
use tauri::{Manager, State};
use tauri_plugin_dialog::DialogExt;

pub struct AppState {
    state_path: PathBuf,
    data: Mutex<Persisted>,
    /// Bumped (under the `data` lock) by every change, so the saver can tell snapshots apart.
    version: AtomicU64,
    saver: Saver,
    /// Bundled sample clips (read-only), playable without choosing a folder.
    pub samples: Option<PathBuf>,
}

impl AppState {
    pub fn new(state_path: PathBuf, mut data: Persisted, samples: Option<PathBuf>) -> Self {
        folders::seed(&mut data);
        Self {
            saver: Saver::new(state_path.clone()),
            state_path,
            data: Mutex::new(data),
            version: AtomicU64::new(0),
            samples,
        }
    }

    /// The single approved folder (canonical). Media requests outside it are refused.
    pub fn root(&self) -> Option<PathBuf> {
        self.data.lock().unwrap().folder.clone()
    }

    /// Canonical path if it is inside the approved folder or the bundled samples.
    pub fn allowed(&self, path: &Path) -> Option<PathBuf> {
        [self.root(), self.samples.clone()]
            .into_iter()
            .flatten()
            .find_map(|root| library::resolve_inside(&root, path))
            .or_else(|| {
                if !path.starts_with(plugins::root(self)) {
                    return None;
                }
                let root = plugins::exercise_dir(self, "scenes").ok()?.join("scenes");
                let file = library::resolve_inside(&root, path)?;
                (file.parent() == Some(root.as_path()) && library::is_audio(&file)).then_some(file)
            })
    }

    /// A file whose sound the webview may use (play, transcribe, attach subtitles to):
    /// audio, or a video (its picture goes through `media://` instead, src/media.rs).
    pub fn audio(&self, path: &str) -> Result<PathBuf, String> {
        self.allowed(Path::new(path))
            .filter(|p| library::is_playable(p))
            .ok_or_else(|| i18n::pick("无法访问此文件", "Can't access this file").into())
    }

    /// Where state.json lives; transcripts and models sit beside it.
    pub fn data_dir(&self) -> PathBuf {
        self.state_path
            .parent()
            .map(PathBuf::from)
            .unwrap_or_default()
    }

    pub fn read<T>(&self, f: impl FnOnce(&Persisted) -> T) -> T {
        f(&self.data.lock().unwrap())
    }

    /// Changes the state and writes it to disk before returning (errors reach the caller).
    /// The write happens outside the state lock, so other commands aren't held up by the disk.
    pub fn update(&self, f: impl FnOnce(&mut Persisted)) -> Result<(), String> {
        let (version, snapshot) = self.change(f);
        self.saver
            .now(version, &snapshot)
            .map_err(|e| e.to_string())
    }

    /// For frequent small changes (playback progress): the state changes now, the
    /// file is written shortly after on a background thread.
    pub fn update_soon(&self, f: impl FnOnce(&mut Persisted)) {
        let (version, snapshot) = self.change(f);
        self.saver.later(version, snapshot);
    }

    /// Writes anything `update_soon` hasn't yet (on quit).
    pub fn flush(&self) {
        let (version, snapshot) = {
            let data = self.data.lock().unwrap();
            (self.version.load(Ordering::SeqCst), data.clone())
        };
        if let Err(e) = self.saver.now(version, &snapshot) {
            eprintln!("state.json not saved: {e}");
        }
    }

    fn change(&self, f: impl FnOnce(&mut Persisted)) -> (u64, Persisted) {
        let mut data = self.data.lock().unwrap();
        f(&mut data);
        (
            self.version.fetch_add(1, Ordering::SeqCst) + 1,
            data.clone(),
        )
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Snapshot {
    folder: Option<FolderListing>,
    /// Remembered folder that could not be opened (moved, unmounted).
    missing_folder: Option<String>,
    /// Folders to switch to (pinned, then recent), the open one among them.
    folders: Vec<folders::FolderEntry>,
    last_track: Option<String>,
    settings: Settings,
    progress: HashMap<String, Progress>,
    guide: guide::Guide,
    /// The interface language in use ("zh", "zh-Hant", "en", "ja" or "ko"), resolved from `settings.ui_language`.
    ui_lang: &'static str,
    /// Where videos' pictures are served from (src/media.rs).
    media_base: String,
}

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

// `async`: scanning a large or network folder must not freeze the window.
#[tauri::command(async)]
fn get_snapshot(state: State<AppState>, media: State<media::Server>) -> Snapshot {
    let data = state.data.lock().unwrap().clone();
    let (folder, missing_folder) = match &data.folder {
        Some(root) => match library::scan(root) {
            Ok(listing) => (Some(listing), None),
            Err(_) => (None, Some(root.to_string_lossy().into_owned())),
        },
        None => (None, None),
    };
    Snapshot {
        folder,
        missing_folder,
        folders: folders::list(&state),
        last_track: data.last_track,
        settings: data.settings,
        progress: data.progress,
        guide: data.guide,
        ui_lang: i18n::current(),
        media_base: media.base.clone(),
    }
}

/// Only a folder picked in the native dialog becomes the approved root (and joins
/// the folders to switch back to, src/folders.rs).
#[tauri::command]
async fn choose_folder(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
) -> Result<Option<folders::Opened>, String> {
    let Some(picked) = app.dialog().file().blocking_pick_folder() else {
        return Ok(None);
    };
    let path = picked.into_path().map_err(|e| e.to_string())?;
    let listing = library::scan(&path).map_err(|e| e.to_string())?;
    folders::enter(&state, listing).map(Some)
}

#[tauri::command(async)]
fn rescan_folder(state: State<AppState>) -> Result<Option<FolderListing>, String> {
    match state.root() {
        Some(root) => library::scan(&root).map(Some).map_err(|e| e.to_string()),
        None => Ok(None),
    }
}

#[tauri::command]
fn save_progress(
    state: State<AppState>,
    path: String,
    position: f64,
    duration: f64,
) -> Result<(), String> {
    if !position.is_finite() || !duration.is_finite() {
        return Ok(());
    }
    // Saved every couple of seconds while playing: never wait for the disk here.
    state.update_soon(|d| {
        d.progress.insert(
            path,
            Progress {
                position: position.max(0.0),
                duration: duration.max(0.0),
                updated_at: now_secs(),
            },
        );
    });
    Ok(())
}

#[tauri::command]
fn set_last_track(state: State<AppState>, path: Option<String>) -> Result<(), String> {
    state.update(|d| {
        let folder = d.folder.clone();
        folders::left_at(&mut d.folders, folder.as_deref(), path.clone());
        d.last_track = path;
    })
}

#[tauri::command]
fn save_settings(
    app: tauri::AppHandle,
    state: State<AppState>,
    settings: Settings,
) -> Result<(), String> {
    bilingual::set_split(settings.bilingual_split);
    if state.read(|d| d.settings.appearance) != settings.appearance {
        app.set_theme(settings.appearance.theme());
    }
    state.update(|d| d.settings = settings)
}

/// Splits bilingual subtitles into sentence and translation, or not; saved and used from the
/// next reading of a transcript on.
#[tauri::command]
fn set_bilingual_split(state: State<AppState>, split: bool) -> Result<(), String> {
    bilingual::set_split(split);
    state.update(|d| d.settings.bilingual_split = split)
}

/// Saves the interface language ("" for the system's, or "zh", "zh-Hant", "en", "ja", "ko") and returns the language now in use.
#[tauri::command]
fn set_ui_language(
    app: tauri::AppHandle,
    state: State<AppState>,
    language: String,
) -> Result<&'static str, String> {
    let lang = i18n::apply(&language);
    state.update(|d| d.settings.ui_language = language)?;
    update::retitle_menu(&app);
    Ok(lang)
}

/// Debug aid: lets the webview print to the terminal. Silent in release builds.
#[tauri::command]
fn log_line(line: String) {
    if cfg!(debug_assertions) {
        println!("[web] {line}");
    }
}

/// Writes what is only kept in memory (state.json soon-to-be-saved changes, the practice log):
/// on quit, and before an update installer takes over on Windows.
pub(crate) fn save_all(app: &tauri::AppHandle) {
    if let Some(state) = app.try_state::<AppState>() {
        state.flush();
    }
    if let Some(practice) = app.try_state::<std::sync::Arc<practice::Practice>>() {
        practice.flush();
    }
}

/// Where state.json, transcripts, models and recordings live. On Windows the local
/// app data folder, not the roaming one: models and recordings are large and belong
/// to this PC (the folder paths in state.json do too).
fn data_dir(path: &tauri::path::PathResolver<tauri::Wry>) -> tauri::Result<PathBuf> {
    if cfg!(windows) {
        path.app_local_data_dir()
    } else {
        path.app_data_dir()
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build());
    // The app menu (检查更新…, 新功能… and 发送反馈… under the app name) is a Mac convention; on Windows
    // it would be a menu bar inside the window, and Settings has both.
    #[cfg(target_os = "macos")]
    let builder = builder
        .menu(update::menu)
        .on_menu_event(|app, event| update::on_menu(app, event.id().as_ref()));
    builder
        .on_window_event(feedback_shots::on_window_event)
        .setup(|app| {
            let smoke_run = smoke::folder().is_some();
            let (state_path, data) = match smoke::folder() {
                Some(folder) => {
                    let path = smoke::state_path();
                    // Fresh every run: state.json and the transcripts saved beside it.
                    if let Some(dir) = path.parent() {
                        let _ = std::fs::remove_dir_all(dir);
                        if let Err(e) = smoke::install_plugin(dir, &folder) {
                            eprintln!("smoke plugin not installed: {e}");
                        }
                    }
                    let mut data = Persisted {
                        folder: Some(folder),
                        ..Default::default()
                    };
                    // The smoke checks expect the Chinese interface, whatever the Mac's language.
                    data.settings.ui_language = "zh".into();
                    (path, data)
                }
                None => {
                    // Debug builds may use another folder, e.g. to see the first-run onboarding.
                    let dir = std::env::var_os("SHADOWING_DATA_DIR")
                        .filter(|_| cfg!(debug_assertions))
                        .map(PathBuf::from);
                    let path = match dir {
                        Some(dir) => dir.join("state.json"),
                        None => data_dir(app.path())?.join("state.json"),
                    };
                    let data = Persisted::load(&path);
                    (path, data)
                }
            };
            i18n::apply(&data.settings.ui_language);
            app.set_theme(data.settings.appearance.theme());
            bilingual::set_split(data.settings.bilingual_split);
            update::retitle_menu(app.handle());
            if let Some(dir) = state_path.parent() {
                plugins::install::recover_all(&dir.join("plugins"));
            }
            app.manage(AppState::new(
                state_path,
                data,
                guide::samples_dir(app.handle()),
            ));
            // Smoke runs never touch the real saved keys.
            let store: Box<dyn ai::secrets::SecretStore> =
                match ai::secrets::open(&app.state::<AppState>().data_dir()) {
                    Ok(store) if !smoke_run => store,
                    Ok(_) => Box::new(ai::secrets::Memory::default()),
                    Err(e) => {
                        eprintln!("{e}; API keys will not be kept after quitting");
                        Box::new(ai::secrets::Memory::default())
                    }
                };
            app.manage(ai::secrets::Secrets(store));
            app.manage(transcribe::commands::Jobs::default());
            app.manage(local::Downloads::default());
            app.manage(proofread::Proofreading::default());
            app.manage(update::Pending::default());
            app.manage(plugins::import::Imports::default());
            app.manage(plugins::summarize::Summarizing::default());
            app.manage(plugins::install::Picked::default());
            app.manage(plugins::get::Catalog::default());
            let practice = std::sync::Arc::new(practice::Practice::open(
                &app.state::<AppState>().data_dir(),
            ));
            app.manage(practice.clone());
            let sink = std::sync::Arc::new(practice::Watch {
                inner: audio::TauriSink(app.handle().clone()),
                practice,
            });
            app.manage(audio::Player::new(sink));
            app.manage(phrase_search::Previews::default());
            app.manage(record::Recorder::default());
            app.manage(record::listen::Listener::default());
            // Videos' pictures for the webview: only videos it may play (src/media.rs).
            let handle = app.handle().clone();
            app.manage(media::start(move |path| {
                handle
                    .state::<AppState>()
                    .allowed(path)
                    .filter(|file| library::is_video(file))
            })?);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_snapshot,
            choose_folder,
            rescan_folder,
            folders::folders_list,
            folders::folder_open,
            folders::folder_pin,
            folders::folder_forget,
            save_progress,
            set_last_track,
            save_settings,
            set_ui_language,
            set_bilingual_split,
            log_line,
            guide::guide_save,
            discovery::catalog::discovery_catalog,
            discovery::discovery_read,
            discovery::discovery_cover,
            discovery::discovery_open,
            anki::anki_add,
            book::book_get,
            book::book_save,
            guide::sample_track,
            guide::scene_tracks,
            ai::ai_get,
            ai::ai_choose,
            ai::ai_set_base_url,
            ai::ai_set_key,
            ai::ai_models,
            ai::check::ai_test,
            ai::check::ai_detect_local,
            ai::openrouter::ai_sign_in_openrouter,
            ai::openrouter::ai_sign_in_cancel,
            ai::chatgpt::sign_in::ai_sign_in_chatgpt,
            ai::chatgpt::ai_sign_out_chatgpt,
            ai::ai_open_key_page,
            local::local_models,
            local::local_download,
            local::local_cancel_download,
            local::local_delete,
            transcribe::commands::transcribe_start,
            transcribe::commands::transcribe_cancel,
            transcribe::commands::transcribe_running,
            phrase_search::phrase_search,
            phrase_search::phrase_preview,
            phrase_search::phrase_stop,
            transcript::transcript_get,
            transcript::transcript_import,
            transcript::transcript_remove,
            transcript::transcript_edit,
            transcript::transcript_sections,
            reshape::transcript_split,
            reshape::transcript_merge,
            reshape::transcript_restore,
            proofread::transcript_proofread,
            proofread::transcript_proofread_cancel,
            explain::sentence_explain,
            explain::sentence_explanations,
            translate::translate_sentences,
            translate::translations_saved,
            practice::practice_ping,
            practice::practice_log,
            nowplaying::now_playing,
            update::update_check,
            update::update_install,
            feedback::feedback_diagnostics,
            feedback::feedback_send,
            feedback_shots::feedback_dropped,
            support::support_open,
            support::support_open_author_x,
            plugins::plugins_list,
            plugins::install::plugins_pick,
            plugins::install::plugins_install,
            plugins::get::plugins_catalog,
            plugins::get::plugins_suggest,
            plugins::get::plugins_install_listed,
            plugins::plugins_remove,
            plugins::plugins_set_enabled,
            plugins::annotate::plugins_annotate,
            plugins::summarize::plugins_summarize,
            plugins::summarize::plugins_summarize_cancel,
            plugins::summarize::plugins_summary,
            plugins::options::plugins_set_setting,
            plugins::import::import_clipboard,
            plugins::import::import_route,
            plugins::import::import_resolve,
            plugins::import::import_start,
            plugins::import::import_cancel,
            smoke::smoke_mode,
            smoke::smoke_window,
            smoke::smoke_finish,
            audio::commands::player_load,
            audio::commands::player_play,
            audio::commands::player_pause,
            audio::commands::player_toggle,
            audio::commands::player_seek,
            audio::commands::player_play_range,
            audio::commands::player_end_range,
            audio::commands::player_set_rate,
            audio::commands::player_set_loop,
            audio::commands::player_set_volume,
            audio::commands::player_unload,
            audio::commands::player_status,
            record::commands::record_begin,
            record::listen::listen_start,
            record::listen::listen_stop,
            record::commands::record_turn,
            record::commands::record_pause,
            record::commands::record_round,
            record::commands::record_cancel,
            record::commands::record_finish,
            record::commands::record_step,
            record::commands::record_readings,
            record::commands::record_delete_reading,
            record::commands::record_space,
            record::commands::record_clear_missing,
            record::commands::record_play_reading,
            record::commands::record_takes,
            record::commands::record_delete,
            record::commands::record_play,
            record::commands::record_pitch,
            record::commands::record_stop,
            record::commands::record_pause_clip
        ])
        .build(tauri::generate_context!())
        .expect("error while running tauri application")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                save_all(app);
            }
        });
}
