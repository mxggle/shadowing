import { describe, expect, it } from "vitest";
import { defaultFilter, enrich, episodeMatches, matches, parseSource, readSources, sameSource, sampleCount, studyLanguage, type DiscoveryMetadata, type Source } from "./discovery";

// Real sources can change without changing the app or its tests.
const catalog: Source[] = [
  { kind: "yt", language: "ja", title: "Morning conversation", url: "https://www.youtube.com/watch?v=VKzlp2D-L5o",
    cover: "https://i.ytimg.com/vi/VKzlp2D-L5o/mqdefault.jpg" },
  { kind: "feed", language: "ja", title: "Evening radio", url: "https://radio.example.org/daily/feed.xml",
    appleId: "6832809714", durations: [4, 1, 2, 3, 0], timed: [1, 1, 1, 2, 0] },
  { kind: "site", language: "en", title: "Morning news", url: "https://news.example.org/" },
];

const parse = (text: string) => parseSource(text, "ja", catalog);
const rss = parse("https://radio.example.org/shows/409")!;
const metadata: DiscoveryMetadata = {
  title: "Morning podcast", author: "Haruka", cover: "https://radio.example.org/c.jpg",
  feedUrl: rss.url, language: "en",
  episodes: [null, 180, 301, 90, 900].map((duration, i) => ({
    title: String(i), duration, video: i === 3, timed: i !== 1, url: rss.url + "#episode=" + i,
  })),
};

describe("adding public links", () => {
  it("uses canonical video IDs, playlist IDs and handles without collapsing a watch link into a playlist", () => {
    const movie = parse("https://youtu.be/VKzlp2D-L5o?si=x")!;
    expect(movie).toBe(parse("https://youtube.com/watch?v=VKzlp2D-L5o&list=PL22"));
    expect(movie).toBe(parse("youtube.com/shorts/VKzlp2D-L5o"));
    expect(movie.cover).toContain("/VKzlp2D-L5o/");
    expect(parse("youtube.com/playlist?list=PL22")?.kind).toBe("playlist");
    const channel = parse("@Hello-World")!;
    expect(sameSource(channel, parse("https://www.youtube.com/@hello-world/videos")!)).toBe(true);
    expect(channel.kind).toBe("channel");
    expect(parse("https://youtube.com/watch?v=wrong")).toBeUndefined();
  });
  it("keeps Apple show and episode distinct and deduplicates RSS and Apple lookup results", () => {
    const show = parse("https://podcasts.apple.com/us/podcast/nihongo/id6832809714")!;
    expect(show).toBe(parse("https://radio.example.org/daily/feed.xml"));
    const ep = parse("https://podcasts.apple.com/us/podcast/nihongo/id6832809714?i=45")!;
    expect(ep.kind).toBe("episode");
    expect(sameSource(show, ep)).toBe(false);
    const apple = parse("https://podcasts.apple.com/us/podcast/id1000")!;
    expect(sameSource(enrich(apple, metadata), rss)).toBe(true);
  });
  it("uses safe fallbacks and does not strip meaningful query parameters", () => {
    for (const s of ["https://127.0.0.1/podcast", "https://localhost", "http://a.example/rss", "https://a:b@radio.example/rss", "https://a.example/rss?token=secret", "file:///a.xml", "javascript:alert(1)"]) {
      expect(parse(s)).toBeUndefined();
    }
    expect(parse("https://github.com/user/training")?.kind).toBe("git");
    expect(parse("https://radio.example/words.mp3")?.kind).toBe("audio");
    expect(parse("https://radio.example/feed?lang=fr&utm_source=abc")?.url).toBe("https://radio.example/feed?lang=fr");
  });
  it("restores all catalog entries and custom metadata without storing episode links", () => {
    const custom = enrich(rss, metadata);
    const data = JSON.stringify([custom, ...catalog]);
    expect(data).not.toContain("#episode=");
    expect(readSources(data)).toEqual([custom, ...catalog]);
    expect(readSources(null)).toEqual([]);
    expect(() => readSources("broken")).toThrow();
  });
});

describe("direct media links", () => {
  it("recognizes all playable audio and video extensions before platform routing", () => {
    for (const ext of ["mp3", "m4a", "m4b", "aac", "wav", "flac", "aif", "aiff", "caf"]) {
      const url = "https://github.com/user/repo/raw/main/Lesson.2." + ext.toUpperCase() + "?raw=true";
      expect(parse(url)).toMatchObject({ kind: "audio", title: "Lesson.2", url });
    }
    for (const ext of ["mp4", "m4v", "mov"]) {
      const url = "https://podcasts.apple.com/demo/Interview." + ext.toUpperCase() + "?src=sample.wav#t=15";
      expect(parse(url)).toMatchObject({ kind: "video", title: "Interview", url });
    }
    expect(parse("https://www.youtube.com/videos/demo.mp4")?.kind).toBe("video");
    expect(parse("@studio.mp3")?.kind).toBe("channel");
  });
  it("decodes the title and extension only once and keeps the original request URL", () => {
    const url = "https://audio.example/courses/%E7%AC%AC%201%20%E8%AA%B2%2E%6D4A?chapter=1";
    expect(parse(url)).toMatchObject({ title: "第 1 課", kind: "audio", url }); // i18n: keep
    expect(parse("https://audio.example/a%2Fb%0A%20c.mov")?.title).toBe("b c");
    expect(parse("https://audio.example/caf%E9.mp3")?.title).toBe("caf%E9");
    expect(parse("https://audio.example/.wav")?.title).toBe("audio.example");
    expect(parse("https://audio.example/lesson%252Emp3")?.kind).toBe("site");
  });
  it("ignores suffixes in queries, fragments and directories, and still requires public URLs", () => {
    for (const path of ["play?file=lesson.mp3", "listen#lesson.mov", "lesson.m4v/play", "demo.mkv", "demo.webm"]) {
      expect(parse("https://radio.example/" + path)?.kind).toBe("site");
    }
    for (const url of ["http://radio.example/a.mp4", "https://radio.example/b.wav?token=x", "https://localhost/test.mp3"]) {
      expect(parse(url)).toBeUndefined();
    }
    const audio = parse("https://radio.example/dialogue.mp3")!;
    expect(matches(audio, { ...defaultFilter, kind: "audio" }, "ja")).toBe(true);
    expect(matches(audio, { ...defaultFilter, kind: "feed" }, "ja")).toBe(false);
    expect(matches(enrich(rss, metadata), { ...defaultFilter, kind: "audio" }, "ja")).toBe(false);
  });
});

describe("learning language and episode filters", () => {
  it("follows the onboarding language and supports other languages independently", () => {
    expect(studyLanguage("follow", "ja")).toBe("ja");
    expect(studyLanguage("follow", "other")).toBe("all");
    expect(studyLanguage("follow", "")).toBe("all");
    expect(studyLanguage("de", "en")).toBe("de");
    expect(catalog.filter((s) => matches(s, defaultFilter, "ja"))).toHaveLength(2);
    expect(catalog.filter((s) => matches(s, { ...defaultFilter, query: "morning" }, "ja"))).toEqual([catalog[0]]);
  });
  it("keeps the learning language even if RSS declares a different teaching language", () => {
    const s = enrich(rss, metadata);
    expect(s.kind).toBe("feed");
    expect(s.cover).toBe(metadata.cover);
    expect(s.language).toBe("ja");
    expect(matches(s, defaultFilter, "en")).toBe(false);
    expect(matches(s, defaultFilter, "ja")).toBe(true);
    for (const minutes of [0, 3, 5, 10]) for (const timed of [true, false]) for (const kind of ["video", "all"] as const) {
      const f = { ...defaultFilter, kind, minutes, timed };
      expect(sampleCount(s, f)).toBe(metadata.episodes.filter((e) => episodeMatches(e, f)).length);
    }
  });
  it("counts episode samples while excluding unknown lengths from short results", () => {
    const total = (timed: boolean, minutes: number) => catalog.reduce((n, s) => n + sampleCount(s, { ...defaultFilter, timed, minutes }), 0);
    expect(total(false, 0)).toBe(10);
    expect(total(true, 0)).toBe(5);
    expect(total(true, 3)).toBe(1);
    expect(matches(parse("@radio")!, { ...defaultFilter, minutes: 3 }, "all")).toBe(false);
  });
});
