import type { PluginInfo } from "./api";
import { t } from "./i18n";

type Plugin = Pick<PluginInfo, "id" | "problem">;

/** A folder install returns the whole list. Replacements, broken installs and updates don't open a guide. */
export function addedPlugin(before: Plugin[], after: Plugin[], requested?: string) {
  return after.find((p) => !p.problem && (!requested || p.id === requested) && !before.some((old) => old.id === p.id))?.id;
}

export function importAction(id: string) {
  return id === "podcast" ? t("导入播客") : t("立即导入");
}

/** The official plugins (日语注音, 总结) supply Chinese labels; other plugins own their wording. */
export function readingLabel(label: string) {
  switch (label) {
    case "注音用": return t("注音用"); // i18n: keep
    case "平假名": return t("平假名"); // i18n: keep
    case "片假名": return t("片假名"); // i18n: keep
    case "罗马音": return t("罗马音"); // i18n: keep
    case "总结用的语言": return t("总结用的语言"); // i18n: keep
    case "界面的语言": return t("界面的语言"); // i18n: keep
    case "原文的语言": return t("原文的语言"); // i18n: keep
    default: return label;
  }
}

export function sampleReadings(style: string | boolean | undefined) {
  switch (style) {
    case "hiragana": return ["きょう", "てんき"];
    case "katakana": return ["キョウ", "テンキ"];
    case "romaji": return ["kyou", "tenki"];
    default: return [];
  }
}
