import bundled from "../../site/library/v1.json";
import { kinds, languages, parseSource, publicURL, type Kind, type Source } from "./discovery";

const bins = ["durations", "timed", "videoBins", "timedVideo"] as const;
const feedFields = ["appleId", "feedUrl", ...bins];
const fields = new Set(["kind", "language", "title", "url", "author", "cover", ...feedFields]);

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype;
}

// Never put data from the response (including unknown field names) in an error.
function invalid(index: number, key: string): never {
  throw new Error(`sources[${index}].${key}`);
}

function label(value: unknown, index: number, key: string) {
  if (typeof value !== "string" || !value.trim() || value.length > 240 ||
      /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(value)) invalid(index, key);
  return value.trim();
}

function link(value: unknown, index: number, key: string) {
  // Unlike a paste, a published entry must specify HTTPS explicitly.
  if (typeof value !== "string" || !/^https:\/\/[^/]/i.test(value) ||
      /[\u0000-\u001f\u007f#]/.test(value)) invalid(index, key);
  const url = publicURL(value);
  if (!url || url.href.length > 2048 || url.hostname === "home.arpa") invalid(index, key);
  return url.href;
}

function readFeed(row: Record<string, unknown>, source: Source, index: number) {
  if ("appleId" in row || source.appleId) {
    const id = "appleId" in row ? row.appleId : source.appleId;
    if (typeof id !== "string" || !/^[1-9]\d{0,18}$/.test(id) ||
        (source.appleId && source.appleId !== id)) invalid(index, "appleId");
    source.appleId = id;
  }
  if ("feedUrl" in row) {
    const url = link(row.feedUrl, index, "feedUrl");
    const parsed = parseSource(url, source.language, []);
    if (!parsed || parsed.appleId || (parsed.kind !== "feed" && parsed.kind !== "site")) invalid(index, "feedUrl");
    source.feedUrl = url;
  }
  for (const key of bins) {
    if (!(key in row)) continue;
    const counts = row[key];
    if (!Array.isArray(counts) || counts.length !== 5 ||
        ![...counts].every((n) => Number.isInteger(n) && n >= 0 && n <= 100) ||
        counts.reduce((sum, n) => sum + n, 0) > 100) invalid(index, key);
    source[key] = counts.slice();
  }
  const { durations, timed, videoBins, timedVideo } = source;
  if (timed && (!durations || timed.some((n, i) => n > durations[i]))) invalid(index, "timed");
  if (videoBins && (!durations || videoBins.some((n, i) => n > durations[i]))) invalid(index, "videoBins");
  if (timedVideo && (!durations || !timed || !videoBins || timedVideo.some((n, i) =>
    n > timed[i] || n > videoBins[i] || n < timed[i] + videoBins[i] - durations[i]))) invalid(index, "timedVideo");
}

function readSource(row: unknown, index: number): Source {
  if (!record(row) || Object.keys(row).some((key) => !fields.has(key))) invalid(index, "fields");
  if (!kinds.some((kind) => kind === row.kind)) invalid(index, "kind");
  if (typeof row.language !== "string" || !languages.includes(row.language)) invalid(index, "language");
  const parsed = parseSource(link(row.url, index, "url"), row.language, []);
  // Some feeds have opaque paths with no .xml suffix or other RSS marker.
  if (!parsed || (parsed.kind !== row.kind && !(row.kind === "feed" && parsed.kind === "site"))) invalid(index, "url");
  const source: Source = {
    kind: row.kind as Kind, language: row.language, title: label(row.title, index, "title"), url: parsed.url,
  };
  if ("author" in row) source.author = label(row.author, index, "author");
  if ("cover" in row) source.cover = link(row.cover, index, "cover");
  else if (parsed.cover) source.cover = parsed.cover;
  if (source.kind === "feed") {
    if (parsed.appleId) source.appleId = parsed.appleId;
    readFeed(row, source, index);
  } else if (feedFields.some((key) => key in row)) invalid(index, "feed");
  return source;
}

function identity(link: string) {
  const url = new URL(link);
  url.searchParams.sort();
  if (url.hostname === "www.youtube.com" && url.pathname.startsWith("/@")) return url.href.toLowerCase();
  return url.href.replace(/\/$/, "");
}

/** Both the bundled fallback and live updates must pass the entire v1 contract. */
export function validateCatalog(input: unknown): Source[] {
  if (!record(input) || input.version !== 1 || Object.keys(input).some((key) => key !== "version" && key !== "sources") ||
      !Array.isArray(input.sources) || !input.sources.length) throw new Error("catalog");
  const seen = new Set<string>();
  const sources: Source[] = [];
  for (const [index, row] of input.sources.entries()) {
    const source = readSource(row, index);
    const aliases = new Set([identity(source.url)]);
    if (source.feedUrl) aliases.add(identity(source.feedUrl));
    if (source.appleId) aliases.add("apple:" + source.appleId);
    for (const alias of aliases) {
      if (seen.has(alias)) invalid(index, "duplicate");
      seen.add(alias);
    }
    sources.push(source);
  }
  return sources;
}

export const catalog: Source[] = validateCatalog(bundled);
