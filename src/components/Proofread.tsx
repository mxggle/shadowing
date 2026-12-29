import { ArrowRight, CircleAlert, LoaderCircle, Sparkles, X } from "lucide-react";
import type { Suggestion } from "../lib/api";
import { featureReady } from "../lib/aiReady";
import { t } from "../lib/i18n";
import { device } from "../lib/wording";
import { useApp } from "../store";
import { Button, IconButton, TextLink } from "./ui";

const bar = "mx-auto flex w-full max-w-[760px] animate-fade items-center gap-2 pr-8 pb-2.5 pl-10 text-[12px] text-muted";
const small = "h-7! px-2.5! text-[12px]!";

/** Under the list header: what will be sent where, then progress, then what was found. */
export function ProofreadBar() {
  const proofread = useApp((s) => s.proofread);
  const count = useApp((s) => s.transcript?.sentences.length ?? 0);
  const ai = useApp((s) => s.ai);
  const ready = useApp((s) => featureReady("chat", s.ai, s.local));
  const { startProofread, cancelProofread, closeProofread, acceptAll, setSettingsOpen } = useApp.getState();
  if (!proofread) return null;
  const choice = ai?.config.chat;
  const preset = ai?.presets.find((p) => p.id === choice?.provider);
  // Keep multi-word provider names together when the model wraps.
  const service = preset && choice ? { label: `${preset.name.replaceAll(" ", "\u00a0")}\u00a0· ${choice.model}`, local: preset.local } : null;
  const close = (
    <IconButton title={t("关闭")} onClick={closeProofread} className="ml-auto">
      <X />
    </IconButton>
  );

  if (proofread.state === "ready" && (!ready || !service)) {
    return (
      <div className={bar}>
        <span>{t("AI 校对用「句子解释」的服务，还没有设置好。")}</span>
        <Button className={small} onClick={() => setSettingsOpen(true, "ai")}>
          {t("去设置")}
        </Button>
        {close}
      </div>
    );
  }
  if (proofread.state === "ready" || proofread.state === "failed") {
    const failed = proofread.state === "failed";
    const title = failed
      ? t("AI 校对失败")
      : withCount(
          service!.local
            ? t("用本机的 {label} 校对 {count} 句字幕", { label: service!.label, n: count, device: device() })
            : t("将 {count} 句字幕发送给 {label}", { label: service!.label, n: count }),
          count,
        );
    const Icon = failed ? CircleAlert : Sparkles;
    return (
      <div className="@container mx-auto w-full max-w-[760px] animate-fade pr-8 pb-2.5 pl-10 text-[12px] text-muted">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2 gap-y-1.5 pt-1 @[440px]:grid-cols-[auto_minmax(0,1fr)_auto_auto] @[440px]:items-center">
          <Icon aria-hidden size={14} className={`mt-0.5 self-start ${failed ? "text-danger" : ""}`} />
          <div className="leading-[18px] text-balance [overflow-wrap:anywhere]" role={failed ? "alert" : undefined}>
            <div className={`font-medium ${failed ? "text-danger" : "text-fg"}`}>{title}</div>
            <div className="mt-0.5">{failed ? proofread.message : t("AI 会标出可能听错的字，由你决定是否修改。")}</div>
          </div>
          <Button
            primary={!failed}
            className={`${small} col-start-2 row-start-2 justify-self-start @[440px]:col-start-3 @[440px]:row-start-1`}
            onClick={() => void startProofread()}
          >
            {failed ? t("重试") : t("开始校对")}
          </Button>
          {close}
        </div>
      </div>
    );
  }
  if (proofread.state === "running") {
    return (
      <div className={bar}>
        <LoaderCircle size={13} className="shrink-0 animate-spin" />
        <span>
          {t("正在校对…")}
          {proofread.total > 1 && (
            <span className="tabular font-mono">
              {" "}
              {proofread.done + 1} / {proofread.total}
            </span>
          )}
        </span>
        <TextLink className="text-[12px]" onClick={cancelProofread}>
          {t("取消")}
        </TextLink>
      </div>
    );
  }
  if (!proofread.suggestions.length) {
    return (
      <div className={bar}>
        <Sparkles size={13} className="shrink-0" />
        <span>{t("AI 没有发现明显听错的字。")}</span>
        {close}
      </div>
    );
  }
  return (
    <div className={bar}>
      <Sparkles size={13} className="shrink-0" />
      <button title={t("播放下一处")} onClick={playNext} className="transition-colors hover:text-fg">
        {withCount(t("AI 找到 {count} 处可能听错，写在句子下面", { n: proofread.suggestions.length }), proofread.suggestions.length)}
      </button>
      <Button className={`${small} ml-auto`} onClick={() => void acceptAll()}>
        {t("全部改正")}
      </Button>
      <TextLink className="text-[12px]" onClick={closeProofread}>
        {t("全部忽略")}
      </TextLink>
    </div>
  );
}

/** `text` with its {count} slot drawn as a tabular number (the entry gets the number as `n`, for plurals). */
function withCount(text: string, count: number) {
  const [before, after = ""] = text.split("{count}");
  return (
    <>
      {before}
      <span className="tabular font-mono">{count}</span>
      {after}
    </>
  );
}

/** Plays the next sentence with a suggestion, so it can be checked by ear. */
function playNext() {
  const { proofread, transcript, time, playSentence } = useApp.getState();
  if (proofread?.state !== "done" || !transcript) return;
  const rows = [...new Set(proofread.suggestions.map((s) => s.index))].sort((a, b) => a - b);
  const next = rows.find((i) => transcript.sentences[i].start > time + 0.5) ?? rows[0];
  if (next !== undefined) playSentence(next);
}

/** Under a sentence: the AI's fix, its reason, and accept / ignore. */
export function SuggestionNote({ suggestion }: { suggestion: Suggestion }) {
  const { acceptSuggestion, ignoreSuggestion } = useApp.getState();
  return (
    <div className="mt-0.5 mb-1.5 flex animate-fade flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-muted">
      <span className="flex items-center gap-1.5 font-script text-[15px] text-fg">
        <Sparkles size={12} className="shrink-0 text-muted" aria-label={t("AI 建议")} />
        <span className="line-through decoration-faint">{suggestion.from}</span>
        <ArrowRight size={12} className="shrink-0 text-faint" />
        <span>{suggestion.to}</span>
      </span>
      {suggestion.reason && <span className="min-w-0">{suggestion.reason}</span>}
      <span className="flex items-center gap-2">
        <Button className="h-6 px-2 text-[12px]" onClick={() => void acceptSuggestion(suggestion)}>
          {t("改正")}
        </Button>
        <TextLink className="text-[12px]" onClick={() => ignoreSuggestion(suggestion)}>
          {t("忽略")}
        </TextLink>
      </span>
    </div>
  );
}
