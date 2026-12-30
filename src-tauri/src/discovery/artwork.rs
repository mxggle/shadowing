use super::http;
use sha2::{Digest, Sha256};
use std::{fs, path::Path, time::Duration};
use tauri::Manager;
use tokio::sync::Semaphore;

static REQUESTS: Semaphore = Semaphore::const_new(4);
const TTL: Duration = Duration::from_secs(7 * 86400);
const BUDGET: u64 = 64 * 1024 * 1024;

// Cache only the bounded raster data URI, never the URL or a page response.
// The on-disk cache is optional and stale entries work offline.
fn trim(dir: &Path) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    let mut files = Vec::new();
    let mut bytes = 0;
    for file in entries.flatten() {
        let path = file.path();
        if path.extension().is_none_or(|ext| ext != "cover") {
            continue;
        }
        if let Ok(meta) = file.metadata() {
            bytes += meta.len();
            files.push((meta.modified().ok(), meta.len(), path));
        }
    }
    files.sort_unstable();
    for (_, len, path) in files {
        if bytes <= BUDGET {
            break;
        }
        if fs::remove_file(path).is_ok() {
            bytes -= len;
        }
    }
}

pub(super) async fn load(app: &tauri::AppHandle, url: &str) -> Result<String, String> {
    let _permit = REQUESTS.acquire().await.map_err(|_| "busy")?;
    let Ok(base) = app.path().app_cache_dir() else {
        return http::cover(url).await;
    };
    let dir = base.join("library-covers");
    let path = dir.join(format!("{:x}.cover", Sha256::digest(url.as_bytes())));
    let mut stale = None;
    if let Ok(meta) = fs::metadata(&path) {
        if meta.len() <= 3 * 1024 * 1024 {
            if let Ok(data) = fs::read_to_string(&path) {
                if data.starts_with("data:image/") {
                    if meta
                        .modified()
                        .ok()
                        .and_then(|t| t.elapsed().ok())
                        .is_some_and(|age| age < TTL)
                    {
                        return Ok(data);
                    }
                    stale = Some(data);
                }
            }
        }
    }
    let result = match http::cover(url).await {
        Ok(data) => data,
        Err(error) => return stale.ok_or(error),
    };
    if fs::create_dir_all(&dir).is_ok() {
        if let Ok(file) = tempfile::NamedTempFile::new_in(&dir) {
            if fs::write(file.path(), &result).is_ok() && file.persist(path).is_ok() {
                trim(&dir);
            }
        }
    }
    Ok(result)
}
