import type { Entry } from "../../lib/i18n";

const one = (n: unknown) => n === 1;

/** 总结: a plugin's summary, key points and mind map of a whole episode. */
export const summary: Record<string, Entry> = {
  总结和思维导图: "Summary and mind map",
  "用 AI 整理整集字幕": "Sum up the whole episode with AI",
  总结: "Summary",
  要点: "Key points",
  思维导图: "Mind map",
  缩小: "Zoom out",
  放大: "Zoom in",
  恢复原始大小并居中: "Reset to 100% and center",
  显示全图: "Fit to window",
  "复制为 Markdown": "Copy as Markdown",
  重新生成: "Make it again",
  "正在请 {service} 整理…": "Asking {service}…",
  "字幕改过了，这份总结是按改之前的字幕做的。": "The subtitles have changed since this summary was made.",
  这一集讲了什么: "What this episode is about",
  "把整集字幕整理成一段总结、几条要点和一张思维导图。每一项都能点回原文那一句，先看个大概再去跟读，或者听完回顾。":
    "Turn the whole transcript into a short summary, key points and a mind map. Each item takes you back to its sentence: get the gist before you shadow, or look back once you've listened.",
  "「{plugin}」会把这 {count} 句字幕交给 {label}（你为「句子解释」选的服务）。长的音频要分几次问，会多用一些额度。": ({ n }) =>
    `“{plugin}” will give these {count} ${one(n) ? "sentence" : "sentences"} to {label} (your Explanations service). Long audio takes a few requests, so it uses a bit more of your quota.`,
  生成总结: "Make a summary",
  "总结用「句子解释」的服务，还没有设置好。": "Summaries use the Explanations service, which isn't set up yet.",
  "由「{plugin}」用 {source} 生成，可能有错，以原文为准。": "Made by “{plugin}” with {source}. It can be wrong; the recording is what counts.",
  从这里播放: "Play from here",
  收起: "Collapse",
  展开: "Expand",
  "用 AI：字幕由应用交给你为「句子解释」选的服务。": "Uses AI: the app gives the subtitles to your Explanations service.",
  "打开一个有字幕的音频，点字幕右上角的「⋯」→「总结和思维导图」。总结用你为「句子解释」选的 AI 服务，做好的会存下来。":
    "Open audio with subtitles, then choose ⋯ at the top right of the subtitles → Summary and mind map. It uses your Explanations AI service, and what it makes is kept.",
  "把一整集播客整理成一段总结、几条要点和一张思维导图，每一项都能点回原文那一句。用你为「句子解释」选的 AI 服务。":
    "Turns a whole podcast episode into a summary, key points and a mind map, each item linked back to its sentence. Uses your Explanations AI service.",
  "五个实用表达": "Five useful expressions",
  "实用表达": "Expressions",
  "提取表达": "Find expressions",
  "正在生成另一份内容…": "Another request is in progress…",
  "从字幕里挑出最多五个值得跟读的表达，看看什么时候用、还能怎么说。点一下就能回听原句。": "Pick up to five expressions from the subtitles. See when to use each one and try a variation. Click to hear the original sentence.",
};
