// Plugins and 从链接导入 in the browser mock: the YouTube plugin is installed,
// a link resolves after a moment, and a download adds a track to the folder.
import { emit } from "@tauri-apps/api/event";
import { fresh } from "./mockSamples";
import { getLang } from "../lib/i18n";
import { parseSource } from "../lib/discovery";
import type { Annotation, CatalogPlugin, FolderListing, ImportStatus, PluginInfo, Resolved, Summary, SummaryProgress } from "../lib/api";

const INSTALLED: PluginInfo[] = [
  {
    id: "youtube",
    name: "YouTube 导入",
    version: "0.1.0",
    author: "Shadowing",
    description: "粘贴 YouTube 链接，把视频的音频（m4a，不转码）和人工字幕导入到打开的文件夹；也可以连画面一起（H.264 的 mp4，和声音合成一个视频，不转码）。只下载你有权使用的内容。",
    importers: ["YouTube"],
    annotators: [],
    summarizers: [],
    settings: [],
    permissions: { network: ["youtube.com", "googlevideo.com", "github.com"], runs: "第一次使用时从 GitHub 下载 yt-dlp（Mac 上约 51 MB，解压后 124 MB；Windows 上约 18 MB）和 QuickJS（约 1–2 MB），用它们下载音频（和画面）" },
    bytes: 126_400_000,
    problem: null,
  },
  {
    id: "furigana",
    name: "日语注音",
    version: "0.1.0",
    author: "Shadowing",
    description: "在日语句子的汉字上方标出读音：平假名、片假名或罗马音。词典（IPADIC）在插件里，不联网。",
    importers: [],
    annotators: ["日语注音"],
    summarizers: [],
    settings: [
      {
        key: "style",
        kind: "select",
        label: "注音用",
        value: "hiragana",
        options: [
          { value: "hiragana", label: "平假名" },
          { value: "katakana", label: "片假名" },
          { value: "romaji", label: "罗马音" },
        ],
      },
    ],
    permissions: { network: [], runs: "只在这台电脑上分词、查读音，不下载、不运行别的程序" },
    bytes: 48_500_000,
    problem: null,
  },
  {
    id: "summary",
    name: "总结和思维导图",
    version: "0.2.0",
    author: "Shadowing",
    description: "把一整集播客（或任何有字幕的音频）整理成一段总结、几条要点和一张思维导图，每一项都能点回原文那一句。用你在设置里为「句子解释」选的 AI 服务。",
    importers: [],
    annotators: [],
    summarizers: ["总结和思维导图"],
    settings: [
      {
        key: "mode",
        kind: "select",
        label: "生成内容",
        value: "outline",
        options: [
          { value: "outline", label: "总结和思维导图" },
          { value: "expressions", label: "五个实用表达" },
        ],
      },
      {
        key: "language",
        kind: "select",
        label: "说明语言",
        value: "interface",
        options: [
          { value: "interface", label: "界面的语言" },
          { value: "original", label: "原文的语言" },
        ],
      },
    ],
    permissions: { network: [], runs: "不联网、不运行别的程序；字幕由应用发给你设置的 AI 服务", ai: true },
    bytes: 610_000,
    problem: null,
  },
];
// `?fresh`: a first launch, nothing installed yet (the guide offers them).
let plugins: PluginInfo[] = fresh || new URLSearchParams(location.search).has("noPlugins") ? [] : INSTALLED;

// The kanji of the mock sentences: reading, romaji.
const WORDS: Record<string, [string, string]> = {
  今日: ["きょう", "kyou"], 天気: ["てんき", "tenki"], 話: ["はなし", "hanashi"], 朝: ["あさ", "asa"], 雨: ["あめ", "ame"],
  降: ["ふ", "fu"], 傘: ["かさ", "kasa"], 持: ["も", "mo"], 忘: ["わす", "wasu"], 駅: ["えき", "eki"], 一緒: ["いっしょ", "issho"],
  行: ["い", "i"], 助: ["たす", "tasu"], 週末: ["しゅうまつ", "shuumatsu"], 晴: ["は", "ha"], 公園: ["こうえん", "kouen"],
  弁当: ["べんとう", "bentou"], 作: ["つく", "tsuku"], 予報: ["よほう", "yohou"], 気温: ["きおん", "kion"], 上: ["あ", "a"],
  日焼: ["ひや", "hiya"], 止: ["ど", "do"], 願: ["ねが", "nega"],
};

/** What the 日语注音 plugin would answer, from WORDS. */
function annotate(texts: string[]): Annotation[] {
  const style = plugins.find((p) => p.id === "furigana")?.settings[0]?.value;
  const shown = ([kana, romaji]: [string, string]) =>
    style === "romaji" ? romaji : style === "katakana" ? kana.replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60)) : kana;
  return texts.map((text) => {
    const pieces: { text: string; ruby?: string }[] = [];
    for (let i = 0; i < text.length; ) {
      const word = [2, 1].map((n) => text.slice(i, i + n)).find((w) => WORDS[w]);
      if (word) pieces.push({ text: word, ruby: shown(WORDS[word]) });
      else if (pieces.length && !pieces[pieces.length - 1].ruby) pieces[pieces.length - 1].text += text[i];
      else pieces.push({ text: text[i] });
      i += word?.length ?? 1;
    }
    return { pieces };
  });
}

const resolved: Resolved = {
  title: "日本語練習／中級【～によって】会話",
  duration: 698,
  uploader: "Let's speak Japanese with Yuki",
  language: "ja",
  subtitles: [
    { lang: "en", name: "English" },
    { lang: "ja", name: "Japanese" },
  ],
  plugin: "YouTube 导入",
  via: "YouTube",
  videos: [
    { height: 360, size: 27_400_000 },
    { height: 480, size: 41_800_000 },
    { height: 720, size: 92_600_000 },
    { height: 1080, size: 176_300_000 },
  ],
  audioSize: 11_299_164,
};

/** The plugin list on the website: the podcast plugin isn't installed in the mock. */
const PODCAST: CatalogPlugin = {
  id: "podcast",
  name: "播客导入",
  author: "Shadowing",
  official: true,
  description: "粘贴播客单集或节目的链接（Apple Podcasts、RSS 地址、音频文件），导入这一集的原始音频；节目自带字幕时一起导入。只下载你有权使用的内容。",
  imports: ["播客"],
  version: "0.1.0",
  permissions: { network: ["itunes.apple.com"], runs: "读取节目的 RSS，只下载你选的那一集的音频和字幕（从播客所在的网站），不运行别的程序" },
  size: 712_000,
  installed: null,
  update: false,
};
const listed = (p: PluginInfo): CatalogPlugin => ({
  ...p,
  official: true,
  imports: p.importers,
  size: p.id === "furigana" ? 11_216_007 : 286_366,
  installed: null,
  update: false,
});
const plans = import.meta.glob<NonNullable<PluginInfo["exercise"]>>("../../plugins/*/exercise.json", { import: "default", eager: true });
const packages = import.meta.glob<Pick<PluginInfo, "id" | "name" | "version" | "author" | "description" | "permissions">>("../../plugins/*/manifest.json", { import: "default", eager: true });
const practice: PluginInfo[] = Object.entries(plans).map(([path, exercise]) => ({
  ...packages[path.replace("exercise.json", "manifest.json")],
  exercise, bytes: 2400, importers: [], annotators: [], summarizers: [], settings: [], problem: null,
}));
const LIST = [...INSTALLED.map(listed), PODCAST, ...practice.map((p) => ({ ...listed(p), size: p.bytes }))];
const catalog = (): CatalogPlugin[] => LIST.map((p) => ({ ...p, installed: plugins.find((i) => i.id === p.id)?.version ?? null }));
const isPodcast = (url: string) => /podcasts\.apple\.com|rss|feed|\.xml/.test(url);
function mockRoute(url: string, feed?: string) {
  const source = parseSource(url, "other", []);
  const direct = source?.kind === "audio" || source?.kind === "video" ? source : undefined;
  const id = direct ? undefined : feed || isPodcast(url) ? "podcast" : source?.kind === "yt" ? "youtube" : undefined;
  const plugin = plugins.find((p) => p.id === id && !p.problem);
  const route = direct ? "direct" : !plugin ? "unknown" : plugin.disabled ? "disabled" : "plugin";
  return { id, direct, route };
}
const episodes = [
  { title: "#42 カフェで注文", duration: 1834, date: "2026-12-09" },
  { title: "#41 電話とメール", duration: 754, date: "2026-12-02" },
  { title: "#40 駅で", duration: 1210, date: "2026-11-25" },
];
function podcast(url: string): Resolved {
  const base = url.split("#")[0];
  const choices = episodes.map((e, i) => ({ ...e, url: `${base}#episode=${42 - i}` }));
  const chosen = choices.find((c) => c.url === url) ?? choices[0];
  return {
    title: chosen.title,
    duration: chosen.duration,
    uploader: "にほんご Example",
    language: "ja",
    subtitles: chosen === choices[0] ? [{ lang: "ja", name: "" }] : [],
    plugin: "播客导入",
    via: "播客",
    folder: "にほんご Example",
    audioSize: 10_800_000,
    choices,
    chosen: chosen.url,
  };
}

/** What the 总结 plugin would make of the mock 天気の話 dialogue (by sentence number). */
const SUMMARY: Omit<Summary, "source" | "lang" | "stale"> = {
  title: "雨天的早上和周末野餐的约定",
  summary:
    "两个人从早上的雨聊起：一个人忘了带伞，另一个人提出陪他一起走到车站。接着话题转到周末：天气预报说会放晴、气温也会上升，两人约好去公园野餐、自己做便当，还提醒彼此别忘了防晒。",
  points: [
    { text: "早上一直在下雨，其中一个人出门忘了带伞。", at: 4 },
    { text: "另一个人主动提出一起走到车站，对方连声道谢。", at: 5 },
    { text: "天气预报说周末会放晴，气温也会上升。", at: 7 },
    { text: "两人打算周末去公园野餐，自己做便当带去。", at: 8 },
    { text: "天热紫外线强，出门要记得涂防晒霜。", at: 11 },
  ],
  outline: [
    { text: "开场", at: 0, children: [{ text: "早上的问候", at: 0 }, { text: "今天聊天气", at: 1 }] },
    {
      text: "下雨的早上",
      at: 2,
      children: [
        { text: "从早上就在下雨", at: 2 },
        { text: "忘了带伞", at: 4 },
        { text: "一起走到车站", at: 5, children: [{ text: "道谢：助かります", at: 6 }] },
      ],
    },
    {
      text: "周末的计划",
      at: 7,
      children: [
        { text: "听说会放晴", at: 7 },
        { text: "去公园野餐", at: 8, children: [{ text: "自己做便当", at: 9 }] },
        { text: "气温会上升", at: 10, children: [{ text: "别忘了防晒", at: 11 }] },
      ],
    },
  ],
  plugin: "总结和思维导图",
};
const phrases = [
  { at: 4, text: "忘れてしまいました", note: "忘了做某事", example: "寝てしまいました。" },
  { at: 5, text: "一緒に行きましょうか", note: "主动邀请", example: "一緒に帰りましょうか。" },
  { at: 6, text: "助かります", note: "感谢帮忙", example: "本当に助かります。" },
  { at: 7, text: "晴れるそうですよ", note: "转述消息", example: "雨が降るそうですよ。" },
  { at: 8, text: "それなら", note: "回应对方的提议", example: "それなら、明日はどうですか。" },
];
const EXPRESSIONS: typeof SUMMARY = {
  title: "五个实用表达",
  summary: "先听原句，再试着换个说法。",
  points: phrases.map(({ at, text, note, example }) => ({ at, text: `“${text}” — ${note} · ${example}` })),
  outline: phrases.map(({ at, text, note, example }) => ({ at, text, children: [{ at, text: note }, { at, text: example }] })),
  plugin: SUMMARY.plugin,
};
const summaries = new Map<string, Summary>();

async function summarize(path: string, variant: string): Promise<Summary> {
  cancelled = false;
  const steps = ["整理第 1/2 部分", "整理第 2/2 部分", "写总结和思维导图"];
  for (const [k, message] of steps.entries()) {
    void emit("summary:progress", { path, message, done: k, total: steps.length } satisfies SummaryProgress);
    await wait(900);
    if (cancelled) throw "已取消";
  }
  const made = { ...(variant.startsWith("expressions") ? EXPRESSIONS : SUMMARY), source: "DeepSeek · deepseek-chat", lang: "zh", stale: false };
  summaries.set(JSON.stringify([path, variant]), made);
  return made;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const status = (s: ImportStatus) => void emit("import:status", s);
let cancelled = false;

// The official plugins' texts in the interface language, as src-tauri/src/plugins/locales.rs does it.
const MANIFESTS = import.meta.glob<{ locales: Record<string, Record<string, string>> }>("../../plugins/*/manifest.json", { import: "default", eager: true });
function said<T>(value: T): T {
  const words = Object.assign({}, ...Object.values(MANIFESTS).map((m) => m.locales[getLang()]));
  return JSON.parse(JSON.stringify(value), (_, v) => (typeof v === "string" ? (words[v] ?? v) : v));
}

export async function mockPlugins(cmd: string, a: Record<string, never>, folder: FolderListing | null): Promise<unknown> {
  const answer = await answerFor(cmd, a, folder);
  return cmd.startsWith("plugins_") && answer ? said(answer) : answer;
}

async function answerFor(cmd: string, a: Record<string, never>, folder: FolderListing | null): Promise<unknown> {
  switch (cmd) {
    case "discovery_catalog": {
      // Exercise actual HTTP caching against the local website in browser development.
      const headers = new Headers({ Accept: "application/json" });
      if (a.etag) headers.set("If-None-Match", a.etag);
      if (a.manual) headers.set("Cache-Control", "no-cache");
      const response = await fetch("/site/library/v1.json", { headers, cache: "no-store" });
      const etag = response.headers.get("ETag");
      if (response.status === 304) return { text: null, etag };
      if (response.status !== 200) throw "catalog";
      return { text: await response.text(), etag };
    }
    case "discovery_cover":
      // Only the browser mock loads public catalog art directly. Native
      // WebViews only receive a validated data URI from the Rust command.
      return a.url;
    case "discovery_read": {
      const url = a.url as string;
      const { catalog } = await import("../lib/discoveryCatalog");
      const source = catalog.find((s) => s.url === url);
      const feed = source?.kind === "feed" || isPodcast(url);
      if (!source && !feed) throw "metadata";
      return {
        title: source?.title ?? "", language: source?.language ?? null, cover: source?.cover ?? null,
        author: source?.author ?? "", feedUrl: feed ? url : null,
        episodes: feed ? episodes.map((e, i) => ({ ...e, url: url + "#episode=" + (42 - i), timed: i === 0, video: false })) : [],
      };
    }
    case "discovery_open":
      return null;
    case "plugins_list":
      return plugins;
    case "plugins_pick":
      return {
        name: "YouTube 导入",
        version: "0.1.0",
        author: "Shadowing",
        description: plugins[0]?.description ?? "",
        permissions: { network: ["youtube.com", "googlevideo.com", "github.com"], runs: "第一次使用时从 GitHub 下载 yt-dlp（约 51 MB）和 QuickJS（约 1 MB）" },
        replacing: plugins.length ? "0.1.0" : null,
      };
    case "plugins_install":
      return plugins;
    case "plugins_catalog":
      await wait(400);
      return catalog();
    case "plugins_suggest":
      return catalog().find((p) => !p.installed && p.id === mockRoute(a.url, a.libraryFeed).id) ?? null;
    case "plugins_install_listed":
      await wait(1200);
      if (!plugins.some((p) => p.id === a.id))
        plugins = [
          ...plugins,
          [...INSTALLED, ...practice].find((p) => p.id === a.id) ?? { ...PODCAST, importers: ["播客"], annotators: [], summarizers: [], settings: [], bytes: 1_400_000, problem: null },
        ];
      return plugins;
    case "plugins_summarize":
      return summarize(a.path, a.expected);
    case "plugins_summarize_cancel":
      cancelled = true;
      return null;
    case "plugins_summary":
      return summaries.get(JSON.stringify([a.path, a.expected])) ?? null;
    case "plugins_annotate":
      await wait(300);
      return plugins.some((p) => !p.disabled && p.id === "furigana") ? annotate(a.texts) : (a.texts as string[]).map(() => ({}));
    case "plugins_set_setting":
      plugins = plugins.map((p) =>
        p.id === a.id ? { ...p, settings: p.settings.map((s) => (s.key === a.key ? { ...s, value: a.value } : s)) } : p,
      );
      return plugins;
    case "plugins_set_enabled":
      plugins = plugins.map((p) => p.id === a.id ? { ...p, disabled: !a.enabled } : p);
      return plugins;
    case "plugins_remove":
      plugins = plugins.filter((p) => p.id !== a.id);
      return plugins;
    case "import_clipboard":
      return "https://www.youtube.com/watch?v=FFMoTdeD1aM";
    case "import_route":
      return mockRoute(a.url, a.libraryFeed).route;
    case "import_cancel":
      cancelled = true;
      return null;
    case "import_resolve": {
      const url = a.url as string;
      const { direct } = mockRoute(url, a.libraryFeed);
      if (direct) return {
        title: direct.title, duration: null, uploader: null, language: null,
        folder: "", plugin: "", via: "", subtitles: [],
      } satisfies Resolved;
      if (isPodcast(url) || a.libraryFeed) {
        if (!plugins.some((p) => !p.disabled && p.id === "podcast")) throw "没有能导入这个链接的插件";
        status({ state: "resolving", message: "读取节目", done: 0, total: 0 });
        await wait(700);
        return podcast(url);
      }
      if (!plugins.some((p) => !p.disabled && p.id === "youtube")) throw "还没有能导入 YouTube 链接的插件。在 设置 → 插件 里安装 YouTube 导入插件。";
      if (!/youtu/.test(url)) throw "没有能导入这个链接的插件";
      status({ state: "resolving", message: "读取视频信息", done: 0, total: 0 });
      await wait(900);
      if (url.includes("private")) throw "这是私享视频，下载不了";
      return resolved;
    }
    case "import_start": {
      if (!folder) throw "请先打开一个文件夹，导入的音频会放在里面";
      const { direct } = mockRoute(a.url, a.libraryFeed);
      const video = a.video || direct?.kind === "video";
      cancelled = false;
      const total = 11_299_164;
      void (async () => {
        if ((a.url as string).includes("fail")) {
          await wait(1200);
          return status({ state: "failed", title: a.title, message: "YouTube 怀疑你现在的网络是机器人在用，拦下了这次读取（不是视频的问题）。开着 VPN 或代理的话，换个节点或关掉再试；没开的话，换成手机热点，或过几小时再试。" });
        }
        for (let done = 0; done <= total; done += 700_000) {
          if (cancelled) return status({ state: "cancelled", title: a.title });
          status({ state: "downloading", title: a.title, message: video ? "下载画面和声音" : "下载音频", done, total });
          await wait(300);
        }
        const name = a.title as string;
        const relDir = (a.folder as string).trim();
        // With the picture (`video`: its height), an mp4 the mock plays as its test pattern.
        const kind = video ? "video" : "audio";
        const path = `${folder.root}/${relDir ? relDir + "/" : ""}${name}.${video ? "mp4" : "m4a"}`;
        if (!folder.tracks.some((t) => t.path === path)) folder.tracks.push({ path, name, relDir, size: total, kind });
        status({ state: "done", title: name, path, subtitles: !!a.subtitles });
      })();
      return null;
    }
    case "rescan_folder":
      return folder && { ...folder, tracks: [...folder.tracks] };
  }
  return undefined;
}
