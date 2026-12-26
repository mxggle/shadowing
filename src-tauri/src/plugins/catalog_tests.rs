use super::*;

const LIST: &str = r#"{"version":1,"plugins":[
  {"id":"youtube","name":"YouTube 导入","author":"Shadowing","official":true,"description":"d",
   "imports":["YouTube"],"match":["https://*.youtube.com/watch?*","https://youtu.be/*"],
   "version":"0.3.0","minAppVersion":"0.9.0","permissions":{"network":["youtube.com"],"runs":"yt-dlp"},
   "packages":{"darwin-arm64":{"url":"https://e/y.zip","sha256":"a","size":10},"windows-x86_64":{"url":"https://e/yw.zip","sha256":"b","size":11}}},
  {"id":"podcast","name":"播客导入","author":"Shadowing","official":true,"description":"p",
   "match":["https://podcasts.apple.com/*","https://*/*.mp3*","https://*/*feed*"],
   "version":"0.1.0","minAppVersion":"0.23.0",
   "packages":{"darwin-arm64":{"url":"https://e/p.zip","sha256":"c","size":5}}},
  {"id":"other-feed","name":"Someone's feeds","author":"x","description":"o",
   "match":["https://*/*feed*"],"version":"1.0.0",
   "packages":{"darwin-arm64":{"url":"https://e/o.zip","sha256":"d","size":5}}},
  {"id":"windows-only","name":"W","version":"1.0.0","packages":{"windows-x86_64":{"url":"https://e/w.zip","sha256":"e","size":5}}}
]}"#;

fn ids(list: &[&Listed]) -> Vec<String> {
    list.iter().map(|p| p.id.clone()).collect()
}

#[test]
fn usable_here_and_with_this_app() {
    let list = parse(LIST).unwrap();
    assert_eq!(
        ids(&usable(&list, &["darwin-arm64"], "0.23.0")),
        ["youtube", "podcast", "other-feed"]
    );
    assert_eq!(
        ids(&usable(&list, &["darwin-arm64"], "0.22.0")),
        ["youtube", "other-feed"],
        "needs a newer app"
    );
    assert_eq!(
        ids(&usable(
            &list,
            &["windows-arm64", "windows-x86_64"],
            "0.23.0"
        )),
        ["youtube", "windows-only"]
    );
}

#[test]
fn offers_say_what_is_installed() {
    let list = parse(LIST).unwrap();
    let yt = &list.plugins[0];
    let o = yt.offer(&["windows-x86_64"], Some("0.2.1"));
    assert_eq!(
        (o.size, o.update, o.installed.as_deref()),
        (11, true, Some("0.2.1"))
    );
    let o = yt.offer(&["darwin-arm64"], Some("0.3.0"));
    assert_eq!((o.size, o.update), (10, false));
    assert!(!yt.offer(&["darwin-arm64"], None).update);
}

#[test]
fn suggests_a_plugin_for_a_link() {
    let list = parse(LIST).unwrap();
    let here = usable(&list, &["darwin-arm64"], "0.23.0");
    let none = |_: &str| None;
    let id = |url: &str, installed: &dyn Fn(&str) -> Option<String>| {
        suggest(&here, url, installed).map(|p| p.id.clone())
    };
    assert_eq!(id("https://youtu.be/x", &none).as_deref(), Some("youtube"));
    assert_eq!(
        id("https://podcasts.apple.com/jp/podcast/x/id1", &none).as_deref(),
        Some("podcast")
    );
    // Two take any site's feeds: the official one.
    assert_eq!(
        id("https://example.fm/feed/", &none).as_deref(),
        Some("podcast")
    );
    // A YouTube link with “feed” in it: the site's own plugin.
    assert_eq!(
        id("https://www.youtube.com/watch?v=feed", &none).as_deref(),
        Some("youtube")
    );
    assert_eq!(id("https://example.fm/about", &none), None);
    // Installed already: not again, unless the list has a newer version.
    let podcast_old = |p: &str| (p == "podcast").then(|| "0.0.9".to_string());
    let podcast_now = |p: &str| (p == "podcast").then(|| "0.1.0".to_string());
    assert_eq!(
        id("https://e.fm/a.mp3", &podcast_old).as_deref(),
        Some("podcast")
    );
    assert_eq!(id("https://e.fm/a.mp3", &podcast_now), None);
    assert_eq!(
        id("https://e.fm/feed", &podcast_now).as_deref(),
        Some("other-feed")
    );
}

#[test]
fn bad_lists() {
    assert!(parse("<html>").is_err());
    assert!(parse(r#"{"version":2,"plugins":[]}"#).is_err());
    assert!(parse(r#"{"version":1}"#).unwrap().plugins.is_empty());
}

#[test]
fn candidate_is_unlisted_even_if_added_to_an_index_by_mistake() {
    let mut list = parse(LIST).unwrap();
    list.plugins[0].id = "shadowing-scenes".into();
    assert!(usable(&list, &["darwin-arm64"], "99.0.0")
        .iter()
        .all(|p| p.id != "shadowing-scenes"));
}
