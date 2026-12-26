import { describe, expect, it } from "vitest";
import type { CatalogPlugin } from "./api";
import { blurb, starterPlugins, suggested } from "./starterPlugins";

const plugin = (id: string, more: Partial<CatalogPlugin> = {}): CatalogPlugin => ({
  id,
  name: id,
  author: "Shadowing",
  official: true,
  description: `${id} 的说明`,
  imports: [],
  version: "0.1.0",
  permissions: { network: [], runs: "" },
  size: 1000,
  installed: null,
  update: false,
  ...more,
});
const LIST = [plugin("youtube", { imports: ["YouTube"] }), plugin("furigana"), plugin("podcast", { imports: ["播客"] }), plugin("someone", { official: false, imports: ["X"] })];
const ids = (list: CatalogPlugin[]) => list.map((p) => p.id);

describe("starterPlugins", () => {
  it("puts the plugin for the language learnt first and leaves out others' plugins", () => {
    expect(ids(starterPlugins(LIST, "ja"))).toEqual(["furigana", "youtube", "podcast"]);
  });
  it("leaves out a plugin made for another language", () => {
    expect(ids(starterPlugins(LIST, "en"))).toEqual(["youtube", "podcast"]);
    expect(ids(starterPlugins(LIST, "other"))).toEqual(["youtube", "podcast"]);
  });
  it("still shows one for another language that is already installed", () => {
    const list = LIST.map((p) => (p.id === "furigana" ? { ...p, installed: "0.1.0" } : p));
    expect(ids(starterPlugins(list, "en"))).toEqual(["youtube", "furigana", "podcast"]);
  });
});

describe("suggested", () => {
  it("checks importers and the language's own plugin", () => {
    const on = (lang: string) => LIST.filter((p) => suggested(p, lang)).map((p) => p.id);
    expect(on("ja")).toEqual(["youtube", "furigana", "podcast", "someone"]);
    expect(on("en")).toEqual(["youtube", "podcast", "someone"]);
  });
  it("doesn't check what is installed", () => {
    expect(suggested({ ...LIST[0], installed: "0.3.0" }, "ja")).toBe(false);
  });
});

describe("blurb", () => {
  it("uses the installed summary plugin’s description for its available modes", () => {
    const installed = { ...plugin("summary"), settings: [], description: "Summary or five expressions" };
    expect(blurb(installed).text).toBe(installed.description);
    expect(blurb(plugin("summary")).name).toBe("总结和思维导图");
  });
  it("has its own words for official plugins and the list's for others", () => {
    expect(blurb(LIST[0]).name).toBe("YouTube 导入");
    expect(blurb(LIST[3])).toEqual({ name: "someone", text: "someone 的说明" });
  });
});
