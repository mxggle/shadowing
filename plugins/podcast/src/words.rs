//! What this plugin says to the user (progress and errors), in the interface language the app
//! tells it in `initialize`. The Chinese text in the code is the key; `WORDS` has the others.
//! (The YouTube plugin has the same, with its own words.)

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
    ["读取节目", "讀取節目", "Reading the show", "番組を読み込み中", "프로그램을 읽는 중"],
    ["下载音频", "下載音訊", "Downloading the audio", "音声をダウンロード中", "오디오 다운로드 중"],
    ["下载视频", "下載影片", "Downloading the video", "動画をダウンロード中", "동영상 다운로드 중"],
    ["下载字幕", "下載字幕", "Downloading the transcript", "字幕をダウンロード中", "자막 다운로드 중"],
    ["链接打不开（找不到这个地址）", "連結打不開（找不到這個位址）", "The link doesn't open (nothing at this address)", "リンクを開けません（このアドレスは見つかりません）", "링크를 열 수 없습니다(이 주소를 찾을 수 없습니다)"],
    ["这个链接不让下载（可能要登录或已经过期）", "這個連結不允許下載（可能要登入或已經過期）", "This link can't be downloaded (it may need a sign-in or have expired)", "このリンクはダウンロードできません（ログインが必要か、期限が切れている可能性があります）", "이 링크는 받을 수 없습니다(로그인이 필요하거나 만료되었을 수 있습니다)"],
    ["连不上这个网站，请检查网络", "連不上這個網站，請檢查網路", "Couldn't reach this site. Check your network.", "このサイトに接続できません。ネットワークを確認してください", "이 사이트에 연결할 수 없습니다. 네트워크를 확인하세요"],
    ["下载失败", "下載失敗", "The download failed", "ダウンロードに失敗しました", "다운로드하지 못했습니다"],
    ["下载失败：{e}", "下載失敗：{e}", "The download failed: {e}", "ダウンロードに失敗しました：{e}", "다운로드하지 못했습니다: {e}"],
    ["这个链接打开的不是播客的 RSS", "這個連結打開的不是 Podcast 的 RSS", "This link isn't a podcast's RSS feed", "このリンクはポッドキャストの RSS ではありません", "이 링크는 팟캐스트 RSS가 아닙니다"],
    ["Apple Podcasts 没有给出这个节目的 RSS，可能已经下架或只在 Apple 上收听", "Apple Podcasts 沒有提供這個節目的 RSS，可能已經下架或只能在 Apple 上收聽", "Apple Podcasts gives no RSS feed for this show. It may have been removed, or be on Apple only.", "Apple Podcasts にこの番組の RSS がありません。配信が終わったか、Apple 限定の番組の可能性があります", "Apple Podcasts가 이 프로그램의 RSS를 제공하지 않습니다. 내려갔거나 Apple에서만 들을 수 있는 프로그램일 수 있습니다"],
    ["这个节目的 RSS 里没有可以下载的单集", "這個節目的 RSS 裡沒有可以下載的單集", "This show's RSS feed has no episodes to download", "この番組の RSS にはダウンロードできるエピソードがありません", "이 프로그램의 RSS에 받을 수 있는 에피소드가 없습니다"],
    ["在节目的 RSS 里找不到这一集，可能太旧或已经删除。可以粘贴节目的 RSS 地址，从列表里选", "在節目的 RSS 裡找不到這一集，可能太舊或已經刪除。可以貼上節目的 RSS 位址，從清單裡選", "This episode isn't in the show's RSS feed. It may be too old or removed. Paste the show's RSS address to pick from the list.", "番組の RSS にこのエピソードがありません。古すぎるか、削除された可能性があります。番組の RSS アドレスを貼り付けると、一覧から選べます", "프로그램의 RSS에서 이 에피소드를 찾을 수 없습니다. 너무 오래되었거나 삭제되었을 수 있습니다. 프로그램의 RSS 주소를 붙여 넣으면 목록에서 고를 수 있습니다"],
    ["这一集是 Ogg / Opus 格式，Shadowing 还放不了", "這一集是 Ogg / Opus 格式，Shadowing 還無法播放", "This episode is in Ogg / Opus format, which Shadowing can't play yet", "このエピソードは Ogg / Opus 形式で、Shadowing ではまだ再生できません", "이 에피소드는 Ogg / Opus 형식이라 Shadowing에서 아직 재생할 수 없습니다"],
    ["这不是一个网页链接", "這不是一個網頁連結", "This isn't a web link", "これはウェブのリンクではありません", "웹 링크가 아닙니다"],
    ["这个 Apple Podcasts 链接里没有节目编号", "這個 Apple Podcasts 連結裡沒有節目編號", "This Apple Podcasts link has no show number", "この Apple Podcasts のリンクには番組番号がありません", "이 Apple Podcasts 링크에는 프로그램 번호가 없습니다"],
    ["Apple Podcasts 的回答看不懂", "看不懂 Apple Podcasts 的回答", "Couldn't understand Apple Podcasts' answer", "Apple Podcasts の応答を読み取れませんでした", "Apple Podcasts의 응답을 이해할 수 없습니다"],
    ["节目的字幕文件看不懂", "看不懂節目的字幕檔案", "Couldn't read the show's transcript file", "番組の字幕ファイルを読み取れませんでした", "프로그램의 자막 파일을 읽을 수 없습니다"],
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
        let kept = ["已取消", "播客导入"];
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
