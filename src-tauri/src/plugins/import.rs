//! 从链接导入: supported media files use the app's own downloader. Other links
//! can go through an importer. Both share the confirmation, queue and staging.
//! One link read and one download at a time; progress goes out as `import:status`.

use super::direct::Direct;
use super::job::Job;
use super::manifest::Importer;
use super::rpc::Process;
use super::{importer_for, Installed};
use crate::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, Manager, State};

/// What runs now, to cancel it. Reading a link (the confirmation sheet) and one
/// download can run side by side; more downloads wait in the page's queue.
#[derive(Default)]
pub struct Imports {
    resolving: Mutex<Option<Arc<AtomicBool>>>,
    downloading: Mutex<Option<Arc<AtomicBool>>>,
}

#[derive(Clone, Copy)]
enum Slot {
    Resolving,
    Downloading,
}

impl Imports {
    fn slot(&self, slot: Slot) -> &Mutex<Option<Arc<AtomicBool>>> {
        match slot {
            Slot::Resolving => &self.resolving,
            Slot::Downloading => &self.downloading,
        }
    }

    /// Takes the slot; `None` while something else holds it.
    fn claim(&self, slot: Slot) -> Option<Arc<AtomicBool>> {
        let mut held = self.slot(slot).lock().unwrap();
        if held.is_some() {
            return None;
        }
        let cancel = Arc::new(AtomicBool::new(false));
        *held = Some(cancel.clone());
        Some(cancel)
    }

    fn release(&self, slot: Slot) {
        *self.slot(slot).lock().unwrap() = None;
    }
}

#[derive(Clone, Serialize)]
#[serde(tag = "state", rename_all = "camelCase")]
pub enum Status {
    /// Finding out what the link is (the first time also fetching the plugin's tools).
    Resolving {
        message: String,
        done: u64,
        total: u64,
    },
    Downloading {
        title: String,
        message: String,
        done: u64,
        total: u64,
    },
    Done {
        title: String,
        path: String,
        subtitles: bool,
    },
    Failed {
        title: String,
        message: String,
    },
    Cancelled {
        title: String,
    },
}

#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubtitleTrack {
    pub lang: String,
    #[serde(default)]
    pub name: String,
}

#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VideoChoice {
    pub height: u32,
    #[serde(default)]
    pub size: Option<u64>,
}

/// One of the things a link names (an episode of a podcast).
#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Choice {
    pub url: String,
    pub title: String,
    #[serde(default)]
    pub duration: Option<f64>,
    /// `2026-12-09`.
    #[serde(default)]
    pub date: Option<String>,
}

/// What a link is, for the confirmation before downloading.
#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Resolved {
    pub title: String,
    #[serde(default)]
    pub duration: Option<f64>,
    #[serde(default)]
    pub uploader: Option<String>,
    /// The language spoken, when the site says.
    #[serde(default)]
    pub language: Option<String>,
    /// Subtitles people wrote (not automatic captions).
    #[serde(default)]
    pub subtitles: Vec<SubtitleTrack>,
    /// With the picture too: the heights it comes in, and about how big each download is.
    #[serde(default)]
    pub videos: Vec<VideoChoice>,
    /// About how big the sound alone is.
    #[serde(default)]
    pub audio_size: Option<u64>,
    /// The subfolder to suggest (a podcast's name); the importer's title when not given.
    #[serde(default)]
    pub folder: Option<String>,
    /// The link names many things (a podcast's feed): the others to choose from,
    /// newest first. Picking one reads its `url` like a pasted link.
    #[serde(default)]
    pub choices: Vec<Choice>,
    /// Which of `choices` this answer is about.
    #[serde(default)]
    pub chosen: Option<String>,
    /// Filled in by the app: the plugin's name and the importer's title.
    #[serde(default)]
    pub plugin: String,
    #[serde(default)]
    pub via: String,
}

fn no_plugin(url: &str) -> String {
    if url.contains("youtube.com") || url.contains("youtu.be") {
        crate::i18n::pick(
            "还没有能导入 YouTube 链接的插件。在 设置 → 插件 里安装 YouTube 导入插件。",
            "No plugin can import YouTube links yet. Install the YouTube import plugin in Settings → Plugins.",
        )
        .into()
    } else {
        crate::i18n::pick("没有能导入这个链接的插件", "No plugin can import this link").into()
    }
}

pub(super) enum Handler {
    Direct(Direct),
    Plugin(Box<(Installed, Importer)>),
}

impl Handler {
    // Check native support before even reading plugin manifests. A wildcard
    // for feeds or MP3s must never claim a supported standalone media file.
    fn find(state: &AppState, url: &str, feed: Option<&str>) -> Option<Self> {
        Direct::parse(url)
            .map(Self::Direct)
            .or_else(|| importer_for(state, url, feed).map(|pair| Self::Plugin(Box::new(pair))))
    }
}

/// Inspect local capabilities without starting a plugin, reading media, or
/// passing the link to any site. Resolve and start recheck at time of use.
#[tauri::command(async)]
pub fn import_route(
    state: State<AppState>,
    url: String,
    library_feed: Option<String>,
) -> &'static str {
    route(&state, url.trim(), library_feed.as_deref())
}

fn route(state: &AppState, url: &str, feed: Option<&str>) -> &'static str {
    match Handler::find(state, url, feed) {
        Some(Handler::Direct(_)) => "direct",
        Some(Handler::Plugin(_)) => "plugin",
        None => {
            let disabled = super::scan(&super::root(state))
                .into_iter()
                .any(|(id, dir, m)| {
                    super::install::disabled(&dir)
                        && m.is_ok_and(|m| {
                            m.importer_for(url).is_some()
                                || (id == "podcast" && super::verified_choice(url, feed))
                        })
                });
            if disabled {
                "disabled"
            } else {
                "unknown"
            }
        }
    }
}

/// Starts the plugin in its `data/` folder and says hello.
pub(super) fn open(
    app: &AppHandle,
    plugin: &Installed,
    cancel: &AtomicBool,
) -> Result<Process, String> {
    let data = plugin.data_dir();
    std::fs::create_dir_all(&data).map_err(|e| e.to_string())?;
    let mut process = Process::spawn(&plugin.program()?, &data)?;
    let params = json!({
        "protocol": super::manifest::PROTOCOL,
        "appVersion": app.package_info().version.to_string(),
        "dataDir": data,
        // The interface language ("zh", "zh-Hant", "en", "ja", "ko"), for what the plugin says.
        "language": crate::i18n::current(),
        // What this app can do with a plugin's answers; plugins check before using newer things.
        "capabilities": { "annotate": super::annotate::MARKS },
    });
    process.call("initialize", params, cancel, &mut |_, _| {})?;
    Ok(process)
}

/// `progress` notes as (message, done, total).
pub(super) fn progress_of(method: &str, params: &Value) -> Option<(String, u64, u64)> {
    if method == "log" {
        if cfg!(debug_assertions) {
            println!("[plugin log] {params}");
        }
        return None;
    }
    (method == "progress").then(|| {
        let text = params["message"].as_str().unwrap_or_default().to_string();
        let n = |key: &str| params[key].as_u64().unwrap_or(0);
        (text, n("done"), n("total"))
    })
}

/// Text on the clipboard when it looks like one web link (⌘V / Ctrl+V outside a text field).
#[tauri::command(async)]
pub fn import_clipboard() -> Option<String> {
    super::clipboard::link()
}

#[tauri::command(async)]
pub fn import_resolve(
    app: AppHandle,
    state: State<AppState>,
    imports: State<Imports>,
    url: String,
    library_feed: Option<String>,
) -> Result<Resolved, String> {
    let url = url.trim().to_string();
    let (plugin, importer) = match Handler::find(&state, &url, library_feed.as_deref()) {
        Some(Handler::Direct(media)) => return Ok(media.resolve()),
        Some(Handler::Plugin(pair)) => *pair,
        None => return Err(no_plugin(&url)),
    };
    let cancel = imports.claim(Slot::Resolving).ok_or(crate::i18n::pick(
        "正在读取另一个链接，请稍等",
        "Already reading another link. Wait a moment.",
    ))?;
    let result = (|| {
        let mut process = open(&app, &plugin, &cancel)?;
        let mut notify = |method: &str, params: &Value| {
            if let Some((message, done, total)) = progress_of(method, params) {
                let _ = app.emit(
                    "import:status",
                    Status::Resolving {
                        message,
                        done,
                        total,
                    },
                );
            }
        };
        let answer = process.call(
            "import/resolve",
            json!({ "url": url, "importer": importer.id }),
            &cancel,
            &mut notify,
        )?;
        let mut resolved: Resolved = serde_json::from_value(answer).map_err(|e| {
            tr!(
                "插件的回答看不懂：{e}",
                "Couldn't understand the plugin's answer: {e}"
            )
        })?;
        // A list to scroll, not a library: the newest few hundred are plenty.
        resolved.choices.truncate(300);
        resolved.plugin = plugin.manifest.name.clone();
        resolved.via = importer.title.clone();
        Ok(resolved)
    })();
    imports.release(Slot::Resolving);
    result
}

/// Downloads in the background; the outcome arrives as `import:status`.
/// `subtitles`: language of the subtitles to bring along, if any.
/// `video`: the picture too, at most this tall (a plugin that offered it in `videos`).
/// `folder`: subfolder of the open folder to put the audio in ("" = the folder itself).
#[tauri::command]
#[allow(clippy::too_many_arguments)] // a command: the webview names each one
pub fn import_start(
    app: AppHandle,
    state: State<AppState>,
    imports: State<Imports>,
    url: String,
    title: String,
    subtitles: Option<String>,
    folder: String,
    video: Option<u32>,
    library_feed: Option<String>,
) -> Result<(), String> {
    let root = state.root().ok_or(crate::i18n::pick(
        "请先打开一个文件夹，导入的音频会放在里面",
        "Open a folder first. Imported audio goes into it.",
    ))?;
    let url = url.trim().to_string();
    let handler =
        Handler::find(&state, &url, library_feed.as_deref()).ok_or_else(|| no_plugin(&url))?;
    let cancel = imports.claim(Slot::Downloading).ok_or(crate::i18n::pick(
        "正在下载另一个链接，请等它下载完",
        "Already downloading another link. Wait for it to finish.",
    ))?;
    let staging = super::root(&state)
        .join(".jobs")
        .join(format!("import-{}", crate::now_secs()));
    let job = Job {
        handler,
        url,
        title,
        subtitles,
        video,
        root,
        folder,
        staging,
        cancel,
    };
    let spawned = std::thread::Builder::new().name("import".into()).spawn({
        let app = app.clone();
        move || {
            let status = job.run(&app);
            app.state::<Imports>().release(Slot::Downloading);
            let _ = app.emit("import:status", status);
        }
    });
    if let Err(e) = spawned {
        imports.release(Slot::Downloading);
        return Err(e.to_string());
    }
    Ok(())
}

/// `what`: "resolve" (the link being read) or "download".
#[tauri::command]
pub fn import_cancel(imports: State<Imports>, what: String) {
    let slot = if what == "resolve" {
        Slot::Resolving
    } else {
        Slot::Downloading
    };
    if let Some(cancel) = imports.slot(slot).lock().unwrap().as_ref() {
        cancel.store(true, Ordering::Relaxed);
    }
}

#[cfg(test)]
mod routing_tests {
    use super::*;
    use std::fs;

    #[test]
    fn media_precedes_all_plugins_and_other_links_follow_the_manifest() {
        let dir = tempfile::tempdir().unwrap();
        let state = AppState::new(dir.path().join("state.json"), Default::default(), None);
        let audio = "https://radio.example.org/lesson.mp3?download=1";
        let video = "https://video.example.org/clip.mov";
        let page = "https://radio.example.org/program/123";
        let plain = "https://other.example.org/course";
        let check = |url| route(&state, url, None);
        assert_eq!(check(audio), "direct");
        assert_eq!(check(video), "direct");
        assert_eq!(check(page), "unknown");

        let plugin = super::super::root(&state).join("lesson");
        fs::create_dir_all(&plugin).unwrap();
        let manifest = json!({
            "id": "lesson", "name": "Lesson", "protocol": 1, "version": "1.0.0",
            "main": { (super::super::manifest::platform()): "run" },
            "contributes": {"importers": [{
                "id": "show", "title": "Show", "match": ["https://radio.example.org/*","https://*/*.mov"]
            }]}
        });
        fs::write(plugin.join("manifest.json"), manifest.to_string()).unwrap();
        fs::write(plugin.join("run"), []).unwrap();
        assert_eq!(check(audio), "direct");
        assert_eq!(check(video), "direct");
        assert_eq!(check(page), "plugin");
        assert_eq!(check(plain), "unknown");
        fs::write(plugin.join(".disabled"), []).unwrap();
        assert_eq!(check(page), "disabled");
        assert_eq!(check(audio), "direct");
    }
}
