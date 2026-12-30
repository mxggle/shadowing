// 从链接导入: which subtitles to bring along, how progress reads, and the
// downloads waiting or running in the track list (one runs at a time).
import { api, type ImportChoice, type PluginInfo, type Resolved, type Track } from "./api";
import { locale, t } from "./i18n";
import { formatTime } from "./time";

/** A link being downloaded, waiting its turn, or failed (shown in its folder's group). */
export interface Download {
  id: number;
  url: string;
  /** Explicit podcast routing only for a feed verified by the Library. */
  libraryFeed?: string;
  title: string;
  subtitles: string | null;
  /** The picture too, at most this tall (null: only the sound). */
  video: number | null;
  /** Subfolder of the open folder, as typed ("" = the folder itself). */
  folder: string;
  /** `finishing`: in the folder, until the list shows it as a track. */
  state: "queued" | "downloading" | "finishing" | "failed";
  /** Progress note while downloading, the reason once failed. */
  message: string;
  done: number;
  total: number;
}

const base = (lang: string) => lang.toLowerCase().split("-")[0];

/**
 * The subtitles to tick by default: in the language spoken (or, when the site
 * doesn't say, the one being learned). Never a translation: English subtitles on
 * a Japanese video don't line up with what is said.
 */
export function pickSubtitle(subtitles: Resolved["subtitles"], spoken: string | null, learning: string): string | null {
  const want = spoken || (learning && learning !== "other" ? learning : null);
  if (!want) return null;
  const exact = subtitles.find((s) => s.lang.toLowerCase() === want.toLowerCase());
  return (exact ?? subtitles.find((s) => base(s.lang) === base(want)))?.lang ?? null;
}

const names = new Map<string, Intl.DisplayNames>();

/** "ja" → "日语", "zh-Hant" → "繁体中文" (in the interface language); the site's own name when the code isn't known. */
export function languageName(lang: string, fallback: string): string {
  const ui = locale();
  try {
    let of = names.get(ui);
    if (!of) names.set(ui, (of = new Intl.DisplayNames([ui], { type: "language", fallback: "none" })));
    return of.of(lang) ?? fallback;
  } catch {
    return fallback;
  }
}

const mb = (bytes: number) => (bytes / 1e6).toFixed(1);

/** Percent done, or null while the size isn't known. */
export function percent(done: number, total: number): number | null {
  return total > 0 ? Math.min(100, Math.round((done / total) * 100)) : null;
}

/** "下载音频 3.2 / 10.8 MB"; just the message while nothing is counted. */
export function progressText(message: string, done: number, total: number): string {
  if (total > 0) return `${message} ${mb(done)} / ${mb(total)} MB`;
  if (done > 0) return `${message} ${mb(done)} MB`;
  return message;
}

/** What the installed plugins can import links from (“YouTube”, “Bilibili”). */
export function linkSites(plugins: PluginInfo[]): string[] {
  return [...new Set(plugins.filter((p) => !p.disabled && !p.problem).flatMap((p) => p.importers))];
}

/** Use the same local matchers and installable catalog as the import sheet.
 * No site names or plugin IDs are needed to decide which action to show. */
export async function linkAction(url: string, feed?: string) {
  const route = await api.imports.route(url, feed);
  if (route !== "unknown") return route;
  return await api.plugins.suggest(url, feed) ? "suggest" : "external";
}

// Unicode White_Space (what Rust's `split_whitespace` and `trim` use), not JS's `\s`.
const SPACE = "\\t\\n\\v\\f\\r \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
const SPACES = new RegExp(`[${SPACE}]+`);
const EDGE_SPACES = new RegExp(`^[${SPACE}]+|[${SPACE}]+$`, "g");
/** Names Windows keeps for devices, whatever follows the first dot (ASCII case only). */
const DEVICE = /^(CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|COM[0-9¹²³]|LPT[0-9¹²³])$/i;
/** Bytes (UTF-8) of a name before the extension. */
const MAX_NAME_BYTES = 180;

const utf8Length = (c: string) => {
  const code = c.codePointAt(0) ?? 0;
  return code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
};

/**
 * The folder a download lands in, as the folder list will show it: the same
 * clean-up the Rust side does (plugins/names.rs, `safe_name`; change both
 * together). Valid on Windows too: no device names like CON, no trailing dots.
 */
export function folderName(folder: string): string {
  const trimmed = folder.replace(EDGE_SPACES, "");
  if (!trimmed) return "";
  let name = trimmed
    .replace(/[\u0000-\u001f\u007f-\u009f/\\:*?"<>|]/g, " ")
    .split(SPACES)
    .filter(Boolean)
    .join(" ")
    .replace(/^[. ]+/, "");
  const base = name.split(".")[0].replace(/ +$/, "");
  if (DEVICE.test(base)) name = `${base}_${name.slice(base.length)}`;
  let bytes = 0;
  let cut = "";
  for (const c of name) {
    bytes += utf8Length(c);
    if (bytes > MAX_NAME_BYTES) break;
    cut += c;
  }
  name = cut.replace(/[. ]+$/, "");
  return name || t("未命名");
}

/** The download to start now: the first waiting one, when none is running. */
export function nextDownload(downloads: Download[]): Download | null {
  if (downloads.some((d) => d.state === "downloading")) return null;
  return downloads.find((d) => d.state === "queued") ?? null;
}

/** The second line of a download's row. */
export function downloadLine(d: Download): string {
  if (d.state === "queued") return t("等前一个下载完");
  if (d.state === "failed") return d.message;
  if (d.state === "finishing") return t("已导入");
  return progressText(d.message || (d.done ? t("下载") : t("开始下载")), d.done, d.total);
}

export interface Group {
  dir: string;
  tracks: Track[];
  downloads: Download[];
}

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

/**
 * Folder groups with each download in the group it lands in. A download into a
 * folder that doesn't exist yet gets its group now, where the list will put it.
 */
export function placeDownloads(groups: [string, Track[]][], downloads: Download[]): Group[] {
  const placed: Group[] = groups.map(([dir, tracks]) => ({ dir, tracks, downloads: [] }));
  for (const d of downloads) {
    const dir = folderName(d.folder);
    let group = placed.find((g) => g.dir === dir);
    if (!group) {
      group = { dir, tracks: [], downloads: [] };
      // The folder itself ("") comes first, subfolders in name order.
      const at = dir === "" ? 0 : placed.findIndex((g) => g.dir !== "" && byName(g.dir, dir) > 0);
      placed.splice(at < 0 ? placed.length : at, 0, group);
    }
    group.downloads.push(d);
  }
  return placed;
}

/**
 * The picture's height to offer first: as tall as last time (`wanted`, 0 = only the
 * sound) or the nearest below it; the lowest when all are taller.
 */
export function pickHeight(videos: { height: number }[], wanted: number): number {
  if (wanted <= 0 || !videos.length) return 0;
  const fits = videos.filter((v) => v.height <= wanted).map((v) => v.height);
  return fits.length ? Math.max(...fits) : Math.min(...videos.map((v) => v.height));
}

/** "约 96 MB" (sizes are estimates), or "" when unknown. */
export function aboutSize(bytes: number | null | undefined): string {
  if (!bytes) return "";
  if (bytes < 50_000) return t("不到 1 MB");
  const mb = bytes / 1e6;
  return t("约 {size} MB", { size: mb < 10 ? mb.toFixed(1) : Math.round(mb) });
}

/** One of the things a link names, in the sheet's list: "2026-12-09 · #42 カフェで注文 · 30:34". */
export function choiceLabel(c: ImportChoice): string {
  return [c.date, c.title || t("未命名"), c.duration ? formatTime(c.duration) : null].filter(Boolean).join(" · ");
}
