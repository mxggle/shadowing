import type { PluginInfo } from "./api";

export type PitchRule = { step: "opposite" | "missed" | "extra"; strong: number; weak: number };
export type Exercise =
  | { kind: "dialogue"; preferSpeakers: boolean; turnPattern: number[]; learner: number }
  | { kind: "pitch"; minCoverage: number; rules: PitchRule[] }
  | { kind: "phrases"; current: "first" | "last" | "exclude"; batchSize: number; pageSize: number; reveal: boolean }
  | { kind: "scenes"; lessons: string[] };
export type Plan<K extends Exercise["kind"]> = Extract<Exercise, { kind: K }>;

// Only a validated payload from disk grants an entry point. Neither a plugin
// id, a catalog listing, nor the v0.34.0 list of opt-outs can activate it.
export function exercise<K extends Exercise["kind"]>(plugins: PluginInfo[], kind: K): Plan<K> | undefined {
  return plugins.find((p) => !p.disabled && !p.problem && p.exercise?.kind === kind)?.exercise as Plan<K> | undefined;
}
