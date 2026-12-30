import { describe, expect, it } from "vitest";
import raw from "../../site/library/v1.json?raw";
import { catalog, validateCatalog } from "./discoveryCatalog";

const feed = { kind: "feed", language: "en", title: "Example", url: "https://audio.example.org/shows/42" };
const video = { kind: "yt", language: "ja", title: "Lesson", url: "https://www.youtube.com/watch?v=abcdefghijk" };
const site = { kind: "site", language: "fr", title: "Course", url: "https://learn.example.org/intro" };
const pack = (...sources: unknown[]) => ({ version: 1, sources });

describe("library catalog v1", () => {
  it("ships the same validated entries as the public file, in editorial order", () => {
    expect(new TextEncoder().encode(raw).length).toBeLessThanOrEqual(1024 * 1024);
    expect(catalog).toEqual(validateCatalog(JSON.parse(raw)));
  });

  it("accepts four-field entries, preserves supplied artwork and fills optional YouTube thumbnails", () => {
    const minimal = [
      feed, site,
      { ...feed, kind: "episode", url: "https://podcasts.apple.com/podcast/id12?i=34" },
      { ...site, kind: "git", url: "https://github.com/example/lessons" },
      { ...site, kind: "audio", url: "https://learn.example.org/lesson.m4a" },
      { ...site, kind: "video", url: "https://learn.example.org/lesson.mov" },
      { ...video, kind: "playlist", url: "https://www.youtube.com/playlist?list=PLxyz" },
      { ...video, kind: "channel", url: "https://www.youtube.com/@example" },
    ];
    expect(validateCatalog(pack(...minimal))).toEqual(minimal);
    expect(validateCatalog(pack(video))[0].cover).toBe("https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg");
    const withCover = { ...video, cover: "https://example.org/cover.jpg", author: "School" };
    expect(validateCatalog(pack(withCover))).toEqual([withCover]);
  });

  it("rejects the whole update for an invalid schema, local settings or unknown fields", () => {
    for (const payload of [null, [], {}, pack(), { version: 1, sources: {} }, { ...pack(feed), version: "1" },
      { ...pack(feed), version: 2 }, { ...pack(feed), run: true }, pack(null), pack([]),
      pack({ ...feed, plugin: "podcast" }), pack({ ...feed, customName: true }), pack({ ...feed, command: "open" })]) {
      expect(() => validateCatalog(payload)).toThrow();
    }
    expect(() => validateCatalog(pack(site, { ...feed, "private field": "private data" })))
      .toThrow(/^sources\[1\]\.fields$/);
  });

  it("checks kinds, language codes, text and optional metadata", () => {
    for (const patch of [
      { kind: "unsupported" }, { language: "missing" }, { language: {} }, { title: 1 }, { title: " " },
      { title: "a".repeat(241) }, { author: null }, { author: "a\nb" }, { author: "a".repeat(241) },
      { appleId: 12 }, { appleId: "not an id" }, { appleId: "0" }, { cover: [] }, { feedUrl: 1 },
      { kind: "yt" }, { kind: "video" }, { kind: "audio" }, { kind: "channel" }, { kind: "git" },
      { kind: "yt", url: "https://www.youtube.com/watch?v=bad" },
      { url: "https://podcasts.apple.com/podcast/id12", appleId: "345" },
      { url: "https://podcasts.apple.com/podcast/id0" },
    ]) expect(() => validateCatalog(pack({ ...feed, ...patch }))).toThrow();
    for (const patch of [{ appleId: "12" }, { feedUrl: feed.url }, { durations: [0, 1, 0, 0, 0] }]) {
      expect(() => validateCatalog(pack({ ...site, ...patch }))).toThrow();
    }
  });

  it("requires public HTTPS across source, artwork and feed aliases and keeps errors private", () => {
    for (const field of ["url", "cover", "feedUrl"]) {
      for (const unsafe of [
        "example.org/path", "http://example.org/rss", "https:///example.org/rss", "file:///tmp/audio", "javascript:alert(1)",
        "https://127.0.0.1/rss", "https://[::1]/rss", "https://localhost/rss", "https://dev.local/rss",
        "https://home.arpa/rss", "https://example.org:9000/rss", "https://a:b@example.org/",
        "https://example.org/feed?%74oken=sensitive", "https://example.org/#access_token=secret",
        "https://example.org/rss?api_key=sensitive", "https://example.org/" + "a".repeat(2048),
      ]) expect(() => validateCatalog(pack({ ...feed, [field]: unsafe }))).toThrow(/^sources\[0\]\.(url|cover|feedUrl)$/);
    }
  });

  it("rejects duplicate public URLs, platform aliases and conflicting feed references", () => {
    const other = { ...feed, url: "https://audio.example.org/shows/43" };
    for (const pair of [
      [feed, { ...feed, url: feed.url + "/" }],
      [feed, { ...other, feedUrl: feed.url }],
      [{ ...feed, appleId: "12" }, { ...other, appleId: "12" }],
      [{ ...feed, appleId: "12" }, { ...other, url: "https://podcasts.apple.com/en/podcast/id12" }],
      [video, { ...video, url: "https://youtu.be/abcdefghijk?si=abc" }],
      [{ ...video, kind: "channel", url: "https://youtube.com/@Example" },
        { ...video, kind: "channel", url: "https://www.youtube.com/@example/videos" }],
    ]) expect(() => validateCatalog(pack(...pair))).toThrow(/^sources\[1\]\.duplicate$/);
  });

  it("checks optional five-bin snapshots and the intersection of video and timed episodes", () => {
    const durations = [0, 2, 3, 4, 5];
    const snapshot = { ...feed, durations, timed: [0, 2, 1, 1, 3], videoBins: [0, 2, 1, 2, 2], timedVideo: [0, 2, 0, 1, 0] };
    expect(validateCatalog(pack(snapshot))).toEqual([snapshot]);
    for (const invalid of [
      { durations: [0] }, { durations: [1, 2, 3, 4, 91] }, { durations: [1, 2, 3, 4, -1] },
      { durations: [1, 2, 3, 4, 1.5] }, { durations: [1, 2, 3, 4, "1"] }, { timed: durations },
      { durations, timed: [0, 2, 4, 0, 0] }, { durations, videoBins: [1, 0, 0, 0, 0] },
      { durations, timedVideo: durations }, { ...snapshot, timedVideo: [0, 2, 2, 0, 0] },
      { ...snapshot, timedVideo: [0, 1, 0, 0, 0] },
    ]) expect(() => validateCatalog(pack({ ...feed, ...invalid }))).toThrow();
  });
});
