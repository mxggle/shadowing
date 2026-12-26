import type { Sentence } from "./api";

export interface Cue {
  at: number;
  role: number;
}

/** Use actual speaker IDs (including zero) when we have a conversation.
 * Otherwise alternate by sentence within the selected range. */
export function dialogueCues(plan: import("./exercises").Plan<"dialogue">, sentences: Sentence[], first: number, end: number) {
  const lines = sentences.slice(first, end);
  const speakers = new Set(lines.flatMap((line) => line.speaker === undefined ? [] : [line.speaker]));
  const labelled = plan.preferSpeakers && speakers.size >= 2;
  const roles = labelled ? [...speakers].sort((a, b) => a - b) : [0, 1];
  const cues: Cue[] = lines.map((line, i) => ({
    at: first + i,
    role: labelled ? line.speaker ?? roles[i % roles.length] : plan.turnPattern[i % plan.turnPattern.length],
  }));
  return { cues, roles, labelled };
}

export type Turn = { at: number; action: "partner" | "record" } | { at: number; action: "mine"; id: string };

/** No fallback to the model on the learner's lines, even when a take is missing. */
export function dialogueTurns(cues: Cue[], role: number, takes?: ReadonlyMap<number, string>): Turn[] {
  return cues.map(({ at, role: who }) => {
    if (who !== role) return { at, action: "partner" };
    const id = takes?.get(at);
    return id ? { at, action: "mine", id } : { at, action: "record" };
  });
}
