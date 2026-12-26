import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { chineseNumber, publishedInfo, syncChangelog, syncPlugins, updateLine, versions } from "./site-sync.mjs";

const changelog = `# 更新日志

## [未发布]

## [0.14.0] - 2026-10-28

### 新增
- **插件标注**：插件能在句子上标注了。日语注音插件在汉字上方标出读音。
  - 细节

## [0.13.1] - 2026-10-27

### 修复
- 修好了 \`latest.json\` 的问题。还有别的。

## [0.13.0] - 2026-10-27

### 新增
- **视频**：能放视频了。

## [0.1.0] - 2026-10-09
- 第一个公开版本。
`;

const release = {
  tagName: "v0.14.0", isDraft: false, isPrerelease: false,
  assets: [{ name: "Shadowing-macos-arm64.dmg", size: 12_200_000 }],
};
const info = publishedInfo(release, changelog);
const html = `<a class="news" href="#windows"><b>0.11 新增</b>Windows 版<svg class="i"></svg></a>
<h2 id="updates-title"><span class="ph">十九天发了十六个版本，</span><span class="ph">还在快速长大。</span></h2>
      <ol class="log">
        <li><span class="v">0.13</span><time datetime="2026-10-27">10 月 27 日</time><p><b>视频。</b>能放视频了。</p></li>
      </ol>
<span data-app-version>v0.14.0 · 约 11 MB</span>`;

describe("site-sync", () => {
  it("reads the versions, newest first", () => {
    expect(versions(changelog).map((v) => v.version)).toEqual(["0.14.0", "0.13.1", "0.13.0", "0.1.0"]);
  });

  it("makes a line from the first bullet", () => {
    const [v14, v131] = versions(changelog);
    expect(updateLine(v14)).toBe(
      '<li><span class="v">0.14.0</span><time datetime="2026-10-28">10 月 28 日</time><p><b>插件标注。</b>插件能在句子上标注了。</p></li>',
    );
    expect(updateLine(v131)).toContain('<span class="v">0.13.1</span>');
    expect(updateLine(v131)).toContain("<p>修好了 latest.json 的问题。</p>");
  });

  it("adds the versions the list doesn't have, and counts again", () => {
    const out = syncChangelog(html, info, "index", changelog);
    expect(out.match(/class="v">([^<]+)/g)).toEqual(['class="v">0.14.0', 'class="v">0.13.1', 'class="v">0.13']);
    expect(out).toContain("二十天发了四个版本，");
    expect(out).toContain('<a class="news" href="#updates"><b>v0.14.0</b>插件标注<svg class="i">');
    expect(out).toContain("v0.14.0 · 约 12 MB");
    expect(syncChangelog(out, info, "index", changelog)).toBe(out);
  });

  it("shows a fix even without a bold title, and excludes versions still in preparation", () => {
    const fix = publishedInfo({ ...release, tagName: "v0.13.1" }, changelog);
    expect(fix).toMatchObject({ version: "0.13.1", date: "2026-10-27", count: 3, days: 19 });
    const out = syncChangelog(html, fix, "index", changelog);
    expect(out).toContain("<b>v0.13.1</b>查看更新内容");
    expect(out).toContain("v0.13.1 · 约 12 MB");
    expect(out).not.toContain("0.14");
    expect(out).not.toContain("插件标注");
  });

  it("uses the latest improvement even if the preceding release added a feature", () => {
    const improved = changelog.replace("### 新增", "### 改进");
    const out = syncChangelog(html, info, "index", improved);
    expect(out).toContain("<b>v0.14.0</b>插件标注");
    const manual = out.replace('<span class="v">0.14.0', '<span class="v">0.14')
      .replace("<b>插件标注。</b>", "<b>手写介绍。</b>");
    const normalized = syncChangelog(manual, info, "index", improved);
    expect(normalized).toContain("<b>v0.14.0</b>手写介绍");
    expect(normalized.match(/class="v">0.14.0</g)).toHaveLength(1);
  });

  it("localizes new entries or links to the exact published notes until translated", () => {
    const english = changelog.replace("- **插件标注**：插件能在句子上标注了。日语注音插件在汉字上方标出读音。",
      "- **Annotations**: read along. This sentence is omitted.");
    const en = syncChangelog(html.replace("约 ", "~"), info, "en", english);
    expect(en).toContain("<b>v0.14.0</b>Annotations");
    expect(en).toContain("v0.14.0 · ~12 MB");
    expect(en).toContain("4 releases in 20 days.");
    expect(en).toContain("Oct 28</time><p><b>Annotations.</b> read along.");
    expect(en).not.toContain("omitted");
    for (const lang of ["ja", "ko", "zh-tw"]) {
      const out = syncChangelog(html, info, lang, changelog);
      expect(out).toContain("https://github.com/mxggle/shadowing/releases/tag/v0.14.0");
      expect(out).not.toContain("插件标注");
      expect(syncChangelog(out, info, lang, changelog)).toBe(out);
    }
  });

  it("rejects drafts, prereleases, missing downloads, unknown versions and older tags", () => {
    for (const change of [{ isDraft: true }, { isPrerelease: true }, { assets: [] }, { tagName: "v0.15.0" }]) {
      expect(() => publishedInfo({ ...release, ...change }, changelog)).toThrow();
    }
    expect(() => syncChangelog(html, { ...info, version: "0.12.0" }, "index", changelog)).toThrow();
    expect(() => syncChangelog(html.replace("data-app-version", ""), info, "index", changelog)).toThrow();
  });

  it.each(["index", "en", "zh-tw", "ja", "ko"])("keeps %s in sync with the published website snapshot", (lang) => {
    const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
    const current = JSON.parse(read("site/release.json"));
    const page = read("site/" + lang + ".html");
    const log = read(lang === "en" ? "CHANGELOG.en.md" : "CHANGELOG.md");
    expect(syncChangelog(page, current, lang, log)).toBe(page);
    expect(page).toContain('<b>v' + current.version + '</b>');
    expect(page).toContain('<span data-app-version>v' + current.version + ' · ');
    expect(page).toContain('<span class="v">' + current.version + '</span><time datetime="' + current.date + '">');
  });

  it("counts in Chinese", () => {
    expect([3, 10, 16, 19, 20, 24, 120].map(chineseNumber)).toEqual(["三", "十", "十六", "十九", "二十", "二十四", "120"]);
  });

  it("puts a release's plugin zips in the list", () => {
    const list = {
      version: 1,
      plugins: [{ id: "youtube", version: "0.3.0", minAppVersion: "0.9.0", released: "2026-10-27", packages: { old: true } }],
    };
    const asset = (name, size = 10) => ({ name, size, digest: `sha256:${"a".repeat(64)}` });
    const release = {
      tagName: "v0.14.0",
      assets: [
        asset("Shadowing-YouTube-plugin-0.3.0-macos-arm64.zip"),
        asset("Shadowing-Furigana-plugin-0.1.0-macos-arm64.zip", 11_000_000),
        asset("Shadowing-Furigana-plugin-0.1.0-windows-x86_64.zip", 12_000_000),
        asset("Shadowing-macos-arm64.dmg", 11_400_000),
      ],
    };
    const manifests = {
      YouTube: { folder: "youtube", manifest: { id: "youtube", version: "0.3.0" } },
      Furigana: {
        folder: "furigana",
        manifest: { id: "furigana", name: "日语注音", author: "Shadowing", description: "注音", version: "0.1.0", minAppVersion: "0.14.0", permissions: { network: [], runs: "x" } },
      },
    };
    const out = syncPlugins(list, release, manifests, "2026-10-28");
    expect(out.plugins[0]).toBe(list.plugins[0]); // same version: left alone
    expect(out.plugins[1]).toMatchObject({ id: "furigana", official: true, version: "0.1.0", minAppVersion: "0.14.0", released: "2026-10-28" });
    expect(out.plugins[1].packages["windows-x86_64"]).toEqual({
      url: "https://github.com/mxggle/shadowing/releases/download/v0.14.0/Shadowing-Furigana-plugin-0.1.0-windows-x86_64.zip",
      sha256: "a".repeat(64),
      size: 12_000_000,
    });
  });

  it("updates the description and translations when a plugin gains a new mode", () => {
    const list = { version: 1, plugins: [{ id: "summary", name: "总结", description: "旧介绍", version: "0.1.0" }] };
    const release = { tagName: "v0.34.0", assets: [{ name: "Shadowing-Summary-plugin-0.2.0-macos-arm64.zip", size: 10, digest: `sha256:${"a".repeat(64)}` }] };
    const manifest = {
      id: "summary", version: "0.2.0", minAppVersion: "0.34.0", description: "总结和表达",
      locales: { en: { 总结和表达: "Summary and expressions", 生成内容: "Generate" } },
    };
    const out = syncPlugins(list, release, { Summary: { folder: "summary", manifest } }, "2026-12-26");
    expect(out.plugins[0]).toMatchObject({ description: manifest.description, version: "0.2.0", minAppVersion: "0.34.0" });
    expect(out.plugins[0].locales).toEqual({ en: { 总结和表达: "Summary and expressions" } });
  });

  it("lists what a new importer plugin imports and the links it takes", () => {
    const release = { tagName: "v0.23.0", assets: [{ name: "Shadowing-Podcast-plugin-0.1.0-macos-arm64.zip", size: 9, digest: `sha256:${"b".repeat(64)}` }] };
    const manifest = {
      id: "podcast",
      name: "播客导入",
      author: "Shadowing",
      description: "播客",
      version: "0.1.0",
      minAppVersion: "0.23.0",
      contributes: { importers: [{ id: "episode", title: "播客", match: ["https://podcasts.apple.com/*", "https://*/*.mp3*"] }] },
      locales: { en: { 播客: "Podcasts", 播客导入: "Podcast import", 某个选项: "An option" } },
    };
    const out = syncPlugins({ version: 1, plugins: [] }, release, { Podcast: { folder: "podcast", manifest } }, "2026-12-10");
    expect(out.plugins[0]).toMatchObject({ id: "podcast", imports: ["播客"], match: ["https://podcasts.apple.com/*", "https://*/*.mp3*"], minAppVersion: "0.23.0" });
    // Only the texts the list shows.
    expect(out.plugins[0].locales).toEqual({ en: { 播客: "Podcasts", 播客导入: "Podcast import" } });
  });
});
