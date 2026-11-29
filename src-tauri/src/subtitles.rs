//! SRT / WebVTT parsing into timed sentences. Both formats share the
//! `start --> end` cue line, so one forgiving line scanner reads either.
//! LRC files are read in lrc.rs; `decode` turns any of them into text.

use crate::bilingual;
use crate::transcript::{Sentence, Translations};
use chardetng::{EncodingDetector, Iso2022JpDetection, Utf8Detection};

/// Subtitle bytes as text: UTF-8 (with or without BOM), UTF-16 with a BOM, or the
/// older encoding the bytes look like (Shift_JIS, GBK, Big5, Windows-1252…).
pub fn decode(bytes: &[u8]) -> String {
    let unicode = if let Some(rest) = bytes.strip_prefix(&[0xEF, 0xBB, 0xBF]) {
        String::from_utf8(rest.to_vec()).ok()
    } else if let Some(rest) = bytes.strip_prefix(&[0xFF, 0xFE]) {
        utf16(rest, u16::from_le_bytes)
    } else if let Some(rest) = bytes.strip_prefix(&[0xFE, 0xFF]) {
        utf16(rest, u16::from_be_bytes)
    } else {
        String::from_utf8(bytes.to_vec()).ok()
    };
    unicode.unwrap_or_else(|| {
        let mut detector = EncodingDetector::new(Iso2022JpDetection::Allow);
        detector.feed(bytes, true);
        let encoding = detector.guess(None, Utf8Detection::Allow);
        encoding.decode_without_bom_handling(bytes).0.into_owned()
    })
}

fn utf16(bytes: &[u8], word: fn([u8; 2]) -> u16) -> Option<String> {
    let units: Vec<u16> = bytes.as_chunks::<2>().0.iter().map(|&c| word(c)).collect();
    String::from_utf16(&units).ok()
}

/// Cues sorted by start. Headers, NOTE/STYLE blocks and cue ids are skipped;
/// a missing blank line between cues is tolerated. In bilingual subtitles, only the
/// lines as said (see bilingual.rs).
#[cfg(test)]
pub fn parse(text: &str) -> Result<Vec<Sentence>, String> {
    parse_bilingual(text, true).map(|(sentences, _, _)| sentences)
}

/// The cues as `parse` reads them, and for bilingual subtitles each sentence's translation
/// (sentence text → its translation lines), and whether they are bilingual. Not `split`
/// (setting `bilingual_split` off), a bilingual cue stays one sentence in both its languages.
pub fn parse_bilingual(
    text: &str,
    split: bool,
) -> Result<(Vec<Sentence>, Translations, bool), String> {
    struct Cue {
        start: f64,
        end: f64,
        lines: Vec<String>,
    }
    let mut cues: Vec<Cue> = Vec::new();
    let mut in_cue = false;
    for line in text.lines() {
        if let Some((start, end)) = parse_timing(line) {
            // Without a blank line, the previous cue swallowed this cue's index.
            if let Some(last) = cues.last_mut() {
                let is_index = |l: &String| l.chars().all(|c| c.is_ascii_digit());
                if last.lines.last().is_some_and(is_index) {
                    last.lines.pop();
                }
            }
            cues.push(Cue {
                start,
                end: end.max(start),
                lines: Vec::new(),
            });
            in_cue = true;
        } else if line.trim().is_empty() {
            in_cue = false;
        } else if in_cue {
            let cleaned = clean_line(line);
            if !cleaned.is_empty() {
                cues.last_mut().unwrap().lines.push(cleaned);
            }
        }
    }

    let reader = bilingual::reader_script(crate::i18n::current());
    let other = bilingual::translation_script(
        &cues.iter().map(|c| c.lines.clone()).collect::<Vec<_>>(),
        reader,
    );
    let bilingual = other.is_some();
    let other = other.filter(|_| split);
    let mut out: Vec<Sentence> = Vec::new();
    let mut translations = Translations::new();
    for Cue { start, end, lines } in cues {
        let (said, theirs) = match other {
            Some(script) => bilingual::split(&lines, script),
            None => (lines, Vec::new()),
        };
        let text = join_lines(&said);
        if text.is_empty() {
            continue;
        }
        if !theirs.is_empty() {
            translations.insert(text.clone(), join_lines(&theirs));
        }
        // Auto-generated captions repeat a line across back-to-back cues.
        if let Some(last) = out.last_mut() {
            if last.text == text && start - last.end < 0.5 {
                last.end = last.end.max(end);
                continue;
            }
        }
        out.push(Sentence {
            start,
            end,
            text,
            speaker: None,
            unsure: Vec::new(),
            times: Vec::new(),
        });
    }
    out.sort_by(|a, b| a.start.total_cmp(&b.start));
    if out.is_empty() {
        return Err(
            crate::i18n::pick("文件里没有找到字幕", "No subtitles found in the file").into(),
        );
    }
    Ok((out, translations, bilingual))
}

fn parse_timing(line: &str) -> Option<(f64, f64)> {
    let (left, right) = line.split_once("-->")?;
    // VTT cue settings ("align:start …") follow the end time.
    let right = right.split_whitespace().next()?;
    Some((parse_time(left.trim())?, parse_time(right)?))
}

/// "01:02:03,450", "01:02:03.450" or "02:03.450" → seconds.
fn parse_time(s: &str) -> Option<f64> {
    let parts: Vec<&str> = s.split(':').collect();
    let (h, m, sec) = match parts.as_slice() {
        [h, m, s] => (h.parse::<u32>().ok()?, m.parse::<u32>().ok()?, *s),
        [m, s] => (0, m.parse::<u32>().ok()?, *s),
        _ => return None,
    };
    let sec: f64 = sec.replace(',', ".").parse().ok()?;
    let t = f64::from(h) * 3600.0 + f64::from(m) * 60.0 + sec;
    t.is_finite().then_some(t)
}

/// Drops markup (`<i>`, `<v Name>`, `<00:01.000>`, `{\an8}`) and decodes entities.
pub(crate) fn clean_line(line: &str) -> String {
    let mut out = String::with_capacity(line.len());
    let mut chars = line.chars().peekable();
    while let Some(c) = chars.next() {
        let close = match c {
            '<' => '>',
            '{' if chars.peek() == Some(&'\\') => '}',
            _ => {
                out.push(c);
                continue;
            }
        };
        for skipped in chars.by_ref() {
            if skipped == close {
                break;
            }
        }
    }
    out.replace("&nbsp;", " ")
        .replace("&lrm;", "")
        .replace("&rlm;", "")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&amp;", "&")
        .trim()
        .to_string()
}

/// Joins wrapped lines: a space between words, nothing between CJK characters.
pub(crate) fn join_lines(lines: &[String]) -> String {
    let mut out = String::new();
    for line in lines {
        let glue = match (out.chars().last(), line.chars().next()) {
            (Some(a), Some(b)) => !(is_cjk(a) && is_cjk(b)),
            _ => false,
        };
        if glue {
            out.push(' ');
        }
        out.push_str(line);
    }
    out
}

pub(crate) fn is_cjk(c: char) -> bool {
    matches!(c as u32,
        0x3000..=0x30FF     // CJK punctuation, hiragana, katakana
        | 0x3400..=0x4DBF   // CJK extension A
        | 0x4E00..=0x9FFF   // CJK unified ideographs
        | 0xF900..=0xFAFF   // compatibility ideographs
        | 0xFF00..=0xFFEF) // full-width forms
}

#[cfg(test)]
mod tests {
    use super::*;

    fn texts(s: &[Sentence]) -> Vec<&str> {
        s.iter().map(|s| s.text.as_str()).collect()
    }

    #[test]
    fn srt_with_crlf_tags_and_wrapped_lines() {
        let srt = "1\r\n00:00:01,000 --> 00:00:03,500\r\n<i>Hello</i>\r\nthere.\r\n\r\n\
                   2\r\n00:00:04,000 --> 00:00:06,250\r\n今日は\r\nいい天気ですね。\r\n";
        let s = parse(srt).unwrap();
        assert_eq!(texts(&s), ["Hello there.", "今日はいい天気ですね。"]);
        assert_eq!((s[0].start, s[0].end), (1.0, 3.5));
        assert_eq!((s[1].start, s[1].end), (4.0, 6.25));
    }

    #[test]
    fn vtt_header_notes_ids_settings_and_markup() {
        let vtt = "WEBVTT - lesson\n\nNOTE written by hand\n\nSTYLE\n::cue { color: red }\n\n\
                   intro\n00:01.000 --> 00:02.500 align:start position:10%\n<v Ken>Fish &amp; chips</v>\n\n\
                   01:00:00.000 --> 01:00:01.000\n<00:00:00.100><c>karaoke</c> {\\an8}words\n";
        let s = parse(vtt).unwrap();
        assert_eq!(texts(&s), ["Fish & chips", "karaoke words"]);
        assert_eq!((s[0].start, s[0].end), (1.0, 2.5));
        assert_eq!(s[1].start, 3600.0);
    }

    #[test]
    fn tolerates_missing_blank_lines_and_sorts() {
        let srt =
            "2\n00:00:05,000 --> 00:00:06,000\nsecond\n1\n00:00:01,000 --> 00:00:02,000\nfirst\n";
        assert_eq!(texts(&parse(srt).unwrap()), ["first", "second"]);
    }

    #[test]
    fn merges_repeated_rolling_captions() {
        let vtt = "WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nsame\n\n00:00:02.010 --> 00:00:03.000\nsame\n";
        let s = parse(vtt).unwrap();
        assert_eq!(s.len(), 1);
        assert_eq!(s[0].end, 3.0);
    }

    #[test]
    fn bilingual_cues_keep_the_translation_apart() {
        let srt = "1\n00:00:01,000 --> 00:00:02,000\n今日は暑いね\n今天好热啊\n\n\
                   2\n00:00:03,000 --> 00:00:04,000\nそうだね\n是啊\n";
        let (s, tr, bilingual) = parse_bilingual(srt, true).unwrap();
        assert_eq!(texts(&s), ["今日は暑いね", "そうだね"]);
        assert_eq!(tr.get("そうだね").map(String::as_str), Some("是啊"));
        assert!(bilingual);
    }

    #[test]
    fn bilingual_cues_read_together_when_not_split() {
        // Chinese first, as in the file: one sentence per cue, as before 0.21.
        let srt = "1\n00:00:01,000 --> 00:00:02,000\n今天好热啊\n今日は暑いね\n\n\
                   2\n00:00:03,000 --> 00:00:04,000\n是啊\nそうだね\n";
        let (s, tr, bilingual) = parse_bilingual(srt, false).unwrap();
        assert_eq!(texts(&s), ["今天好热啊今日は暑いね", "是啊そうだね"]);
        assert!(tr.is_empty());
        assert!(bilingual);
        let (_, _, one_language) =
            parse_bilingual("1\n00:00:01,000 --> 00:00:02,000\nHello\n", false).unwrap();
        assert!(!one_language);
    }

    #[test]
    fn empty_or_garbage_is_an_error() {
        assert!(parse("WEBVTT\n\n").is_err());
        assert!(parse("not a subtitle at all").is_err());
    }

    #[test]
    fn decodes_bom_variants() {
        assert_eq!(decode(b"\xEF\xBB\xBFhi"), "hi");
        let utf16le: Vec<u8> = [0xFF, 0xFE]
            .into_iter()
            .chain("日本".encode_utf16().flat_map(u16::to_le_bytes))
            .collect();
        assert_eq!(decode(&utf16le), "日本");
    }

    #[test]
    fn decodes_older_encodings_by_what_the_text_looks_like() {
        let cases = [
            (
                encoding_rs::SHIFT_JIS,
                "1\r\n00:00:01,000 --> 00:00:03,000\r\n今日はいい天気ですね。\r\n\r\n\
                 2\r\n00:00:04,000 --> 00:00:06,000\r\nそうですね。散歩に行きましょうか。\r\n",
            ),
            (
                encoding_rs::GBK,
                "1\r\n00:00:01,000 --> 00:00:03,000\r\n今天天气很好，我们去公园散步吧。\r\n\r\n\
                 2\r\n00:00:04,000 --> 00:00:06,000\r\n好啊，我们几点出发？\r\n",
            ),
            (
                encoding_rs::BIG5,
                "1\r\n00:00:01,000 --> 00:00:03,000\r\n今天天氣很好，我們去公園散步吧。\r\n\r\n\
                 2\r\n00:00:04,000 --> 00:00:06,000\r\n好啊，我們幾點出發？\r\n",
            ),
            (
                encoding_rs::WINDOWS_1252,
                "1\r\n00:00:01,000 --> 00:00:03,000\r\nÇa va très bien, merci.\r\n\r\n\
                 2\r\n00:00:04,000 --> 00:00:06,000\r\nOù est la gare ? À droite.\r\n",
            ),
        ];
        for (encoding, text) in cases {
            let (bytes, _, unmappable) = encoding.encode(text);
            assert!(!unmappable, "{}", encoding.name());
            assert_eq!(decode(&bytes), text, "{}", encoding.name());
        }
    }
}
