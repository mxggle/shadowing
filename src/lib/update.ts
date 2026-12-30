import { parseChangelog, type Release } from "./changelog";

/** Older manifests contain only a single release body, without a version heading. */
export function updateReleases(notes: string | null, version: string): Release[] {
  if (!notes) return [];
  const listed = parseChangelog(notes);
  return listed.length ? listed : parseChangelog(`## [${version}]\n${notes}`);
}

/** Whole percent downloaded, or null when the size isn't known. */
export function percent(done: number, total: number | null): number | null {
  if (!total || total <= 0) return null;
  return Math.min(100, Math.floor((done / total) * 100));
}
