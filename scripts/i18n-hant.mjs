#!/usr/bin/env node
// Writes the Traditional Chinese interface from the Simplified: src/i18n/zh-Hant.ts (every key the
// English has) and src-tauri/i18n/zh-Hant.json (every Rust string, scripts/rust-strings.mjs).
// OpenCC converts to Taiwan wording (資料夾, 音訊, 影片); BEFORE and AFTER below put right what it
// gets wrong for this app. Run it after adding or changing Chinese text: node scripts/i18n-hant.mjs
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import OpenCC from "opencc-js";
import { createServer } from "vite";
import { rustStrings } from "./rust-strings.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const convert = OpenCC.Converter({ from: "cn", to: "twp" });

/** Words this app means in one sense, put right in the Simplified before OpenCC sees them. */
const BEFORE = [
  ["文件夹", "资料夹"],
  ["文件", "档案"],
  ["循环", "循環"],
  ["查找", "寻找"],
  ["替换", "取代"],
  ["意见反馈", "意见回馈"],
  ["反馈", "回馈"],
  ["示例", "范例"],
  ["全屏", "全萤幕"],
  ["音视频直链", "影音档连结"],
  ["播客", "Podcast"],
  ["访问权限", "存取权限"],
];

/** What OpenCC gets wrong for this app, put right in its output. */
const AFTER = [
  ["思維導圖", "心智圖"],
  ["這臺", "這台"],
  ["臺階", "台階"],
  ["鑰匙串", "鑰匙圈"],
  ["撤銷", "復原"],
  ["質量", "品質"],
  ["文本", "文字"],
  ["許可權", "權限"],
  ["迴圈", "循環"],
  ["憑據管理器", "認證管理員"],
  ["後臺", "背景"],
];

export function toHant(text) {
  let out = text;
  for (const [from, to] of BEFORE) out = out.split(from).join(to);
  out = convert(out);
  for (const [from, to] of AFTER) out = out.split(from).join(to);
  // "Podcast" (for 播客) sits between Chinese characters with a space either side, as Latin words do here.
  return out.replace(/(?<=[\u4e00-\u9fff])Podcast/g, " Podcast").replace(/Podcast(?=[\u4e00-\u9fff])/g, "Podcast ");
}

const literal = (s) => JSON.stringify(s);

async function frontEnd() {
  const vite = await createServer({ root, logLevel: "error", server: { middlewareMode: true }, appType: "custom" });
  try {
    const { en } = await vite.ssrLoadModule("/src/i18n/en.ts");
    const lines = Object.keys(en).map((zh) => `  ${literal(zh)}: ${literal(toHant(zh))},`);
    const out = [
      "// Traditional Chinese for the interface, written by scripts/i18n-hant.mjs from the Simplified keys",
      "// (OpenCC to Taiwan wording, with the script's BEFORE and AFTER). Don't edit by hand: change those and run it again.",
      'import type { Dict } from "../lib/i18n";',
      "",
      "export const zhHant: Dict = {",
      ...lines,
      "};",
      "",
    ];
    writeFileSync(join(root, "src/i18n/zh-Hant.ts"), out.join("\n"));
    return lines.length;
  } finally {
    await vite.close();
  }
}

function rust() {
  const src = join(root, "src-tauri/src");
  const table = {};
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith(".rs") && path !== join(src, "i18n.rs"))
        for (const s of rustStrings(readFileSync(path, "utf8"), path)) table[s.zh] = toHant(s.zh);
    }
  };
  walk(src);
  writeFileSync(join(root, "src-tauri/i18n/zh-Hant.json"), JSON.stringify(table, null, 2) + "\n");
  return Object.keys(table).length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const keys = await frontEnd();
  console.log(`zh-Hant: ${keys} interface keys, ${rust()} Rust strings`);
}
