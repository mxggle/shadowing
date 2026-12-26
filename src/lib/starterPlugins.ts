// 新手引导的「插件」一步：哪些插件给第一次打开的人看、哪些默认勾上、怎么介绍它们。
import type { CatalogPlugin } from "./api";
import { t, tk } from "./i18n";

/** Plugins that only help with one language (ISO code), checked only when that's the language learnt. */
const ONLY_FOR: Record<string, string> = { furigana: "ja" };

/**
 * A short line for the official plugins in the learner's interface language (the list on the
 * website is written in Chinese only); others keep the list's own description.
 */
const BLURBS: Record<string, [string, string]> = {
  youtube: [tk("YouTube 导入"), tk("粘贴 YouTube 链接，导入视频的声音和字幕，也可以连画面一起。")],
  podcast: [tk("播客导入"), tk("粘贴播客的链接（Apple Podcasts、RSS），导入一集的音频，有字幕时一起导入。")],
  furigana: [tk("日语注音"), tk("在日语句子的汉字上方标出读音：平假名、片假名或罗马音。")],
  summary: [tk("总结和思维导图"), tk("把一整集播客整理成一段总结、几条要点和一张思维导图，每一项都能点回原文那一句。用你为「句子解释」选的 AI 服务。")],
};

/**
 * What the guide offers: only official plugins (it's not the place to weigh up someone else's
 * program), the ones for the language learnt first, then the list's order.
 */
export function starterPlugins(list: CatalogPlugin[], language: string): CatalogPlugin[] {
  const mine = (p: CatalogPlugin) => (ONLY_FOR[p.id] === language ? 0 : 1);
  return list
    .filter((p) => p.official && (!ONLY_FOR[p.id] || ONLY_FOR[p.id] === language || p.installed))
    .map((p, i) => [p, i] as const)
    .sort(([a, i], [b, j]) => mine(a) - mine(b) || i - j)
    .map(([p]) => p);
}

/** Checked at first: everything that imports, and what is made for the language learnt. */
export function suggested(p: CatalogPlugin, language: string): boolean {
  if (p.installed) return false;
  const only = ONLY_FOR[p.id];
  return only ? only === language : p.imports.length > 0;
}

/** A plugin's name in the interface language (an official one), else the name it gave. */
export function starterName(id: string, fallback: string): string {
  return BLURBS[id] ? t(BLURBS[id][0]) : fallback;
}

export function blurb(p: Pick<CatalogPlugin, "id" | "name" | "description">): { name: string; text: string } {
  // An installed summary plugin translates its own description and knows
  // which generation modes it offers. Older builds only have the outline.
  if (p.id === "summary" && "settings" in p && p.description) return { name: p.name, text: p.description };
  const own = BLURBS[p.id];
  return own ? { name: t(own[0]), text: t(own[1]) } : { name: p.name, text: p.description };
}
