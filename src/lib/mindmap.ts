// A summary's key points and mind map (总结, made by a plugin): where each one is
// in the audio, which one is playing, and the whole as Markdown to copy.
import type { Sentence, Summary, SummaryNode, SummaryPoint } from "./api";
import { formatTime } from "./time";

/** When the sentence a point or a branch starts at begins; null without one. */
export function timeOf(item: SummaryPoint, sentences: Sentence[]): number | null {
  return item.at !== undefined && sentences[item.at] ? sentences[item.at].start : null;
}

/** A branch's place in the map: the indices from the root down, "0.2.1". */
export const nodeId = (path: number[]) => path.join(".");

/** Every branch with its place, root first, in reading order. */
export function walk(nodes: SummaryNode[], path: number[] = []): { node: SummaryNode; path: number[] }[] {
  return nodes.flatMap((node, i) => {
    const here = [...path, i];
    return [{ node, path: here }, ...walk(node.children ?? [], here)];
  });
}

/**
 * The branch being played: of those that start at or before `time`, the one that starts last
 * (the deeper one when two start together). Its place and every branch above it light up.
 */
export function playingPath(nodes: SummaryNode[], sentences: Sentence[], time: number): number[] | null {
  let best: { start: number; path: number[] } | null = null;
  for (const { node, path } of walk(nodes)) {
    const start = timeOf(node, sentences);
    if (start === null || start > time + 0.05) continue;
    if (!best || start > best.start || (start === best.start && path.length > best.path.length)) best = { start, path };
  }
  return best?.path ?? null;
}

/** Whether `path` is the playing branch or above it. */
export function onPlayingPath(path: number[], playing: number[] | null): boolean {
  return !!playing && path.length <= playing.length && path.every((p, i) => p === playing[i]);
}

/** The key point being played: the one that starts last at or before `time`. */
export function playingPoint(points: SummaryPoint[], sentences: Sentence[], time: number): number {
  let best = -1;
  let bestStart = -Infinity;
  points.forEach((p, i) => {
    const start = timeOf(p, sentences);
    if (start !== null && start <= time + 0.05 && start > bestStart) {
      best = i;
      bestStart = start;
    }
  });
  return best;
}

/** How many branches the map has. */
export const nodeCount = (nodes: SummaryNode[]) => walk(nodes).length;

/**
 * The branches folded when a map opens: in a big map (more than `max` branches) everything
 * below the second level, so it opens readable; a small one opens whole.
 */
export function folded(nodes: SummaryNode[], max = 40): Set<string> {
  if (nodeCount(nodes) <= max) return new Set();
  return new Set(walk(nodes).filter(({ node, path }) => path.length >= 2 && node.children?.length).map(({ path }) => nodeId(path)));
}

/** The summary as Markdown, with the time of each point and branch; `labels` are the headings in the interface language. */
export function toMarkdown(summary: Summary, sentences: Sentence[], labels: { points: string; map: string }): string {
  const at = (item: SummaryPoint) => {
    const time = timeOf(item, sentences);
    return time === null ? "" : ` (${formatTime(time)})`;
  };
  const lines = [`# ${summary.title}`, ""];
  if (summary.summary) lines.push(summary.summary, "");
  if (summary.points.length) {
    lines.push(`## ${labels.points}`, "");
    for (const p of summary.points) lines.push(`- ${p.text}${at(p)}`);
    lines.push("");
  }
  if (summary.outline.length) {
    lines.push(`## ${labels.map}`, "");
    for (const { node, path } of walk(summary.outline)) lines.push(`${"  ".repeat(path.length - 1)}- ${node.text}${at(node)}`);
    lines.push("");
  }
  return lines.join("\n");
}
