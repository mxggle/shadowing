//! What this plugin says to the user (progress and errors), in the interface language the app
//! tells it in `initialize`. The Chinese text in the code is the key; `WORDS` has the others.
//! (The podcast plugin has the same, with its own words.)

use std::sync::atomic::{AtomicUsize, Ordering};

/// Simplified Chinese (the key), Traditional Chinese, English, Japanese, Korean.
type Row = [&'static str; 5];

static LANG: AtomicUsize = AtomicUsize::new(0);

/// `None`: an app from before it said the language. One this plugin doesn't have gets English.
pub fn set(lang: Option<&str>) {
    LANG.store(column(lang), Ordering::Relaxed);
}

fn column(lang: Option<&str>) -> usize {
    match lang {
        None | Some("zh") => 0,
        Some("zh-Hant") => 1,
        Some("ja") => 3,
        Some("ko") => 4,
        Some(_) => 2,
    }
}

fn say_in(column: usize, zh: &'static str) -> &'static str {
    let row = WORDS.iter().find(|row| row[0] == zh);
    row.map_or(zh, |row| row[column])
}

/// The text in the interface language.
pub fn say(zh: &'static str) -> &'static str {
    say_in(LANG.load(Ordering::Relaxed), zh)
}

/// `say` with its {name} slots filled.
pub fn fill(zh: &'static str, slots: &[(&str, &str)]) -> String {
    let mut text = say(zh).to_string();
    for (name, value) in slots {
        text = text.replace(&format!("{{{name}}}"), value);
    }
    text
}

#[rustfmt::skip]
const WORDS: &[Row] = &[
    ["读取视频信息", "讀取影片資訊", "Reading the video's details", "動画の情報を読み込み中", "동영상 정보를 읽는 중"],
    ["开始下载", "開始下載", "Starting the download", "ダウンロードを開始", "다운로드 시작"],
    ["下载音频", "下載音訊", "Downloading the audio", "音声をダウンロード中", "오디오 다운로드 중"],
    ["下载画面", "下載畫面", "Downloading the picture", "映像をダウンロード中", "화면 다운로드 중"],
    ["下载声音", "下載聲音", "Downloading the sound", "音声をダウンロード中", "소리 다운로드 중"],
    ["合成视频", "合成影片", "Putting the video together", "動画を合成中", "동영상 합치는 중"],
    ["未命名", "未命名", "Untitled", "無題", "제목 없음"],
    ["YouTube 怀疑你现在的网络是机器人在用，拦下了这次读取（不是视频的问题）。开着 VPN 或代理的话，换个节点或关掉再试；没开的话，换成手机热点，或过几小时再试。", "YouTube 懷疑你現在的網路是機器人在用，擋下了這次讀取（不是影片的問題）。開著 VPN 或代理的話，換個節點或關掉再試；沒開的話，改用手機熱點，或過幾小時再試。", "YouTube thinks your network is being used by a bot and blocked this (nothing is wrong with the video). If you use a VPN or proxy, switch server or turn it off and try again. If not, try your phone's hotspot, or wait a few hours.", "YouTube が今のネットワークをボットの利用と疑い、読み込みを止めました（動画の問題ではありません）。VPN やプロキシを使っている場合は、サーバーを変えるかオフにしてもう一度お試しください。使っていない場合は、スマホのテザリングに切り替えるか、数時間後にお試しください。", "YouTube가 지금 네트워크를 봇이 쓰는 것으로 의심해 읽기를 막았습니다(동영상 문제가 아닙니다). VPN이나 프록시를 쓰고 있다면 서버를 바꾸거나 끄고 다시 시도하세요. 쓰지 않는다면 휴대폰 핫스팟으로 바꾸거나 몇 시간 뒤에 다시 시도하세요."],
    ["这个视频没有 m4a 音轨（应用放不了 Opus / WebM 格式），下载不了", "這部影片沒有 m4a 音軌（應用程式無法播放 Opus / WebM 格式），無法下載", "This video has no m4a audio track (the app can't play Opus / WebM), so it can't be downloaded", "この動画には m4a の音声がないため（アプリは Opus / WebM を再生できません）、ダウンロードできません", "이 동영상에는 m4a 오디오 트랙이 없어(앱은 Opus / WebM을 재생할 수 없습니다) 받을 수 없습니다"],
    ["yt-dlp 的回答看不懂", "看不懂 yt-dlp 的回答", "Couldn't understand yt-dlp's answer", "yt-dlp の応答を読み取れませんでした", "yt-dlp의 응답을 이해할 수 없습니다"],
    ["直播还没结束，不能下载", "直播還沒結束，無法下載", "This live stream hasn't ended yet, so it can't be downloaded", "ライブ配信が終わっていないため、ダウンロードできません", "라이브 방송이 아직 끝나지 않아 받을 수 없습니다"],
    ["这是私享视频，下载不了", "這是私人影片，無法下載", "This video is private, so it can't be downloaded", "非公開の動画のため、ダウンロードできません", "비공개 동영상이라 받을 수 없습니다"],
    ["这是频道会员才能看的视频，下载不了", "這是頻道會員才能看的影片，無法下載", "This video is for channel members only, so it can't be downloaded", "チャンネルメンバー限定の動画のため、ダウンロードできません", "채널 회원 전용 동영상이라 받을 수 없습니다"],
    ["这个视频有年龄限制，要登录才能看，暂时下载不了", "這部影片有年齡限制，要登入才能看，暫時無法下載", "This video is age-restricted and needs a sign-in, so it can't be downloaded for now", "年齢制限があり、ログインが必要な動画のため、今はダウンロードできません", "연령 제한이 있어 로그인해야 볼 수 있는 동영상이라 지금은 받을 수 없습니다"],
    ["这个视频在你所在的地区不能看", "這部影片在你所在的地區無法觀看", "This video isn't available in your region", "この動画はお住まいの地域では見られません", "이 동영상은 현재 지역에서 볼 수 없습니다"],
    ["视频不存在或已被删除", "影片不存在或已被刪除", "This video doesn't exist or was removed", "動画が存在しないか、削除されています", "동영상이 없거나 삭제되었습니다"],
    ["直播或首映还没结束，不能下载", "直播或首播還沒結束，無法下載", "This live stream or premiere hasn't ended yet, so it can't be downloaded", "ライブ配信またはプレミア公開が終わっていないため、ダウンロードできません", "라이브 방송이나 최초 공개가 아직 끝나지 않아 받을 수 없습니다"],
    ["请求太频繁，被 YouTube 暂时限制了，过一会儿再试", "請求太頻繁，被 YouTube 暫時限制了，過一會兒再試", "Too many requests: YouTube is limiting you for now. Try again in a while.", "アクセスが多すぎて、YouTube に一時的に制限されています。しばらくしてからお試しください", "요청이 너무 잦아 YouTube가 잠시 제한했습니다. 잠시 뒤에 다시 시도하세요"],
    ["YouTube 改版了，yt-dlp 需要更新。再试一次会先检查有没有新版本。", "YouTube 改版了，yt-dlp 需要更新。再試一次會先檢查有沒有新版本。", "YouTube has changed and yt-dlp needs an update. Trying again checks for a new version first.", "YouTube の仕様が変わり、yt-dlp の更新が必要です。もう一度試すと、先に新しいバージョンを確認します。", "YouTube가 바뀌어 yt-dlp를 업데이트해야 합니다. 다시 시도하면 먼저 새 버전이 있는지 확인합니다."],
    ["连不上 YouTube，请检查网络（或代理）", "連不上 YouTube，請檢查網路（或代理）", "Couldn't reach YouTube. Check your network (or proxy).", "YouTube に接続できません。ネットワーク（またはプロキシ）を確認してください", "YouTube에 연결할 수 없습니다. 네트워크(또는 프록시)를 확인하세요"],
    ["下载失败", "下載失敗", "The download failed", "ダウンロードに失敗しました", "다운로드하지 못했습니다"],
    ["yt-dlp 没有给这台电脑（{os} {arch}）的版本", "yt-dlp 沒有適用這台電腦（{os} {arch}）的版本", "yt-dlp has no version for this computer ({os} {arch})", "yt-dlp にはこのパソコン（{os} {arch}）用のバージョンがありません", "yt-dlp에 이 컴퓨터({os} {arch})용 버전이 없습니다"],
    ["检查 yt-dlp 的新版本", "檢查 yt-dlp 的新版本", "Checking for a new yt-dlp", "yt-dlp の新しいバージョンを確認中", "yt-dlp 새 버전 확인 중"],
    ["准备 yt-dlp", "準備 yt-dlp", "Getting yt-dlp ready", "yt-dlp を準備中", "yt-dlp 준비 중"],
    ["下载 yt-dlp 失败，请检查网络：{e}", "下載 yt-dlp 失敗，請檢查網路：{e}", "Couldn't download yt-dlp. Check your network: {e}", "yt-dlp をダウンロードできませんでした。ネットワークを確認してください：{e}", "yt-dlp를 받지 못했습니다. 네트워크를 확인하세요: {e}"],
    ["最新版本里没有 {os} 的 yt-dlp", "最新版本裡沒有 {os} 的 yt-dlp", "The latest yt-dlp has no {os} version", "最新バージョンに {os} 用の yt-dlp がありません", "최신 버전에 {os}용 yt-dlp가 없습니다"],
    ["最新版本没有校验值", "最新版本沒有校驗值", "The latest version has no checksum", "最新バージョンにチェックサムがありません", "최신 버전에 체크섬이 없습니다"],
    ["下载 yt-dlp {tag}（只需一次）", "下載 yt-dlp {tag}（只需一次）", "Downloading yt-dlp {tag} (just once)", "yt-dlp {tag} をダウンロード中（初回のみ）", "yt-dlp {tag} 다운로드 중(한 번만)"],
    ["解压 yt-dlp", "解壓縮 yt-dlp", "Unpacking yt-dlp", "yt-dlp を展開中", "yt-dlp 압축 푸는 중"],
    ["解压 yt-dlp 失败：{e}", "解壓縮 yt-dlp 失敗：{e}", "Couldn't unpack yt-dlp: {e}", "yt-dlp を展開できませんでした：{e}", "yt-dlp 압축을 풀지 못했습니다: {e}"],
    ["第一次启动 yt-dlp（{os} 会先检查一遍）", "第一次啟動 yt-dlp（{os} 會先檢查一遍）", "Starting yt-dlp for the first time ({os} checks it first)", "yt-dlp を初めて起動中（{os} が先に確認します）", "yt-dlp 첫 실행 중({os}이 먼저 검사합니다)"],
    ["QuickJS 没有这台电脑的版本", "QuickJS 沒有適用這台電腦的版本", "QuickJS has no version for this computer", "QuickJS にはこのパソコン用のバージョンがありません", "QuickJS에 이 컴퓨터용 버전이 없습니다"],
    ["下载 QuickJS（约 1 MB）", "下載 QuickJS（約 1 MB）", "Downloading QuickJS (about 1 MB)", "QuickJS をダウンロード中（約 1 MB）", "QuickJS 다운로드 중(약 1 MB)"],
    ["没有回应", "沒有回應", "No answer", "応答がありません", "응답이 없습니다"],
    ["下载的文件校验不对，已删除，请重试", "下載的檔案校驗不符，已刪除，請重試", "The downloaded file didn't match its checksum and was deleted. Try again.", "ダウンロードしたファイルが壊れていたため削除しました。もう一度お試しください", "받은 파일의 체크섬이 맞지 않아 삭제했습니다. 다시 시도하세요"],
    ["没有下载到画面和声音", "沒有下載到畫面和聲音", "The picture and sound didn't download", "映像と音声をダウンロードできませんでした", "화면과 소리를 받지 못했습니다"],
    ["下载的文件里没有画面", "下載的檔案裡沒有畫面", "The downloaded file has no picture", "ダウンロードしたファイルに映像がありません", "받은 파일에 화면이 없습니다"],
    ["下载的文件里没有声音", "下載的檔案裡沒有聲音", "The downloaded file has no sound", "ダウンロードしたファイルに音声がありません", "받은 파일에 소리가 없습니다"],
    ["合成视频失败：{e}", "合成影片失敗：{e}", "Couldn't put the video together: {e}", "動画を合成できませんでした：{e}", "동영상을 합치지 못했습니다: {e}"],
    ["视频文件看不懂（{what}）", "看不懂影片檔案（{what}）", "Couldn't read the video file ({what})", "動画ファイルを読み取れませんでした（{what}）", "동영상 파일을 읽을 수 없습니다({what})"],
    ["读不了视频文件：{e}", "讀不了影片檔案：{e}", "Couldn't read the video file: {e}", "動画ファイルを読み込めません：{e}", "동영상 파일을 읽을 수 없습니다: {e}"],
    ["无法运行 {program}：{e}", "無法執行 {program}：{e}", "Couldn't run {program}: {e}", "{program} を実行できません：{e}", "{program}을(를) 실행할 수 없습니다: {e}"],
];

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::Path;

    fn sources(dir: &Path, out: &mut String) {
        for entry in std::fs::read_dir(dir).unwrap() {
            let path = entry.unwrap().path();
            if path.is_dir() {
                sources(&path, out);
            } else if !path.ends_with("words.rs") && !path.ends_with("tests.rs") {
                let text = std::fs::read_to_string(&path).unwrap();
                let code = text.split("#[cfg(test)]\nmod tests {").next().unwrap();
                for line in code.lines().filter(|l| !l.trim_start().starts_with("//")) {
                    out.push_str(line);
                    out.push('\n');
                }
            }
        }
    }

    #[test]
    fn everything_it_says_is_in_every_language() {
        let mut code = String::new();
        sources(
            &Path::new(env!("CARGO_MANIFEST_DIR")).join("src"),
            &mut code,
        );
        let han = |s: &str| s.chars().any(|c| ('\u{4e00}'..='\u{9fff}').contains(&c));
        // Not shown: the app says "cancelled" itself, and knows the plugin's name.
        let kept = ["已取消", "YouTube 导入"];
        let said: Vec<&str> = code
            .lines()
            .flat_map(|line| line.split('"').skip(1).step_by(2))
            .filter(|s| han(s) && !kept.contains(s))
            .collect();
        for zh in &said {
            assert!(WORDS.iter().any(|row| row[0] == *zh), "no words for {zh}");
        }
        let slots = |s: &str| {
            let mut names: Vec<String> = s
                .split('{')
                .skip(1)
                .map(|p| p.split('}').next().unwrap().to_string())
                .collect();
            names.sort();
            names
        };
        for row in WORDS {
            assert!(said.contains(&row[0]), "no longer said: {}", row[0]);
            for text in row {
                assert!(!text.is_empty() && slots(text) == slots(row[0]), "{text}");
            }
        }
    }

    #[test]
    fn follows_the_app() {
        let zh = WORDS[0][0];
        assert_eq!(say_in(column(None), zh), zh);
        assert_eq!(say_in(column(Some("ja")), zh), WORDS[0][3]);
        assert_eq!(say_in(column(Some("fr")), zh), WORDS[0][2]);
        assert_eq!(
            fill(
                "无法运行 {program}：{e}",
                &[("program", "curl"), ("e", "x")]
            ),
            "无法运行 curl：x"
        );
    }
}
