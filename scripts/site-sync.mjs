#!/usr/bin/env node
// The landing pages describe the latest public release, even while the next one is being built.
//   release <assets.json>  — gh release view --json tagName,assets,isDraft,isPrerelease
//                            (scripts/site-after-release.sh). Also updates the plugin catalog.
//   changelog              — regenerate all five pages from the pinned release in site/release.json.
//   check                  — verify the same pages offline without writing files.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("..", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const write = (path, text) => writeFileSync(new URL(path, root), text);
const REPO = "https://github.com/mxggle/shadowing";

/** The CHANGELOG's versions, newest first: { version, date, body }. */
export function versions(changelog) {
  const out = [];
  for (const part of changelog.split(/^## /m).slice(1)) {
    const head = part.match(/^\[(\d+\.\d+\.\d+)\] - (\d{4}-\d{2}-\d{2})/);
    if (head) out.push({ version: head[1], date: head[2], body: part.slice(part.indexOf("\n") + 1) });
  }
  return out;
}

const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** `code` and plain text: the list shows prose, not markdown. */
const prose = (s) => escape(s.replace(/`([^`]*)`/g, "$1").replace(/\*\*([^*]*)\*\*/g, "$1"));

/** The first bullet of a version: its bold title (may be empty) and the rest. */
function firstBullet(body) {
  const bullet = body.split("\n").find((l) => l.startsWith("- "))?.slice(2).trim() ?? "";
  const titled = bullet.match(/^\*\*([^*]+)\*\*[：:]\s*(.*)$/);
  return titled ? { title: titled[1], rest: titled[2] } : { title: "", rest: bullet };
}

const pages = {
  index: { more: "查看更新内容", count: (n, d) => `${chineseNumber(d)}天发了${chineseNumber(n)}个版本，` },
  "zh-tw": { more: "查看更新內容", count: (n, d) => `${chineseNumber(d)}天推出${chineseNumber(n)}個版本，` },
  en: { more: "What’s new", count: (n, d) => `${n} releases in ${d} days.` },
  ja: { more: "更新内容を見る", count: (n, d) => `${d}日間で${n}バージョン。` },
  ko: { more: "업데이트 내용", count: (n, d) => `${d}일 동안 ${n}번 출시.` },
};

function shortDate(date, lang) {
  const [, m, d] = date.split("-").map(Number);
  if (lang === "en") return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(date));
  if (lang === "ja") return `${m}月${d}日`;
  if (lang === "ko") return `${m}월 ${d}일`;
  return `${m} 月 ${d} 日`;
}

/** Keep existing translations. For a missing translation, link to this release, never to a different version. */
export function updateLine({ version, date, body }, lang = "index") {
  const { title, rest } = firstBullet(body);
  const english = lang === "en";
  const sentence = rest.match(english ? /^.*?[.!?](?=\s|$)/ : /^.*?[。！？](?=\s|$|[^）」』])/)?.[0] ?? rest;
  let text = `${title ? `<b>${prose(title)}${english ? "." : "。"}</b>${english ? " " : ""}` : ""}${prose(sentence)}`;
  if (!text || (lang !== "index" && !english)) {
    text = `<a href="${REPO}/releases/tag/v${version}">${pages[lang].more}</a>`;
  }
  return `<li><span class="v">${version}</span><time datetime="${date}">${shortDate(date, lang)}</time><p>${text}</p></li>`;
}

const CHINESE_NUMBERS = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
/** 19 → 十九, 24 → 二十四, 100+ stays digits. */
export function chineseNumber(n) {
  if (n < 10) return CHINESE_NUMBERS[n];
  if (n >= 100) return String(n);
  const [tens, ones] = [Math.floor(n / 10), n % 10];
  return `${tens === 1 ? "" : CHINESE_NUMBERS[tens]}十${ones ? CHINESE_NUMBERS[ones] : ""}`;
}

/** Freeze the release facts at publication time. A newer CHANGELOG entry can still be a draft. */
export function publishedInfo(release, changelog) {
  if (release.isDraft !== false || release.isPrerelease !== false || !/^v\d+\.\d+\.\d+$/.test(release.tagName)) {
    throw new Error("Expected a published stable release");
  }
  const all = versions(changelog);
  const at = all.findIndex((v) => `v${v.version}` === release.tagName);
  if (at < 0) throw new Error(`Missing CHANGELOG entry for ${release.tagName}`);
  const { version, date } = all[at];
  const days = Math.round((Date.parse(date) - Date.parse(all.at(-1).date)) / 86_400_000) + 1;
  const dmg = release.assets.find((a) => a.name === "Shadowing-macos-arm64.dmg");
  if (!dmg?.size) throw new Error("Missing release download");
  return { version, date, days, count: all.length - at, macOSBytes: dmg.size };
}

const topRow = /(<ol class="log">\s*<li><span class="v">)(\d+\.\d+(?:\.\d+)?)<\/span><time datetime="[\d-]+">[^<]*<\/time><p>/;

/** Match each slot exactly once so a layout edit cannot quietly break release sync. */
function replaceOne(html, pattern, render) {
  if (html.match(new RegExp(pattern, "g"))?.length !== 1) throw new Error(`Missing or duplicate landing page field: ${pattern}`);
  return html.replace(pattern, render);
}

export function syncChangelog(html, info, lang, changelog) {
  const { version, date, days, count, macOSBytes } = info;
  const top = html.match(topRow)?.[2];
  if (!top || newerThan(top, version)) throw new Error(`Invalid or newer release list: ${top}`);
  const copy = pages[lang];
  let out = html;
  if (newerThan(version, top)) {
    const newer = versions(changelog).filter((v) => !newerThan(v.version, version) && newerThan(v.version, top));
    if (newer[0]?.version !== version) throw new Error(`Missing changelog entry for ${lang} ${version}`);
    const lines = newer.map((v) => `        ${updateLine(v, lang)}\n`).join("");
    out = out.replace(/(<ol class="log">\r?\n)/, (open) => open + lines);
  }
  out = replaceOne(out, topRow, (_, start, old) => {
    if (newerThan(version, old)) throw new Error(`Could not insert ${version}`);
    return `${start}${version}</span><time datetime="${date}">${shortDate(date, lang)}</time><p>`;
  });
  // Use the current row's short title for any kind of release, including fixes.
  const row = out.match(topRow);
  const title = out.slice(row.index + row[0].length).match(/^<b>([^<]+)<\/b>/)?.[1].replace(/[。.]+$/, "");
  const summary = title && title.length <= 42 ? title : copy.more;
  out = replaceOne(out, /<a class="news" href="[^"]*"><b>[^<]*<\/b>[^<]*<svg/,
    () => `<a class="news" href="#updates"><b>v${version}</b>${summary}<svg`);
  out = replaceOne(out, /(<h2 id="updates-title"><span class="ph">)[^<]*(<\/span>)/,
    (_, start, end) => start + copy.count(count, days) + end);
  return replaceOne(out, /(<span data-app-version>v)[\d.]+( · [^<\d]*)\d+( MB<\/span>)/,
    (_, start, middle, end) => start + version + middle + Math.round(macOSBytes / 1e6) + end);
}

/** "0.14.0" vs the list's "0.13" (a label: patch 0 left out). */
function newerThan(version, label) {
  const parts = (v) => [...v.split(".").map(Number), 0, 0].slice(0, 3);
  const [a, b] = [parts(version), parts(label)];
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

/** What a manifest's importers import from (their titles) and the link patterns they take (the app suggests the plugin for those). */
function importers(manifest) {
  const list = manifest.contributes?.importers ?? [];
  return { imports: list.map((i) => i.title), match: list.flatMap((i) => i.match ?? []) };
}

/** The manifest's translations of the texts a listed plugin shows. */
function locales(entry, manifest) {
  const shown = new Set([entry.name, entry.description, ...(entry.imports ?? []), entry.permissions?.runs]);
  const kept = Object.entries(manifest.locales ?? {}).map(([lang, words]) => [lang, Object.fromEntries(Object.entries(words).filter(([text]) => shown.has(text)))]);
  return kept.length ? { locales: Object.fromEntries(kept) } : {};
}

const PLUGIN_ZIP = /^Shadowing-(.+)-plugin-(\d+\.\d+\.\d+)-(macos-arm64|windows-x86_64)\.zip$/;
const PLATFORM = { "macos-arm64": "darwin-arm64", "windows-x86_64": "windows-x86_64" };

/**
 * plugins.json with the plugin zips of a published release: an entry whose version is older than the zip's
 * moves to it (packages replaced), a plugin not listed yet gets an entry from its manifest. `manifests` maps
 * a zip's name part ("Furigana") to { folder, manifest }.
 */
export function syncPlugins(list, release, manifests, today) {
  const zips = {};
  for (const asset of release.assets) {
    const m = asset.name.match(PLUGIN_ZIP);
    if (!m || !manifests[m[1]] || !asset.digest?.startsWith("sha256:")) continue;
    const { folder, manifest } = manifests[m[1]];
    if (manifest.version !== m[2]) continue;
    (zips[manifest.id] ??= { folder, manifest, packages: {} }).packages[PLATFORM[m[3]]] = {
      url: `${REPO}/releases/download/${release.tagName}/${asset.name}`,
      sha256: asset.digest.slice("sha256:".length),
      size: asset.size,
    };
  }
  const plugins = list.plugins.map((p) => {
    const z = zips[p.id];
    if (!z || p.version === z.manifest.version) return p;
    const { match } = importers(z.manifest);
    const entry = {
      ...p,
      description: z.manifest.description?.slice(0, 200) ?? p.description,
      version: z.manifest.version,
      minAppVersion: z.manifest.minAppVersion ?? p.minAppVersion,
      released: today,
      ...(match.length ? { match } : {}),
      packages: z.packages,
    };
    return { ...entry, ...locales(entry, z.manifest) };
  });
  for (const [id, z] of Object.entries(zips)) {
    if (plugins.some((p) => p.id === id)) continue;
    const m = z.manifest;
    const { imports, match } = importers(m);
    const entry = {
      id,
      name: m.name,
      author: m.author,
      official: m.author === "Shadowing",
      description: m.description.slice(0, 200),
      ...(imports.length ? { imports } : {}),
      ...(match.length ? { match } : {}),
      source: `${REPO}/tree/main/plugins/${z.folder}`,
      version: m.version,
      minAppVersion: m.minAppVersion ?? "0.9.0",
      released: today,
      permissions: { network: m.permissions?.network ?? [], runs: m.permissions?.runs ?? "", ...(m.contributes?.summarizers?.length ? { ai: true } : {}) },
      packages: z.packages,
    };
    plugins.push({ ...entry, ...locales(entry, m) });
  }
  return { ...list, plugins };
}

function syncPages(release, check) {
  const current = JSON.parse(read("site/release.json"));
  const zh = read("CHANGELOG.md");
  const info = release ? publishedInfo(release, zh) : current;
  if (newerThan(current.version, info.version)) throw new Error("Refusing to roll back the website");
  const edits = [];
  for (const lang of Object.keys(pages)) {
    const path = `site/${lang}.html`;
    const html = read(path);
    const result = syncChangelog(html, info, lang, lang === "en" ? read("CHANGELOG.en.md") : zh);
    if (html !== result) edits.push([path, result]);
  }
  if (check && edits.length) throw new Error(`Out of sync with site/release.json: ${edits.map(([path]) => path).join(", ")}`);
  if (release) write("site/release.json", JSON.stringify(info, null, 2) + "\n");
  for (const [path, result] of edits) write(path, result);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [mode, file] = process.argv.slice(2);
  if (mode === "changelog" || mode === "check") {
    syncPages(null, mode === "check");
  } else if (mode === "release" && file) {
    const release = JSON.parse(readFileSync(file, "utf8"));
    // The zip's name part for each plugin folder, as scripts/release-plugins.sh names them.
    const entries = read("scripts/release-plugins.sh").match(/release_plugins=\(([^)]*)\)/)[1].trim().split(/\s+/);
    const manifests = Object.fromEntries(
      entries.map((e) => {
        const [folder, name] = e.split(":");
        return [name, { folder, manifest: JSON.parse(read(`plugins/${folder}/manifest.json`)) }];
      }),
    );
    const today = new Date().toISOString().slice(0, 10);
    const list = syncPlugins(JSON.parse(read("site/plugins.json")), release, manifests, today);
    syncPages(release, false);
    write("site/plugins.json", `${JSON.stringify(list, null, 2)}\n`);
  } else {
    console.error("usage: node scripts/site-sync.mjs check | changelog | release <assets.json>");
    process.exit(1);
  }
}
