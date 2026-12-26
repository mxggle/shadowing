import type { PluginInfo } from "./api";
import { t } from "./i18n";

type Plugin = Pick<PluginInfo, "id" | "problem" | "disabled">;

/** A folder install returns the whole list. Replacements, broken installs and updates don't open a guide. */
export function addedPlugin(before: Plugin[], after: Plugin[], requested?: string) {
  return after.find((p) => !p.disabled && !p.problem && (!requested || p.id === requested) && !before.some((old) => old.id === p.id))?.id;
}

export function importAction(id: string) {
  return id === "podcast" ? t("导入播客") : t("立即导入");
}

export function sampleReadings(style: string | boolean | undefined) {
  switch (style) {
    case "hiragana": return ["きょう", "てんき"];
    case "katakana": return ["キョウ", "テンキ"];
    case "romaji": return ["kyou", "tenki"];
    default: return [];
  }
}
