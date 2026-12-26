import recipe from "../../plugins/dialogue/exercise.json";
import { describe, expect, it } from "vitest";
import { dialogueCues, dialogueTurns } from "./dialogue";

const plan = recipe as import("./exercises").Plan<"dialogue">;

const lines = (...speakers: (number | undefined)[]) =>
  speakers.map((speaker, i) => ({ speaker, start: i, end: i + 1, text: String(i) }));

describe("dialogue", () => {
  it("preserves speaker identity and consecutive lines inside a range", () => {
    const { cues, roles } = dialogueCues(plan, lines(1, 2, 2, 0, 4, 1), 1, 5);
    expect(roles).toEqual([0, 2, 4]);
    expect(dialogueTurns(cues, 2)).toEqual([
      { at: 1, action: "record" }, { at: 2, action: "record" },
      { at: 3, action: "partner" }, { at: 4, action: "partner" },
    ]);
  });

  it("alternates within an unlabelled or single-voice passage and accepts manual changes", () => {
    for (const speaker of [undefined, 0]) {
      const { cues, labelled } = dialogueCues(plan, lines(2, speaker, speaker, speaker), 1, 4);
      expect(labelled).toBe(false);
      expect(cues.map((c) => c.role)).toEqual([0, 1, 0]);
      cues[2].role = 1;
      expect(dialogueTurns(cues, 1).map((c) => c.action)).toEqual(["partner", "record", "record"]);
    }
  });

  it("replays only this run's replies, in script order, and never fills a gap with model audio", () => {
    const { cues } = dialogueCues(plan, lines(0, 1, 0, 1), 0, 4);
    expect(dialogueTurns(cues, 1, new Map([[3, "last"], [0, "ignore"]]))).toEqual([
      { at: 0, action: "partner" }, { at: 1, action: "record" },
      { at: 2, action: "partner" }, { at: 3, action: "mine", id: "last" },
    ]);
  });
});
