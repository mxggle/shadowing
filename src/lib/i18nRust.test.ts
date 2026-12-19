// The Rust side's text in Traditional Chinese, Japanese and Korean (src-tauri/i18n/<lang>.json,
// read by src-tauri/src/i18n/table.rs): every tr!/pick/Text::new string in the code has an entry
// with the same slots, and no entry is left for text the code no longer has.
import { describe, expect, it } from "vitest";
import { rustSlots, rustStrings } from "../../scripts/rust-strings.mjs";
import zhHant from "../../src-tauri/i18n/zh-Hant.json";
import ja from "../../src-tauri/i18n/ja.json";
import ko from "../../src-tauri/i18n/ko.json";

const SOURCES = import.meta.glob<string>(["../../src-tauri/src/**/*.rs", "!../../src-tauri/src/i18n.rs"], {
  query: "?raw",
  import: "default",
  eager: true,
});
const TABLES: Record<string, Record<string, string>> = { "zh-Hant": zhHant, ja, ko };

const strings = new Map<string, string>();
for (const [path, src] of Object.entries(SOURCES)) for (const s of rustStrings(src, path.slice(6))) strings.set(s.zh, s.file);

describe("the Rust text in every language", () => {
  it("finds the strings", () => {
    expect(strings.size).toBeGreaterThan(200);
    expect(rustStrings('tr!(\n  "无法写入：{e}",\n  "Couldn\'t write: {e}"\n)')).toEqual([{ zh: "无法写入：{e}", en: "Couldn't write: {e}", file: "" }]);
    expect(rustStrings('crate::i18n::pick(os("这台 Mac", "这台电脑"), os("this Mac", "this PC"))').map((s) => s.zh)).toEqual(["这台 Mac", "这台电脑"]);
    expect(rustSlots("还需 {need:.1} GB，{} 和 {{x}} {e}")).toEqual(["#0", "e", "need"]);
  });

  it("has every string in every language, with the same slots", () => {
    for (const [lang, table] of Object.entries(TABLES)) {
      const missing = [...strings].filter(([zh]) => !(zh in table)).map(([zh, file]) => `${lang} ${file}: ${zh}`);
      expect(missing).toEqual([]);
      const wrong = Object.entries(table).filter(([zh, text]) => rustSlots(zh).join() !== rustSlots(text).join());
      expect(wrong.map(([zh]) => `${lang}: ${zh}`)).toEqual([]);
    }
  });

  it("has nothing left for text the code no longer has", () => {
    for (const [lang, table] of Object.entries(TABLES)) expect(Object.keys(table).filter((zh) => !strings.has(zh)).map((zh) => `${lang}: ${zh}`)).toEqual([]);
  });
});
