import { describe, expect, it } from "vitest";
import type { Sentence, Summary, SummaryNode } from "./api";
import { folded, nodeCount, onPlayingPath, playingPath, playingPoint, timeOf, toMarkdown, walk } from "./mindmap";

const s = (start: number): Sentence => ({ start, end: start + 2, text: "" });
const sentences = [s(0), s(10), s(20), s(30), s(40)];

const map: SummaryNode[] = [
  { text: "Intro", at: 0, children: [{ text: "Hosts", at: 1 }] },
  { text: "Coffee", at: 2, children: [{ text: "Beans", at: 2 }, { text: "Roast", at: 3, children: [{ text: "Dark" }] }] },
];

describe("timeOf", () => {
  it("is when the sentence starts, or null without one", () => {
    expect(timeOf({ text: "", at: 3 }, sentences)).toBe(30);
    expect(timeOf({ text: "" }, sentences)).toBeNull();
    expect(timeOf({ text: "", at: 9 }, sentences)).toBeNull();
  });
});

describe("walk", () => {
  it("lists every branch with its place, in reading order", () => {
    expect(walk(map).map(({ node, path }) => `${path.join(".")} ${node.text}`)).toEqual(["0 Intro", "0.0 Hosts", "1 Coffee", "1.0 Beans", "1.1 Roast", "1.1.0 Dark"]);
    expect(nodeCount(map)).toBe(6);
  });
});

describe("playingPath", () => {
  it("is the branch that started last, the deeper one when two start together", () => {
    expect(playingPath(map, sentences, 5)).toEqual([0]);
    expect(playingPath(map, sentences, 12)).toEqual([0, 0]);
    expect(playingPath(map, sentences, 25)).toEqual([1, 0]);
    expect(playingPath(map, sentences, 99)).toEqual([1, 1]);
  });

  it("is nothing before the first one starts", () => {
    expect(playingPath([{ text: "Late", at: 4 }], sentences, 3)).toBeNull();
  });

  it("lights up the branches above the playing one", () => {
    expect(onPlayingPath([1], [1, 1])).toBe(true);
    expect(onPlayingPath([1, 1], [1, 1])).toBe(true);
    expect(onPlayingPath([1, 0], [1, 1])).toBe(false);
    expect(onPlayingPath([1, 1, 0], [1, 1])).toBe(false);
    expect(onPlayingPath([0], null)).toBe(false);
  });
});

describe("playingPoint", () => {
  it("is the point that started last, whatever order they are in", () => {
    const points = [{ text: "b", at: 3 }, { text: "a", at: 1 }, { text: "none" }];
    expect(playingPoint(points, sentences, 15)).toBe(1);
    expect(playingPoint(points, sentences, 35)).toBe(0);
    expect(playingPoint(points, sentences, 5)).toBe(-1);
  });
});

describe("folded", () => {
  it("opens a small map whole and folds a big one below the second level", () => {
    expect(folded(map).size).toBe(0);
    const big = folded(map, 3);
    expect([...big]).toEqual(["1.1"]);
  });
});

describe("toMarkdown", () => {
  it("writes the headline, the paragraph, the points and the map as a nested list with times", () => {
    const summary: Summary = {
      title: "Coffee talk",
      summary: "Two friends talk about coffee.",
      points: [{ text: "Dark roasts are less acidic", at: 3 }],
      outline: map,
      plugin: "总结和思维导图",
      source: "DeepSeek · deepseek-chat",
      lang: "en",
      stale: false,
    };
    expect(toMarkdown(summary, sentences, { points: "Key points", map: "Mind map" })).toBe(
      [
        "# Coffee talk",
        "",
        "Two friends talk about coffee.",
        "",
        "## Key points",
        "",
        "- Dark roasts are less acidic (0:30)",
        "",
        "## Mind map",
        "",
        "- Intro (0:00)",
        "  - Hosts (0:10)",
        "- Coffee (0:20)",
        "  - Beans (0:20)",
        "  - Roast (0:30)",
        "    - Dark",
        "",
      ].join("\n"),
    );
  });
});
