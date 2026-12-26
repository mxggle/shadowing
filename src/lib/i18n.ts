// Interface language. The Chinese text in the code is the key: t("设置") is "设置" in Simplified
// Chinese and whatever src/i18n/<lang>/ gives for it in the other languages (English, Traditional
// Chinese, Japanese, Korean). A key a language lacks falls back to English (Traditional Chinese:
// to the Simplified). Rust picks the language (settings, else the system's; src-tauri/src/i18n.rs)
// and the store re-renders the app when it changes. Text is looked up when it's shown, so
// module-level labels stay Chinese keys.
import { practicePlugins } from "../i18n/practicePlugins";
import { scenes } from "../i18n/scenes";
import { dialogue } from "../i18n/dialogue";
import { en } from "../i18n/en";
import { ja } from "../i18n/ja";
import { ko } from "../i18n/ko";
import { zhHant } from "../i18n/zh-Hant";

/** The interface languages, as Rust names them. */
export const LANGS = ["zh", "zh-Hant", "en", "ja", "ko"] as const;
export type Lang = (typeof LANGS)[number];
/** What the learner chose in settings: "" follows the system. */
export type LangSetting = "" | Lang;

type Vars = Record<string, string | number>;
/** An entry: text with the same {name} slots as the key, or a function (plurals, Mac or Windows). */
export type Entry = string | ((vars: Vars) => string);
export type Dict = Record<string, Entry>;

/** Every language's entries but Simplified Chinese, which is the keys themselves. */
export const DICTS: Record<Exclude<Lang, "zh">, Dict> = {
  "zh-Hant": { ...zhHant, ...dialogue["zh-Hant"], ...scenes["zh-Hant"], ...practicePlugins["zh-Hant"] },
  en: { ...en, ...dialogue.en, ...scenes.en, ...practicePlugins.en },
  ja: { ...ja, ...dialogue.ja, ...scenes.ja, ...practicePlugins.ja },
  ko: { ...ko, ...dialogue.ko, ...scenes.ko, ...practicePlugins.ko },
};

/** BCP 47 tags, for <html lang> and Intl's dates and language names. */
const LOCALES: Record<Lang, string> = { zh: "zh-Hans", "zh-Hant": "zh-Hant", en: "en", ja: "ja", ko: "ko" };

let lang: Lang = "zh";

export function setLang(next: Lang) {
  lang = LANGS.includes(next) ? next : "en";
  if (typeof document !== "undefined") document.documentElement.lang = LOCALES[lang];
}

export const getLang = (): Lang => lang;
export const isEnglish = () => lang === "en";
/** Simplified or Traditional Chinese: the CHANGELOG and update notes are written in Chinese for these. */
export const readsChinese = () => lang === "zh" || lang === "zh-Hant";
/** The interface language as a BCP 47 tag, for Intl. */
export const locale = () => LOCALES[lang];

function entryFor(zh: string): Entry | undefined {
  if (lang === "zh") return undefined;
  const own = DICTS[lang][zh];
  return own !== undefined || lang === "zh-Hant" ? own : en[zh];
}

/** The text in the interface language; {name} slots are filled from `vars`. */
export function t(zh: string, vars?: Vars): string {
  const entry = entryFor(zh);
  const text = entry === undefined ? zh : typeof entry === "function" ? entry(vars ?? {}) : entry;
  return vars ? fill(text, vars) : text;
}

/** Marks a Chinese label kept in a constant as a key; t() translates it where it's shown. */
export const tk = (zh: string) => zh;

export function fill(text: string, vars: Vars): string {
  return text.replace(/\{(\w+)\}/g, (slot, name: string) => (name in vars ? String(vars[name]) : slot));
}

/** English plural for a count: plural(2, "take") is "2 takes". */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Rust's "cancelled" error, in any language (the learner stopped it; nothing to show). */
export const isCancelled = (e: unknown) => /已取消|Cancelled|キャンセル|취소/.test(String(e)); // i18n: keep (Rust's text in any language)
