//! 意见反馈 screenshots. The window (src/components/FeedbackShots.tsx) shrinks each image to PNG or
//! JPEG before sending (src/lib/screenshots.ts); this checks them again, as the endpoint does
//! (site/api/feedback.mjs, which stores them in the private feedback repository).
//!
//! Images dropped on the window reach the WebView only as paths (Tauri takes the drop). Reading a
//! path the WebView names would open any file, so the window event handler keeps the paths of the
//! last drop, and `feedback_dropped` reads only those, only images, only up to a size.

use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{DragDropEvent, Window, WindowEvent};

/// Same limits as src/lib/screenshots.ts and the endpoint.
pub const MAX_SHOTS: usize = 3;
const MAX_SHOT_BYTES: usize = 900_000;
/// A dropped file this big isn't a screenshot.
const MAX_DROPPED_BYTES: u64 = 40 * 1024 * 1024;

#[derive(Deserialize, Serialize, Debug, Clone, PartialEq)]
pub struct Shot {
    #[serde(rename = "type")]
    pub kind: String,
    /// Base64, no data: prefix.
    pub data: String,
}

/// Every shot is a PNG or JPEG that fits, or what went wrong (not shown to learners: the window
/// only sends what it made itself).
pub fn check(shots: &[Shot]) -> Result<(), String> {
    if shots.len() > MAX_SHOTS {
        return Err(format!("at most {MAX_SHOTS} screenshots"));
    }
    let max_len = MAX_SHOT_BYTES.div_ceil(3) * 4;
    for shot in shots {
        // The first bytes of each format, as base64: \x89PNG\r\n\x1a\n and \xff\xd8\xff.
        let magic = match shot.kind.as_str() {
            "image/png" => "iVBORw0KGgo",
            "image/jpeg" => "/9j/",
            other => return Err(format!("unsupported screenshot type: {other}")),
        };
        let b64 = shot
            .data
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"+/=".contains(&b));
        if !b64 || !shot.data.starts_with(magic) || shot.data.len() > max_len {
            return Err("bad screenshot".into());
        }
    }
    Ok(())
}

static DROPPED: Mutex<Vec<PathBuf>> = Mutex::new(Vec::new());

/// Remembers what was last dropped on the window.
pub fn on_window_event(_window: &Window, event: &WindowEvent) {
    if let WindowEvent::DragDrop(DragDropEvent::Drop { paths, .. }) = event {
        if let Ok(mut last) = DROPPED.lock() {
            *last = paths.clone();
        }
    }
}

fn is_image(path: &std::path::Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .is_some_and(|e| {
            matches!(
                e.as_str(),
                "png" | "jpg" | "jpeg" | "gif" | "webp" | "heic" | "heif" | "bmp" | "tif" | "tiff"
            )
        })
}

/// The bytes of an image that was just dropped on the window.
#[tauri::command(async)]
pub fn feedback_dropped(path: String) -> Result<tauri::ipc::Response, String> {
    let path = PathBuf::from(path);
    let dropped = DROPPED.lock().map(|d| d.contains(&path)).unwrap_or(false);
    if !dropped || !is_image(&path) {
        return Err("not a dropped image".into());
    }
    let meta = std::fs::metadata(&path).map_err(|e| e.to_string())?;
    if !meta.is_file() || meta.len() > MAX_DROPPED_BYTES {
        return Err("not a dropped image".into());
    }
    std::fs::read(&path)
        .map(tauri::ipc::Response::new)
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn shot(kind: &str, data: &str) -> Shot {
        Shot {
            kind: kind.into(),
            data: data.into(),
        }
    }

    #[test]
    fn takes_small_pngs_and_jpegs() {
        assert!(check(&[]).is_ok());
        assert!(check(&[
            shot("image/png", "iVBORw0KGgoAAAA="),
            shot("image/jpeg", "/9j/4AAQ")
        ])
        .is_ok());
    }

    #[test]
    fn refuses_the_rest() {
        let png = shot("image/png", "iVBORw0KGgo");
        assert!(check(&vec![png.clone(); MAX_SHOTS + 1]).is_err());
        assert!(check(&[shot("image/gif", "R0lGOD")]).is_err());
        assert!(
            check(&[shot("image/png", "/9j/4AAQ")]).is_err(),
            "a JPEG called PNG"
        );
        assert!(check(&[shot("image/png", "iVBORw0KGgo<script>")]).is_err());
        let big = format!("iVBORw0KGgo{}", "A".repeat(MAX_SHOT_BYTES * 4 / 3 + 8));
        assert!(check(&[shot("image/png", &big)]).is_err());
    }

    #[test]
    fn knows_images_by_extension() {
        assert!(is_image(std::path::Path::new(
            "/Users/a/Desktop/截屏 2026.PNG"
        )));
        assert!(is_image(std::path::Path::new("C:\\x\\shot.jpeg")));
        assert!(!is_image(std::path::Path::new("/etc/passwd")));
        assert!(!is_image(std::path::Path::new("/a/song.mp3")));
    }

    #[test]
    fn reads_only_what_was_dropped() {
        *DROPPED.lock().unwrap() = vec![];
        let file = std::env::temp_dir().join("shadowing-feedback-drop.png");
        std::fs::write(&file, b"\x89PNG").unwrap();
        let path = file.to_string_lossy().to_string();
        assert!(feedback_dropped(path.clone()).is_err());
        *DROPPED.lock().unwrap() = vec![file.clone()];
        assert!(feedback_dropped(path).is_ok());
        std::fs::remove_file(file).ok();
    }
}
