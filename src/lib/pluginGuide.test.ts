import { describe, expect, it } from "vitest";
import { addedPlugin, sampleReadings } from "./pluginGuide";

const youtube = { id: "youtube", problem: null };
const podcast = { id: "podcast", problem: null };

describe("post-install guide", () => {
  it("opens only for a new, usable plugin from the folder", () => {
    expect(addedPlugin([youtube], [podcast, youtube])).toBe("podcast");
    expect(addedPlugin([youtube], [{ ...youtube }])).toBeUndefined();
    expect(addedPlugin([], [{ ...podcast, problem: "broken" }])).toBeUndefined();
  });
  it("doesn't pick another plugin installed in the background", () => {
    expect(addedPlugin([], [youtube, podcast], "podcast")).toBe("podcast");
    expect(addedPlugin([], [youtube], "podcast")).toBeUndefined();
  });
  it("previews only known reading styles", () => {
    expect(sampleReadings("hiragana")).toEqual(["きょう", "てんき"]);
    expect(sampleReadings("katakana")).toEqual(["キョウ", "テンキ"]);
    expect(sampleReadings("romaji")).toEqual(["kyou", "tenki"]);
    expect(sampleReadings("unknown")).toEqual([]);
  });
});
