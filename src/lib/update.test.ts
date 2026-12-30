import { describe, expect, it } from "vitest";
import { updateReleases, percent } from "./update";

describe("updateReleases", () => {
  const notes = [
    "### 新增",
    "- 学习记录（顶栏的**图表**按钮）：今天练了多久。",
    "  - 只算真正在练的时间。",
    "- 按 `L` 循环，见 [说明](https://example.com)。",
    "",
    "### 修复",
    "- 第三条",
    "* 第四条",
    "- 第五条",
  ].join("\n");

  it("preserves old notes, including nested points and lines after the fourth", () => {
    const [release] = updateReleases(notes, "0.35.1");
    expect(release.version).toBe("0.35.1");
    expect(release.groups.flatMap((g) => g.items)).toHaveLength(5);
    expect(release.groups[0].items[0].children[0].text[0].text).toBe("只算真正在练的时间。");
    expect(release.groups[0].items[1].text.map((run) => run.text).join("")).toBe("按 L 循环，见 说明。");
    expect(updateReleases(null, "0.35.1")).toEqual([]);
  });

  it("keeps paired notes separate without inventing a third entry", () => {
    const paired = "## [0.35.1]\n- Fix\n## [0.35.0]\n- Library";
    expect(updateReleases(paired, "0.35.1").map((r) => r.version)).toEqual(["0.35.1", "0.35.0"]);
  });
});

describe("percent", () => {
  it("rounds down and caps at 100", () => {
    expect(percent(499, 1000)).toBe(49);
    expect(percent(1200, 1000)).toBe(100);
  });

  it("is unknown without a size", () => {
    expect(percent(10, null)).toBeNull();
    expect(percent(10, 0)).toBeNull();
  });
});
