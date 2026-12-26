import type { PhraseHit, Track } from "./api";

/** Prefer a new context to the one the learner has just heard. */
export function searchPaths(plan: import("./exercises").Plan<"phrases">, tracks: Track[], current?: string) {
  const paths = [...new Set(tracks.filter((t) => t.kind !== "unsupported").map((t) => t.path))];
  const others = paths.filter((p) => p !== current);
  if (plan.current === "exclude" || !current || !paths.includes(current)) return others;
  return plan.current === "first" ? [current, ...others] : [...others, current];
}

type Search = (paths: string[], query: string) => Promise<PhraseHit[]>;

/** Search only on request. Check the cancellation signal after every native batch
 * so a new phrase or a closed sheet stops work even in a very large folder. */
export async function findPhrases(
  plan: import("./exercises").Plan<"phrases">,
  paths: string[], query: string, search: Search, signal: AbortSignal,
  progress: (count: number) => void,
) {
  const results: PhraseHit[] = [];
  const needle = query.trim();
  if (!needle || [...needle].length > 120) return results;
  for (let i = 0; i < paths.length && !signal.aborted; i += plan.batchSize) {
    const batch = paths.slice(i, i + plan.batchSize);
    const hits = await search(batch, needle);
    if (signal.aborted) return [];
    results.push(...hits);
    progress(i + batch.length);
  }
  return results;
}
