import { afterEach, describe, expect, it } from "vitest";
import { setLang, t, type Lang } from "./i18n";
import { en } from "../i18n/en";
import { SUPPORT, WECHAT_QR, wechatFirst } from "./support";

afterEach(() => setLang("zh"));

const LANGS: Lang[] = ["zh", "zh-Hant", "en", "ja", "ko"];
const raw = (files: Record<string, string>) => Object.values(files)[0] ?? "";
const ENTRY = raw(import.meta.glob<string>("../components/SupportEntry.tsx", { query: "?raw", import: "default", eager: true }));
const SHEET = raw(import.meta.glob<string>("../components/SupportSheet.tsx", { query: "?raw", import: "default", eager: true }));
const RUST = raw(import.meta.glob<string>("../../src-tauri/src/support.rs", { query: "?raw", import: "default", eager: true }));
const SOURCES = import.meta.glob<string>(["../**/*.{ts,tsx}", "!../**/*.test.{ts,tsx}"], { query: "?raw", import: "default", eager: true });
const PICTURES = import.meta.glob("../../public/support/*");
const source = (path: string) => SOURCES[`../${path}`] ?? "";

describe("请开发者喝杯咖啡", () => {
  it("has every line in every interface language", () => {
    for (const lang of LANGS) {
      setLang(lang);
      for (const [name, key] of Object.entries(SUPPORT)) {
        expect(t(key), `${lang}.${name}`).toMatch(/\S/);
        if (lang === "en") expect(en[key], name).toBeTypeOf("string");
      }
    }
  });

  it("stays thankful, not commercial, and never names the developer", () => {
    for (const lang of LANGS) {
      setLang(lang);
      const text = Object.values(SUPPORT)
        .map((key) => t(key))
        .join("\n");
      expect(text).not.toMatch(/收款|付款|打赏|价格|会员|购买|harry/i);
      expect(text).not.toMatch(/\b(pay|payment|price|purchase|premium|subscribe|tip jar|harry)\b/i);
    }
  });

  it("opens on the WeChat code only in Simplified Chinese", () => {
    expect(LANGS.filter(wechatFirst)).toEqual(["zh"]);
  });

  it("uses Katachi's Buy Me a Coffee page, fixed in Rust, and ships the WeChat code", () => {
    expect(RUST).toContain('const BUY_ME_A_COFFEE: &str = "https://buymeacoffee.com/nihongoday";');
    expect(Object.keys(PICTURES)).toContain(`../../public${WECHAT_QR}`);
  });

  it("puts Buy Me a Coffee before the WeChat code in the sheet", () => {
    expect(SHEET.indexOf("SUPPORT.buyMeACoffee")).toBeGreaterThan(-1);
    expect(SHEET.indexOf("SUPPORT.buyMeACoffee")).toBeLessThan(SHEET.indexOf("<WechatCode />"));
  });

  it("never opens by itself, and loads the sheet only when it's opened", () => {
    expect(ENTRY).not.toMatch(/useEffect|setTimeout|setInterval/);
    expect(ENTRY).toContain('lazy(() => import("./SupportSheet"))');
    for (const [path, src] of Object.entries(SOURCES)) {
      expect(src, path).not.toMatch(/from "\.\.?\/(components\/)?SupportSheet"/);
      // Only a click opens it: the button and card here, never another part of the app.
      if (!path.endsWith("SupportEntry.tsx") && !path.endsWith("SupportSheet.tsx")) expect(src, path).not.toMatch(/setSupport\(\{/);
    }
  });

  it("sits in the top bar and at the bottom of the welcome screen, 学习记录, settings and 新功能", () => {
    expect(source("App.tsx")).toContain("<SupportButton />");
    expect(source("App.tsx").match(/<SupportSheetHost \/>/g)).toHaveLength(2);
    for (const file of ["components/guide/Welcome.tsx", "components/Practice.tsx", "components/settings/Pages.tsx", "components/WhatsNew.tsx"]) {
      expect(source(file).match(/<SupportCard\b/g), file).toHaveLength(1);
    }
  });
});
