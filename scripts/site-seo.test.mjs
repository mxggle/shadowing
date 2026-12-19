// 落地页的 SEO / GEO 基础检查：每页的标题、描述、canonical、hreflang、结构化数据，
// sitemap 和 llms.txt 里的地址都对得上 site/ 里的文件。每周的自动 SEO 检查也跑这个。
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SITE = join(import.meta.dirname, "..", "site");
const ORIGIN = "https://shadowing.nihongo.day";
const read = (f) => readFileSync(join(SITE, f), "utf8");
// readdirSync 在 Windows 上用 \ 分隔子文件夹，统一成 /。
const pages = readdirSync(SITE, { recursive: true })
  .map((f) => f.replaceAll("\\", "/"))
  .filter((f) => f.endsWith(".html") && !f.startsWith("api/"));
const LANG_PAGES = ["index.html", "zh-tw.html", "en.html", "ja.html", "ko.html"];

/** 页面地址（cleanUrls：/en → en.html，/ → index.html）。 */
const urlOf = (file) => (file === "index.html" ? `${ORIGIN}/` : `${ORIGIN}/${file.replace(/(\/?index)?\.html$/, "")}`);
/** 站内地址对应的文件；不是本站或不是页面时返回 null。 */
function fileOf(url) {
  if (!url.startsWith(ORIGIN)) return null;
  const path = new URL(url).pathname.replace(/^\//, "");
  if (path === "") return "index.html";
  if (existsSync(join(SITE, path, "index.html"))) return `${path}/index.html`;
  if (existsSync(join(SITE, path))) return path;
  return `${path}.html`;
}
const attr = (s, re) => s.match(re)?.[1];
const text = (h) => h.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
const jsonLd = (s) => [...s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

describe.each(pages)("%s", (file) => {
  const s = read(file);

  it("has lang, a title, a description and one h1", () => {
    expect(attr(s, /<html lang="([^"]+)"/)).toBeTruthy();
    const title = attr(s, /<title>([^<]+)<\/title>/);
    expect(title?.length).toBeGreaterThanOrEqual(10);
    expect(title?.length).toBeLessThanOrEqual(80);
    const desc = attr(s, /<meta name="description" content="([^"]+)"/);
    expect(desc?.length).toBeGreaterThanOrEqual(40);
    expect(desc?.length).toBeLessThanOrEqual(220);
    expect(s.match(/<h1[\s>]/g)?.length ?? 0).toBeLessThanOrEqual(1);
  });

  it("has a canonical pointing at itself and social tags", () => {
    expect(attr(s, /<link rel="canonical" href="([^"]+)"/)).toBe(urlOf(file));
    expect(attr(s, /<meta property="og:url" content="([^"]+)"/)).toBe(urlOf(file));
    for (const p of ["og:title", "og:description", "og:image"]) expect(s).toContain(`property="${p}"`);
  });

  it("has valid JSON-LD, and FAQ answers match the visible FAQ", () => {
    const blocks = jsonLd(s);
    const faq = blocks.find((b) => b["@type"] === "FAQPage");
    if (!faq) return;
    const visible = [...s.matchAll(/<details><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p><\/details>/g)].map((m) => [text(m[1]), text(m[2])]);
    expect(faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text])).toEqual(visible);
  });
});

describe("language versions", () => {
  it("list each other (and x-default) as hreflang alternates", () => {
    const expected = LANG_PAGES.map((f) => urlOf(f)).sort();
    for (const f of LANG_PAGES) {
      const s = read(f);
      const alts = [...s.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)];
      expect(alts.filter((m) => m[1] !== "x-default").map((m) => m[2]).sort(), f).toEqual(expected);
      expect(alts.some((m) => m[1] === "x-default"), f).toBe(true);
    }
  });

  it("each describe the app as a SoftwareApplication with an FAQ", () => {
    for (const f of LANG_PAGES) {
      const types = jsonLd(read(f)).map((b) => b["@type"]);
      expect(types, f).toContain("SoftwareApplication");
      expect(types, f).toContain("FAQPage");
    }
  });
});

describe("sitemap.xml and robots.txt", () => {
  const sitemap = read("sitemap.xml");
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

  it("lists every page, and only pages that exist", () => {
    for (const loc of locs) expect(existsSync(join(SITE, fileOf(loc))), loc).toBe(true);
    for (const f of pages) expect(locs, f).toContain(urlOf(f));
  });

  it("robots.txt allows crawling and points at the sitemap", () => {
    const robots = read("robots.txt");
    expect(robots).toMatch(/^Allow: \/$/m);
    expect(robots).not.toMatch(/^Disallow: \/$/m);
    expect(robots).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
  });
});

describe("llms.txt", () => {
  const llms = read("llms.txt");

  it("starts with the name and a one-paragraph summary", () => {
    expect(llms).toMatch(/^# Shadowing\n\n> .{80,}/);
  });

  it("links only to pages that exist", () => {
    const links = [...llms.matchAll(/\]\((https:[^)]+)\)/g)].map((m) => m[1]).filter((u) => u.startsWith(ORIGIN));
    expect(links.length).toBeGreaterThan(0);
    for (const u of links) expect(existsSync(join(SITE, fileOf(u))), u).toBe(true);
  });

  it("does not claim the plugins are sandboxed", () => {
    expect(llms.replace(/not sandboxed/gi, "")).not.toMatch(/sandbox/i);
  });
});

describe("blog", () => {
  const posts = pages.filter((f) => f.startsWith("blog/") && f !== "blog/index.html");
  const index = existsSync(join(SITE, "blog/index.html")) ? read("blog/index.html") : "";

  it.each(posts)("%s is listed on /blog and marked up as a BlogPosting", (f) => {
    const slug = f.replace(/^blog\//, "").replace(/\.html$/, "");
    expect(index).toContain(`href="/blog/${slug}"`);
    const post = jsonLd(read(f)).find((b) => b["@type"] === "BlogPosting");
    expect(post?.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(post?.url).toBe(urlOf(f));
  });
});

// 插件页的列表是 JS 从 plugins.json 画的；不跑 JS 的爬虫和 AI 只能看到 <noscript> 里的静态列表。
describe("plugins.html static list", () => {
  it("names every plugin in plugins.json", () => {
    const s = read("plugins.html");
    const list = s.match(/<ul class="status" id="static-plugins">([\s\S]*?)<\/ul>/)?.[1] ?? "";
    const { plugins } = JSON.parse(read("plugins.json"));
    for (const p of plugins) expect(list, `plugins.html 的 <noscript> 列表里缺少「${p.name}」`).toContain(`<b>${p.name}</b>`);
  });
});
