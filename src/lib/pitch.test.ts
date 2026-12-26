import recipe from "../../plugins/pitch/exercise.json";
import { afterEach, describe, expect, it } from "vitest";
import type { Sentence, Take } from "./api";
import { setLang } from "./i18n";
import { differences, differenceTitle, heard, level, pieces, split, stretchOf, voicedStretches, type Piece, type TakePitch } from "./pitch";

const plan = recipe as import("./exercises").Plan<"pitch">;

afterEach(() => setLang("zh"));

const take = (over: Partial<Take> = {}): Take => ({
  id: "1",
  created: 0,
  start: 10,
  end: 12,
  text: "あめが",
  mode: "listen",
  rate: 1,
  duration: 5,
  original: [0.1, 1.1],
  mine: [1.6, 2.8],
  lagMs: null,
  peaks: { original: [], mine: [] },
  originalAt: 10.2,
  ...over,
});

/** `secs` of pitch, 100 values a second, from `value(t)` (null: unvoiced). */
const pitchOf = (secs: number, value: (t: number) => number | null, at = (t: number) => t): TakePitch => {
  const n = Math.round(secs * 100);
  const ts = Array.from({ length: n }, (_, f) => f / 100);
  return { hop: 0.01, original: ts.map(value), mine: ts.map(value), at: ts.map(at), hz: [200, 120] };
};

describe("pieces", () => {
  it("times each character from the transcript, from the original's first sound", () => {
    const s: Sentence = { start: 10, end: 12, text: "あめが", times: [[0, 10.2], [1, 10.5], [2, 10.8]] };
    const { pieces: p, guessed } = pieces(take(), s, pitchOf(1, () => 0));
    expect(guessed).toBe(false);
    expect(p.map((x) => [x.text, x.from, x.to])).toEqual([["あ", 0, 0.3], ["め", 0.3, 0.6], ["が", 0.6, 1]]);
  });

  it("at a slower speed, the original in the file is stretched", () => {
    const s: Sentence = { start: 10, end: 12, text: "あめ", times: [[0, 10.2], [1, 10.5]] };
    const p = pieces(take({ text: "あめ", rate: 0.5 }), s, pitchOf(2, () => 0)).pieces;
    expect(p[1].from).toBeCloseTo(0.6);
  });

  it("keeps punctuation with the piece before it, and words whole where they're spaced", () => {
    expect(split("ね、12月だ。").map((p) => [p.text, p.rest])).toEqual([["ね", "、"], ["12", ""], ["月", ""], ["だ", "。"]]);
    expect(split("I don't know.").map((p) => [p.text, p.rest])).toEqual([["I", " "], ["don't", " "], ["know", "."]]);
  });

  it("keeps supplementary Han characters intact alongside Hangul", () => {
    expect(split("𠮷野 안녕").map((p) => p.text)).toEqual(["𠮷", "野", "안", "녕"]);
  });

  it("guesses when the sentence has changed or has no times: phrase by phrase onto the original's stretches", () => {
    // Two voiced stretches with a pause between: 0–0.4 s and 0.7–1.0 s.
    const p = pitchOf(1, (t) => (t < 0.4 || t >= 0.7 ? 0 : null));
    expect(voicedStretches(p)).toEqual([[0, 0.4], [0.7, 1]]);
    const { pieces: list, guessed } = pieces(take({ text: "あめ、かぜ" }), { start: 10, end: 12, text: "あめ" }, p);
    expect(guessed).toBe(true);
    expect(list.map((x) => [x.text, x.from, x.to])).toEqual([
      ["あ", 0, 0.2],
      ["め", 0.2, 0.4],
      ["か", 0.7, 0.85],
      ["ぜ", 0.85, 1],
    ]);
  });
});

describe("level", () => {
  const piece = (from: number, to: number): Piece => ({ text: "あ", rest: "", from, to });
  it("is the middle of the piece, where it's mostly voiced", () => {
    const curve = Array.from({ length: 100 }, (_, f) => (f < 50 ? 1 : 5));
    expect(level(curve, 0.01, piece(0, 0.4))).toBe(1);
    expect(level(curve, 0.01, piece(0.5, 0.9))).toBe(5);
    expect(level(Array(100).fill(null), 0.01, piece(0, 0.4))).toBeNull();
  });
});

describe("differences", () => {
  const list = (n: number, pauseAfter = -1): Piece[] =>
    Array.from({ length: n }, (_, i) => ({ text: "あ", rest: i === pauseAfter ? "、" : "", from: i, to: i + 1 }));

  it("marks a piece where the two go opposite ways, or one moves and the other doesn't", () => {
    const d = differences(plan.rules, list(4), [0, 3, 3, 0], [0, -2, 2.5, 0]);
    expect(d.map((x) => [x.index, x.kind])).toEqual([
      [1, "opposite"],
      [2, "extra"],
    ]);
    expect(differences(plan.rules, list(2), [0, -3], [0, -0.2])[0].kind).toBe("missed");
  });

  it("leaves small or matching steps alone, and starts over after a pause", () => {
    expect(differences(plan.rules, list(3), [0, 2, 1], [0, 3, 1.5])).toEqual([]);
    expect(differences(plan.rules, list(2, 0), [0, 4], [0, -4])).toEqual([]);
  });

  it("skips pieces either voice has no pitch for", () => {
    expect(differences(plan.rules, list(3), [0, null, -3], [0, 1, 3]).map((x) => x.index)).toEqual([2]);
  });

  it("says what each voice did", () => {
    expect(differenceTitle({ index: 1, kind: "opposite", original: -2.3, mine: 1.3 })).toBe("原句在这里往下走，你往上走");
    setLang("en");
    expect(differenceTitle({ index: 1, kind: "missed", original: 3, mine: 0 })).toBe("The original rises here; you stay level");
  });
});

describe("heard", () => {
  it("is the share of the original's voiced moments where yours is voiced too", () => {
    expect(heard({ hop: 0.01, original: [0, 0, null, 0], mine: [1, null, 1, 1], at: [], hz: [0, 0] })).toBeCloseTo(2 / 3);
  });
});

describe("stretchOf", () => {
  it("plays from the piece before to this one's end, in each voice's place in the file", () => {
    const p = pitchOf(1, () => 0, (t) => t * 1.2);
    const list: Piece[] = [
      { text: "あ", rest: "", from: 0, to: 0.3 },
      { text: "め", rest: "", from: 0.3, to: 0.6 },
    ];
    const s = stretchOf(take(), p, list, 1)!;
    expect(s.original[0]).toBeCloseTo(0.1);
    expect(s.original[1]).toBeCloseTo(0.75);
    expect(s.mine[0]).toBeCloseTo(1.6);
    expect(s.mine[1]).toBeCloseTo(1.6 + 0.78);
  });
});
