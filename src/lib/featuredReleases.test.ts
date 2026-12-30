import { describe, expect, it } from "vitest";
import zh from "../../CHANGELOG.md?raw";
import en from "../../CHANGELOG.en.md?raw";
import { parseChangelog } from "./changelog";
import { featuredReleases, updateNotes } from "./featuredReleases.mjs";

describe("featured releases", () => {
  it("keeps the feature release through multiple patches, with the rest still available", () => {
    const all = ["0.35.3", "0.35.2", "0.35.1", "0.35.0", "0.34.2", "0.34.0"].map((version) => ({ version }));
    expect(featuredReleases(all)).toEqual([all[0], all[3]]);
    expect(featuredReleases(all.slice(3))).toEqual([all[3], all[5]]);
    expect(featuredReleases(all.slice(0, 3))).toEqual(all.slice(0, 2));
    expect(featuredReleases(all.slice(0, 1))).toEqual([all[0]]);
    expect(featuredReleases([])).toEqual([]);
  });

  it.each(["0.35.1", "0.35.2"])("embeds the full %s and feature notes in both languages", (version) => {
    for (const md of [zh, en]) {
      const notes = updateNotes(md, version);
      const pair = parseChangelog(notes);
      expect(pair.map((r) => r.version)).toEqual([version, "0.35.0"]);
      expect(pair).toEqual(parseChangelog(md).filter((r) => [version, "0.35.0"].includes(r.version)));
      expect(notes).not.toMatch(/^(?:## \[(?:Unreleased|未发布)\]|\[.*\]: )/m);
    }
  });

  it("fails closed on missing or empty notes", () => {
    expect(() => updateNotes(zh, "missing")).toThrow(/Missing release/);
    expect(() => updateNotes("## [0.9.0]\n\n## [0.8.0]\n- Feature", "0.9.0")).toThrow(/Empty release/);
  });
});
