import { AudioLines, Ellipsis, FileUp, Network, Replace, SpellCheck, Trash2 } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { useDismiss } from "../hooks/useDismiss";
import { t } from "../lib/i18n";
import { shortcut } from "../lib/platform";
import { speakerCount } from "../lib/sentences";
import { useApp } from "../store";
import { canSummarize } from "../summarySlice";
import { IconButton, MenuItem, MenuSeparator } from "./ui";

/**
 * ⋯ at the end of the sentence list's header: what the subtitles are, then the less frequent tools
 * (查找和替换, AI 校对, what the transcriber was unsure of) and the file actions, 移除字幕 last and set apart (docs/plugin-ui.md, slot ③).
 */
export function ListMenu() {
  const transcript = useApp((s) => s.transcript);
  const replacing = useApp((s) => !!s.replace);
  const proofreading = useApp((s) => !!s.proofread);
  // 总结 comes from a plugin: no plugin, no item (docs/plugin-ui.md).
  const summarizer = useApp(canSummarize);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, root);
  if (!transcript) return null;
  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  const s = useApp.getState;
  const voices = speakerCount(transcript.sentences);
  const unsure = transcript.sentences.reduce((n, x) => n + (x.unsure?.length ?? 0), 0);
  /** Each pick plays the next underlined sentence, round to the first. */
  const playUnsure = () => {
    const marked = transcript.sentences.flatMap((x, i) => (x.unsure?.length ? [{ i, start: x.start }] : []));
    const next = marked.find((m) => m.start > s().time + 0.5) ?? marked[0];
    if (next) s().playSentence(next.i);
  };
  const icon = (Icon: typeof Replace) => <Icon size={15} strokeWidth={1.9} />;

  return (
    <div ref={root} className="relative">
      <IconButton title={t("字幕的更多操作")} aria-label={t("字幕的更多操作")} active={open || replacing || proofreading} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Ellipsis />
      </IconButton>
      {open && (
        <div role="menu" aria-label={t("字幕")} className="absolute top-full right-0 z-20 mt-1.5 w-[248px] origin-top-right animate-pop-in rounded-[12px] bg-raised p-1 shadow-lift">
          <p className="truncate px-2.5 pt-1.5 pb-2 text-[11px] text-faint" title={transcript.origin}>
            {[
              `${transcript.sentences.length} ${t("句", { n: transcript.sentences.length })}`,
              voices > 1 ? `${voices} ${t("人", { n: voices })}` : "",
              transcript.origin,
              transcript.edited ? t("已修改") : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <MenuSeparator />
          <MenuItem
            icon={icon(Replace)}
            label={replacing ? t("关闭查找和替换") : t("查找和替换")}
            title={shortcut("⌘F")}
            onClick={run(() => (replacing ? s().closeReplace() : s().openReplace()))}
          />
          <MenuItem
            icon={icon(SpellCheck)}
            label={proofreading ? t("关闭 AI 校对") : t("AI 校对")}
            hint={t("找出可能听错的字")}
            onClick={run(() => (proofreading ? s().closeProofread() : s().openProofread()))}
          />
          {unsure > 0 && (
            <MenuItem
              icon={icon(AudioLines)}
              label={`${unsure} ${t("处没把握", { n: unsure })}`}
              hint={t("播放下一处画虚线的地方")}
              title={t("转写时没把握的地方画了虚线，点一下播放下一处")}
              onClick={run(playUnsure)}
            />
          )}
          {summarizer && (
            <>
              <MenuSeparator />
              <MenuItem icon={icon(Network)} label={t("总结和思维导图")} hint={t("用 AI 整理整集字幕")} onClick={run(() => s().openSummary())} />
            </>
          )}
          <MenuSeparator />
          <MenuItem icon={icon(FileUp)} label={t("导入其他字幕文件")} onClick={run(() => void s().importTranscript())} />
          {/* Subtitles beside the audio aren't ours to remove. */}
          {transcript.source !== "sidecar" && <MenuItem icon={icon(Trash2)} label={t("移除字幕")} muted onClick={run(() => void s().removeTranscript())} />}
        </div>
      )}
    </div>
  );
}
