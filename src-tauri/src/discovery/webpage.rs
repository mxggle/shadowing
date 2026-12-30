// Read only metadata tags, without executing scripts or passing HTML to the WebView.
use super::{compact, http::HTML_LIMIT, image, Metadata};
use quick_xml::{events::Event, Reader};
use std::io::BufRead;
use url::Url;

pub(super) fn is_html(text: &str) -> bool {
    let prefix = text.trim_start_matches('\u{feff}').trim_start();
    ["<!doctype html", "<html", "<head"].iter().any(|tag| {
        prefix
            .get(..tag.len())
            .is_some_and(|s| s.eq_ignore_ascii_case(tag))
    })
}

// JavaScript and CSS can contain literal angle brackets and decoy metadata
// strings. Skip the raw text before asking the XML tokenizer for another tag.
fn skip_raw(reader: &mut Reader<&[u8]>, name: &str) {
    let bytes = *reader.get_ref();
    let count = bytes
        .iter()
        .enumerate()
        .find_map(|(i, b)| {
            if *b != b'<' || bytes.get(i + 1) != Some(&b'/') {
                return None;
            }
            let part = &bytes[i + 2..];
            (part
                .get(..name.len())
                .is_some_and(|s| s.eq_ignore_ascii_case(name.as_bytes()))
                && part
                    .get(name.len())
                    .is_some_and(|c| *c == b'>' || c.is_ascii_whitespace()))
            .then_some(i)
        })
        .unwrap_or(bytes.len());
    reader.stream().consume(count);
}

pub(super) fn read(text: &str, base: &str) -> Option<Metadata> {
    // YouTube emits Open Graph tags *after* the opening body tag for both
    // channels and playlists. Keep other sites scoped to the document head.
    let youtube = Url::parse(base).is_ok_and(|url| {
        matches!(
            url.domain(),
            Some("www.youtube.com" | "youtube.com" | "m.youtube.com")
        )
    });
    let text = &text[..text.floor_char_boundary(HTML_LIMIT)];
    let mut reader = Reader::from_str(text);
    reader.config_mut().check_end_names = false;
    reader.config_mut().allow_unmatched_ends = true;
    let mut data = Metadata::default();
    let mut title = false;
    let mut fallback = String::new();
    loop {
        match reader.read_event() {
            Ok(Event::Start(node) | Event::Empty(node)) => {
                let name = node.name();
                if !youtube && name.as_ref().eq_ignore_ascii_case("body") {
                    break;
                }
                if name.as_ref().eq_ignore_ascii_case("script")
                    || name.as_ref().eq_ignore_ascii_case("style")
                {
                    skip_raw(&mut reader, name.as_ref());
                    continue;
                }
                if name.as_ref().eq_ignore_ascii_case("title") {
                    title = true
                }
                if !name.as_ref().eq_ignore_ascii_case("meta") {
                    continue;
                }
                let (mut field, mut content) = (String::new(), String::new());
                for attr in node.html_attributes().flatten() {
                    let key = attr.key.as_ref();
                    let slot = if key.eq_ignore_ascii_case("property")
                        || key.eq_ignore_ascii_case("name")
                    {
                        &mut field
                    } else if key.eq_ignore_ascii_case("content") {
                        &mut content
                    } else {
                        continue;
                    };
                    if let Ok(v) = attr.normalized_value(quick_xml::XmlVersion::Implicit1_0) {
                        *slot = v.into_owned();
                    }
                }
                match field.to_ascii_lowercase().as_str() {
                    "og:image" | "og:image:url" | "twitter:image" if data.cover.is_none() => {
                        data.cover = image(base, &content)
                    }
                    "og:title" | "twitter:title" if data.title.is_empty() => {
                        data.title = compact(&content)
                    }
                    "og:site_name" | "author" if data.author.is_empty() => {
                        data.author = compact(&content)
                    }
                    _ => {}
                }
                if !data.author.is_empty() && !data.title.is_empty() && data.cover.is_some() {
                    break;
                }
            }
            Ok(Event::End(node)) => {
                if !youtube && node.name().as_ref().eq_ignore_ascii_case("head") {
                    break;
                }
                title = false;
            }
            Ok(Event::Text(s)) if title => fallback.push_str(&s),
            Ok(Event::GeneralRef(r)) if title => {
                let entity = format!("&{};", &*r);
                if let Ok(s) = quick_xml::escape::unescape(&entity) {
                    fallback.push_str(&s)
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    if data.title.is_empty() {
        data.title = compact(&fallback)
    }
    (!data.title.is_empty() || data.cover.is_some()).then_some(data)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn youtube_metadata_can_follow_scripts_and_body() {
        let html = r#"<html><head><script>if (a < b) { x = '<meta property="og:title" content="fake">'; }</SCRIPT>
            <style>.test::before {content: '<meta property="og:image" content="/fake">'}</style>
            </head><body><script>window.setup()</script><title>Page - YouTube</title>
            <meta property="og:title" content="Talk &amp; listen">
            <meta property="og:image" content="https://i.ytimg.com/vi/abc/hqdefault.jpg?a=1&amp;b=2">"#;
        let result = read(html, "https://www.youtube.com/@example").unwrap();
        assert_eq!(result.title, "Talk & listen");
        assert_eq!(
            result.cover.as_deref(),
            Some("https://i.ytimg.com/vi/abc/hqdefault.jpg?a=1&b=2")
        );
        assert!(read(html, "https://example.org").is_none());
    }

    #[test]
    fn html_prefix_detection_and_parsing_are_bounded() {
        assert!(is_html("\u{feff} \n<!doctype HTML>"));
        assert!(!is_html("<?xml version=\"1.0\"?><rss/>"));
        let late = format!("{}日<title>Late</title>", " ".repeat(HTML_LIMIT - 1));
        assert!(read(&late, "https://example.org").is_none());
    }
}
