//! Import an explicitly chosen media file without invoking an external plugin.
//! Resolve is local. The confirmed job alone fetches bytes into its staging area.

use super::{accept, import::Resolved, names::safe_name, rpc};
use crate::{audio::decode::Decoder, discovery::http, i18n::pick, library};
use std::io::Write;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};
use url::Url;

pub(super) struct Direct {
    url: Url,
    title: String,
    suffix: String,
    video: bool,
}

impl Direct {
    pub(super) fn parse(url: &str) -> Option<Self> {
        if url
            .split_once('#')
            .is_some_and(|(_, fragment)| fragment.starts_with("episode="))
        {
            return None;
        }
        let url = http::checked_url(None, url.trim()).ok()?;
        let name = http::file_name(&url)?;
        let path = Path::new(&name);
        let video = library::is_video(path);
        if !video && !library::is_audio(path) {
            return None;
        }
        Some(Self {
            url,
            title: safe_name(path.file_stem()?.to_str()?),
            suffix: format!(".{}", path.extension()?.to_str()?.to_ascii_lowercase()),
            video,
        })
    }

    pub(super) fn resolve(&self) -> Resolved {
        Resolved {
            title: self.title.clone(),
            folder: Some(String::new()),
            ..Resolved::default()
        }
    }

    pub(super) fn download(
        &self,
        staging: &Path,
        cancel: &AtomicBool,
        progress: impl FnMut(u64, u64),
    ) -> Result<accept::Picked, String> {
        check_cancel(cancel)?;
        tauri::async_runtime::block_on(async {
            // Poll while waiting on DNS, redirects and a stalled body too.
            tokio::select! {
                biased;
                _ = async {
                    while !cancel.load(Ordering::Acquire) {
                        tokio::time::sleep(Duration::from_millis(100)).await;
                    }
                } => Err(rpc::CANCELLED.into()),
                result = async {
                    let response = http::open_media(&self.url).await.map_err(|code| {
                        let message = pick("无法打开此文件", "Can't open this file");
                        match code.strip_prefix("http_") {
                            Some(status) => format!("{message} (HTTP {status})"),
                            None => message.to_string(),
                        }
                    })?;
                    self.stage(response, staging, cancel, progress).await
                } => result,
            }
        })
    }

    async fn stage(
        &self,
        mut response: reqwest::Response,
        staging: &Path,
        cancel: &AtomicBool,
        mut progress: impl FnMut(u64, u64),
    ) -> Result<accept::Picked, String> {
        let limit = if self.video {
            accept::MAX_VIDEO
        } else {
            accept::MAX_AUDIO
        };
        let total = response.content_length().unwrap_or(0);
        let invalid = pick("无法解码此文件", "Can't decode this file");
        let incomplete = pick(
            "下载的文件不完整或已损坏，请重新下载",
            "The downloaded file is incomplete or damaged. Download it again.",
        );
        let too_large = || format!("{invalid} (> {} GiB)", limit >> 30);
        if total > limit {
            return Err(too_large());
        }
        let mime = response
            .headers()
            .get(reqwest::header::CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .unwrap_or_default()
            .split(';')
            .next()
            .unwrap_or_default()
            .trim()
            .to_ascii_lowercase();
        if response.status() != reqwest::StatusCode::OK
            || !(mime.is_empty()
                || mime.starts_with("audio/")
                || mime.starts_with("video/")
                || matches!(
                    mime.as_str(),
                    "application/octet-stream" | "binary/octet-stream" | "application/mp4"
                ))
        {
            return Err(invalid.into());
        }
        // Dropping this file removes partial data on every error or cancellation.
        let mut file = tempfile::Builder::new()
            .suffix(&self.suffix)
            .tempfile_in(staging)
            .map_err(|e| e.to_string())?;
        let mut done = 0;
        let mut last = Instant::now();
        progress(0, total);
        while let Some(chunk) = response.chunk().await.map_err(|_| incomplete)? {
            check_cancel(cancel)?;
            if chunk.len() as u64 > limit - done {
                return Err(too_large());
            }
            file.write_all(&chunk).map_err(|e| e.to_string())?;
            done += chunk.len() as u64;
            if last.elapsed() >= Duration::from_millis(100) {
                progress(done, total);
                last = Instant::now();
            }
        }
        check_cancel(cancel)?;
        if done == 0 || (total != 0 && done != total) {
            return Err(incomplete.into());
        }
        file.flush().map_err(|e| e.to_string())?;
        let made = accept::Made {
            path: file
                .path()
                .file_name()
                .and_then(|s| s.to_str())
                .ok_or(invalid)?
                .into(),
            kind: if self.video { "video" } else { "audio" }.into(),
            lang: None,
        };
        let picked = accept::pick(staging, &[made])?;
        // The player's probe decodes one packet, even for generic binary responses.
        Decoder::open(&picked.media)?;
        progress(done, total);
        check_cancel(cancel)?;
        file.into_temp_path()
            .keep()
            .map_err(|e| e.error.to_string())?;
        Ok(picked)
    }
}

fn check_cancel(cancel: &AtomicBool) -> Result<(), String> {
    if cancel.load(Ordering::Acquire) {
        Err(rpc::CANCELLED.into())
    } else {
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn resolves_decoded_file_names_locally_without_query_or_plugin() {
        let direct =
            Direct::parse("https://files.example.org/A+B%20%26%20%E6%97%A5%2EMP3?token=secret")
                .unwrap();
        let info = direct.resolve();
        assert_eq!(info.title, "A+B & 日");
        assert_eq!(info.folder.as_deref(), Some(""));
        assert!(info.plugin.is_empty() && info.via.is_empty());
        assert!(!direct.video);
        assert!(
            Direct::parse("https://files.example.org/a.%6D4v")
                .unwrap()
                .video
        );
        for suffix in library::AUDIO_EXTENSIONS
            .iter()
            .chain(library::VIDEO_EXTENSIONS)
        {
            assert!(Direct::parse(&format!("https://example.org/a.{suffix}")).is_some());
        }
        for url in [
            "https://example.org/download?filename=a.mp3",
            "https://example.org/file%252Emp3",
            "https://example.org/%2Fsecret.mp3",
            "https://example.org/file.mp3#episode=abc",
            "https://example.org/file.webm",
            "https://user:secret@example.org/file.mp3",
            "http://example.org/file.wav",
            "https://127.0.0.1/test.wav",
            "https://abc.local/test.mp4",
        ] {
            assert!(Direct::parse(url).is_none());
        }
    }

    fn response(mime: &str, bytes: Vec<u8>) -> reqwest::Response {
        tauri::http::Response::builder()
            .header("content-type", mime)
            .body(bytes)
            .unwrap()
            .into()
    }

    fn wav() -> Vec<u8> {
        let mut output = Cursor::new(Vec::new());
        let mut writer = hound::WavWriter::new(
            &mut output,
            hound::WavSpec {
                channels: 1,
                sample_rate: 16000,
                bits_per_sample: 16,
                sample_format: hound::SampleFormat::Int,
            },
        )
        .unwrap();
        for _ in 0..1600 {
            writer.write_sample(0_i16).unwrap();
        }
        writer.finalize().unwrap();
        output.into_inner()
    }

    #[tokio::test]
    async fn stages_only_decodable_media_and_discards_cancelled_files() {
        let dir = tempfile::tempdir().unwrap();
        let direct = Direct::parse("https://example.org/show.WAV").unwrap();
        let cancel = AtomicBool::new(false);
        for bad in [
            response("text/html", wav()),
            response("audio/wav", b"<html>error</html>".to_vec()),
            response("application/octet-stream", vec![]),
        ] {
            assert!(direct
                .stage(bad, dir.path(), &cancel, |_, _| {})
                .await
                .is_err());
        }
        let cancelled = direct
            .stage(response("audio/wav", wav()), dir.path(), &cancel, |_, _| {
                cancel.store(true, Ordering::Release)
            })
            .await;
        assert!(rpc::is_cancelled(&cancelled.err().unwrap()));
        assert_eq!(dir.path().read_dir().unwrap().count(), 0);
        cancel.store(false, Ordering::Release);
        let mut progress = Vec::new();
        let bytes = wav();
        let len = bytes.len() as u64;
        let picked = direct
            .stage(
                response("application/octet-stream", bytes.clone()),
                dir.path(),
                &cancel,
                |done, total| progress.push((done, total)),
            )
            .await
            .unwrap();
        assert_eq!(progress.last(), Some(&(len, len)));
        assert_eq!(std::fs::read(picked.media).unwrap(), bytes);
        assert!(picked.subtitle.is_none());
    }
}
