import { fileStem } from "./paths";

// Learning language is a property of the resource. It can differ from the
// locale of the app, the feed language and the language of its explanations.
export const languages = ["ja", "en", "ko", "fr", "de", "es", "zh", "other"];
export const kinds = ["feed", "episode", "yt", "channel", "playlist", "audio", "video", "site", "git"] as const;
export type Kind = typeof kinds[number];
export interface Source {
  url: string;
  title: string;
  language: string;
  kind: Kind;
  author?: string;
  customName?: boolean;
  cover?: string;
  appleId?: string;
  feedUrl?: string;
  durations?: number[];
  timed?: number[];
  videoBins?: number[];
  timedVideo?: number[];
}

export interface Episode {
  title: string;
  url: string;
  duration: number | null;
  timed: boolean;
  video: boolean;
}

export interface DiscoveryMetadata {
  title: string;
  author: string;
  cover: string | null;
  language: string | null;
  feedUrl: string | null;
  episodes: Episode[];
}

export interface Filter {
  language: string;
  kind: "all" | "feed" | "audio" | "video" | "yt" | "site" | "git";
  minutes: number;
  timed: boolean;
  query: string;
}

export const defaultFilter: Filter = { language: "follow", kind: "all", minutes: 0, timed: false, query: "" };

export function studyLanguage(setting: string, guide: string) {
  if (setting !== "follow") return setting;
  return languages.includes(guide) && guide !== "other" ? guide : "all";
}

export function publicURL(text: string) {
  try {
    if (!text || text.length > 2048 || /[\s\\<>]/.test(text)) return;
    const url = new URL(/^[a-z][\w+.-]*:/i.test(text) ? text : "https://" + text);
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
        !/^([a-z0-9][a-z0-9-]*\.)+[a-z]{2,63}$/.test(url.hostname) ||
        /\.(?:local|localhost|internal|localdomain|lan|onion|home\.arpa)$/.test(url.hostname)) return;
    for (const key of [...url.searchParams.keys()]) {
      if (/token|password|secret|signature|api.?key|credential|session|^auth$|^key$|^sig$/i.test(key)) return;
      if (/^(?:utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
    }
    return url;
  } catch {
    return;
  }
}

// Match the playable extensions in src-tauri/src/library.rs. Decode only the
// final path segment, once, so neither the query nor the fragment can change
// the type and the URL used to fetch the file stays intact.
function directMedia(path: string, host: string): Pick<Source, "kind" | "title"> | undefined {
  let file = path.slice(path.lastIndexOf("/") + 1);
  try {
    file = decodeURIComponent(file);
  } catch {
    // A malformed escape in the filename needn't hide a literal extension.
  }
  const video = /\.(mp4|m4v|mov)$/i.test(file);
  if (!video && !/\.(mp3|m4a|m4b|aac|wav|flac|aif|aiff|caf)$/i.test(file)) return;
  const title = fileStem(file).replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "").trim();
  return { kind: video ? "video" : "audio", title: title || host };
}

/** No requests until the learner explicitly adds/inspects a public link. */
export function parseSource(input: string, language: string, catalog: Source[]): Source | undefined {
  const raw = input.trim();
  const url = publicURL(raw.startsWith("@") ? "https://www.youtube.com/" + raw : raw);
  if (!url) return;
  const host = url.hostname.replace(/^www\./, "");
  const path = url.pathname;
  const [first, second] = path.split("/").filter(Boolean);
  let source: Source = { url: url.href, language, title: host, kind: "site" };
  const media = raw.startsWith("@") ? undefined : directMedia(path, host);
  if (media) {
    source = { ...source, ...media };
  } else if (["youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"].includes(host)) {
    const video = host === "youtu.be" ? first : first === "watch" ? url.searchParams.get("v")
      : ["shorts", "live", "embed"].includes(first) ? second : null;
    const list = url.searchParams.get("list");
    if (video && /^[\w-]{11}$/.test(video)) {
      source = { kind: "yt", language, title: "YouTube · " + video,
        url: "https://www.youtube.com/watch?v=" + video,
        cover: "https://i.ytimg.com/vi/" + video + "/mqdefault.jpg" };
    } else if (first === "playlist" && list && /^[\w-]+$/.test(list)) {
      source = { kind: "playlist", language, title: "YouTube · " + list, url: "https://www.youtube.com/playlist?list=" + list };
    } else if (host !== "youtu.be" && (/^@.+/.test(first) || (["c", "user", "channel"].includes(first) && second))) {
      try {
        const part = first.startsWith("@") ? first : first + "/" + second;
        source = { kind: "channel", language, title: decodeURIComponent(first.startsWith("@") ? first : second), url: "https://www.youtube.com/" + part };
      } catch { return; }
    } else return;
  } else if (["podcasts.apple.com", "itunes.apple.com"].includes(host)) {
    const id = path.match(/\/id(\d+)(?:\/|$)/)?.[1];
    const episode = url.searchParams.get("i");
    if (!id || (episode && !/^\d+$/.test(episode))) return;
    source = { kind: episode ? "episode" : "feed", language, title: "Apple Podcasts · " + (episode || id),
      appleId: episode ? undefined : id, url: "https://podcasts.apple.com/podcast/id" + id + (episode ? "?i=" + episode : "") };
  } else if (host === "github.com") {
    source.kind = "git";
    source.title = [first, second].filter(Boolean).join("/") || "GitHub";
  } else if (/(\.(xml|rss)|\/(rss|feed|podcast)\/?$)/i.test(path) || url.searchParams.has("feed")) {
    source.kind = "feed";
  }
  return catalog.find((s) => sameSource(source, s)) ?? source;
}

function key(url: string) {
  return url.startsWith("https://www.youtube.com/@") ? url.toLowerCase() : url.replace(/\/$/, "");
}

export function sameSource(a: Source, b: Source) {
  if (a.appleId && a.appleId === b.appleId) return true;
  return key(a.url) === key(b.url) || key(a.feedUrl ?? a.url) === key(b.feedUrl ?? b.url);
}

export function enrich(source: Source, meta: DiscoveryMetadata): Source {
  const next: Source = { ...source, title: meta.title || source.title,
    author: meta.author || source.author, cover: meta.cover || source.cover };
  if (meta.feedUrl && meta.episodes.length) {
    next.kind = "feed";
    next.feedUrl = meta.feedUrl;
    const count = (test: (episode: Episode) => boolean) => {
      const bins = [0, 0, 0, 0, 0];
      for (const episode of meta.episodes) {
        const s = episode.duration;
        if (test(episode)) bins[!s ? 0 : s <= 180 ? 1 : s <= 300 ? 2 : s <= 600 ? 3 : 4]++;
      }
      return bins;
    };
    next.durations = count(() => true);
    next.timed = count((e) => e.timed);
    next.videoBins = count((e) => e.video);
    next.timedVideo = count((e) => e.timed && e.video);
  }
  return next;
}

export function episodeMatches(e: Episode, f: Filter) {
  return (!f.minutes || (e.duration != null && e.duration > 0 && e.duration <= f.minutes * 60))
    && (!f.timed || e.timed) && (f.kind !== "video" || e.video);
}

export function sampleCount(s: Source, f: Filter) {
  const bins = f.kind === "video" ? (f.timed ? s.timedVideo : s.videoBins) : (f.timed ? s.timed : s.durations);
  if (!bins) return 0;
  const stop = [0, 3, 5, 10].indexOf(f.minutes);
  return (stop > 0 ? bins.slice(1, stop + 1) : bins).reduce((a, b) => a + b, 0);
}

export function matches(s: Source, f: Filter, language: string) {
  if (language !== "all" && s.language !== language) return false;
  if (f.query && ![s.title, s.author, s.url].join(" ").toLowerCase().includes(f.query.trim().toLowerCase())) return false;
  if (f.kind === "feed" && !["feed", "episode"].includes(s.kind)) return false;
  if (f.kind === "yt" && !["yt", "channel", "playlist"].includes(s.kind)) return false;
  if (f.kind === "video" && !["feed", "yt", "video"].includes(s.kind)) return false;
  if ((f.kind === "audio" || f.kind === "site" || f.kind === "git") && s.kind !== f.kind) return false;
  return (!f.minutes && !f.timed && !(f.kind === "video" && s.kind === "feed")) || sampleCount(s, f) > 0;
}

// Persist only metadata. Covers have a bounded native cache and episode
// lists are re-read when opened, so no signed episode URLs are saved here.
export const libraryKey = "shadowing.library.v1";

export function getSavedSources() {
  try { return readSources(localStorage.getItem(libraryKey)); } catch { return null; }
}

export function readSources(json: string | null): Source[] {
  const data: unknown = JSON.parse(json ?? "[]");
  if (!Array.isArray(data)) throw new Error("Invalid library");
  return data.filter((s): s is Source =>
    s && typeof s.url === "string" && publicURL(s.url)?.href === s.url &&
    typeof s.title === "string" && languages.includes(s.language) && kinds.includes(s.kind) &&
    (!s.author || typeof s.author === "string") && (!s.cover || typeof s.cover === "string") &&
    (!s.feedUrl || typeof s.feedUrl === "string") &&
    [s.durations, s.timed, s.videoBins, s.timedVideo].every((b) => b === undefined ||
      (Array.isArray(b) && b.length === 5 && b.every(Number.isSafeInteger))));
}
