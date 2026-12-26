import { ArrowLeft, Check, Copy, LoaderCircle, RotateCw } from "lucide-react";
import { useEffect, useState } from "react";
import { api, type AiOverview, type Sentence, type Summary } from "../lib/api";
import { featureReady } from "../lib/aiReady";
import { copyText } from "../lib/clipboard";
import { t } from "../lib/i18n";
import { playingPoint, timeOf, toMarkdown } from "../lib/mindmap";
import { formatTime } from "../lib/time";
import { useApp } from "../store";
import { summaryKey, summaryPlugin, type SummaryEntry } from "../summarySlice";
import { MindMap } from "./MindMap";
import { Button, IconButton, Segmented, TextLink } from "./ui";

type Tab = "points" | "map";

/** "DeepSeek · deepseek-chat", and whether it runs on this computer. */
function serviceOf(ai: AiOverview | null) {
  const choice = ai?.config.chat;
  const preset = ai?.presets.find((p) => p.id === choice?.provider);
  return preset && choice ? { label: `${preset.name} · ${choice.model}`, local: preset.local } : null;
}

/**
 * 总结, in place of the sentence list (opened from its ⋯): what a plugin made of the whole
 * transcript, as an overview (headline, paragraph, key points) or a mind map. Every point and
 * branch that says where it is plays from that sentence, and the one playing is lit.
 */
export function SummaryView() {
  const plugin = useApp(summaryPlugin);
  const mode = plugin?.settings.find((s) => s.key === "mode" && s.options.some((o) => o.value === "expressions"));
  const expressions = mode?.value === "expressions";
  const points = expressions ? t("实用表达") : t("要点");
  const key = useApp(summaryKey);
  const entry = useApp((s) => s.summaries[key]);
  const run = useApp((s) => s.summaryRunning);
  const [saving, setSaving] = useState(false);
  const sentences = useApp((s) => s.transcript?.sentences ?? []);
  const [tab, setTab] = useState<Tab>("points");
  const { closeSummary, makeSummary, cancelSummary, loadSummary, setPlugins, say } = useApp.getState();
  useEffect(() => {
    setTab("points");
    loadSummary();
  }, [key, loadSummary]);
  const switchMode = async (value: string | boolean) => {
    if (!plugin || !mode || saving || run || mode.value === value) return;
    setSaving(true);
    try {
      setPlugins(await api.plugins.setSetting(plugin.id, mode.key, value));
    } catch (e) {
      say(String(e));
    } finally {
      setSaving(false);
    }
  };
  const value = entry?.state === "done" || entry?.state === "failed" ? entry.value : undefined;
  const [copied, setCopied] = useState(false);
  useEffect(() => setCopied(false), [value]);
  const copy = () => {
    if (!value) return;
    void copyText(toMarkdown(value, sentences, { points, map: t("思维导图") }));
    setCopied(true);
  };
  const busy = !!run || saving;

  return (
    <section className="flex min-h-0 flex-1 animate-fade flex-col">
      <div className="relative z-10 shrink-0 border-b border-line">
        <div className="mx-auto flex h-10 w-full max-w-[760px] items-center gap-2 pr-8 pl-10">
          <TextLink className="flex items-center gap-1 text-[12px]" onClick={closeSummary}>
            <ArrowLeft size={14} strokeWidth={1.9} />
            {t("字幕")}
          </TextLink>
          {value && (
            <Segmented
              small
              className="ml-auto w-[180px]"
              label={t("总结")}
              value={tab}
              onChange={setTab}
              choices={[
                { value: "points", label: points },
                { value: "map", label: t("思维导图") },
              ]}
            />
          )}
          {value && (
            <span className="flex items-center gap-0.5">
              <IconButton title={copied ? t("已复制") : t("复制为 Markdown")} aria-label={t("复制为 Markdown")} onClick={copy}>
                {copied ? <Check /> : <Copy />}
              </IconButton>
              <IconButton title={t("重新生成")} aria-label={t("重新生成")} disabled={busy} onClick={() => void makeSummary()}>
                <RotateCw />
              </IconButton>
            </span>
          )}
        </div>
      </div>
      {mode && (
        <fieldset className="mx-auto w-full max-w-[760px] shrink-0 px-10 pt-3 disabled:opacity-60" disabled={busy}>
          <Segmented small className="max-w-[360px]" label={mode.label} value={mode.value} choices={mode.options} onChange={switchMode} />
        </fieldset>
      )}
      {run && run.key !== key ? (
        <div className="mx-auto flex w-full max-w-[760px] items-center gap-2 px-10 py-3 text-[12px] text-muted" role="status">
          {t("正在生成另一份内容…")}
          <TextLink onClick={cancelSummary}>{t("取消")}</TextLink>
        </div>
      ) : (
        <Status entry={entry} count={sentences.length} expressions={expressions} saving={saving} />
      )}
      {value && tab === "points" && <Points heading={points} summary={value} sentences={sentences} />}
      {value && tab === "map" && <MindMap summary={value} sentences={sentences} />}
    </section>
  );
}

/** Before there is a summary: what will be sent where; then progress, or why it failed. */
function Status({ entry, count, expressions, saving }: { entry: SummaryEntry | undefined; count: number; expressions: boolean; saving: boolean }) {
  const ai = useApp((s) => s.ai);
  const ready = useApp((s) => featureReady("chat", s.ai, s.local));
  const plugin = useApp(summaryPlugin)?.name ?? "";
  const { makeSummary, cancelSummary, setSettingsOpen } = useApp.getState();
  const service = serviceOf(ai);
  if (saving || !entry || entry.state === "loading") return null;
  const bar = "mx-auto flex w-full max-w-[760px] animate-fade items-center gap-2 px-10 py-3 text-[12px] text-muted";

  if (entry.state === "running") {
    return (
      <div className={bar} role="status">
        <LoaderCircle size={13} className="shrink-0 animate-spin" />
        <span className="min-w-0 truncate">{entry.message || t("正在请 {service} 整理…", { service: service?.label ?? "AI" })}</span>
        {entry.total > 1 && (
          <span className="tabular shrink-0 font-mono text-faint">
            {Math.min(entry.done + 1, entry.total)} / {entry.total}
          </span>
        )}
        <TextLink className="text-[12px]" onClick={cancelSummary}>
          {t("取消")}
        </TextLink>
      </div>
    );
  }
  if (entry.state === "failed") {
    return (
      <div className={bar} role="alert">
        <span className="min-w-0 text-danger">{entry.message}</span>
        <Button className="h-7 shrink-0 px-2.5 text-[12px]" onClick={() => void makeSummary()}>
          {t("再试一次")}
        </Button>
      </div>
    );
  }
  if (entry.state === "done") {
    if (!entry.value.stale) return null;
    return (
      <div className={bar}>
        <span className="min-w-0">{t("字幕改过了，这份总结是按改之前的字幕做的。")}</span>
        <TextLink className="text-[12px]" onClick={() => void makeSummary()}>
          {t("重新生成")}
        </TextLink>
      </div>
    );
  }

  // None made yet.
  return (
    <div className="mx-auto w-full max-w-[760px] animate-fade px-10 pt-10">
      <h2 className="font-heading text-[22px] leading-tight font-semibold">{expressions ? t("五个实用表达") : t("这一集讲了什么")}</h2>
      <p className="mt-2 max-w-[520px] text-[14px] leading-relaxed text-muted">
        {expressions ? t("从字幕里挑出最多五个值得跟读的表达，看看什么时候用、还能怎么说。点一下就能回听原句。") : t("把整集字幕整理成一段总结、几条要点和一张思维导图。每一项都能点回原文那一句，先看个大概再去跟读，或者听完回顾。")}
      </p>
      {ready && service ? (
        <>
          <p className="mt-4 max-w-[520px] text-[12px] leading-relaxed text-faint">
            {t("「{plugin}」会把这 {count} 句字幕交给 {label}（你为「句子解释」选的服务）。长的音频要分几次问，会多用一些额度。", {
              plugin,
              count,
              n: count,
              label: service.label,
            })}
          </p>
          <Button primary className="mt-5 h-8 px-3.5 text-[13px]" onClick={() => void makeSummary()}>
            {expressions ? t("提取表达") : t("生成总结")}
          </Button>
        </>
      ) : (
        <div className="mt-5 flex items-center gap-2.5 text-[13px] text-muted">
          <span>{t("总结用「句子解释」的服务，还没有设置好。")}</span>
          <Button className="h-7 px-2.5 text-[12px]" onClick={() => setSettingsOpen(true, "ai")}>
            {t("去设置")}
          </Button>
        </div>
      )}
    </div>
  );
}

/** A point or branch's time, to play from (none when it doesn't say where it is). */
export function TimeLabel({ time }: { time: number | null }) {
  if (time === null) return null;
  return <span className="tabular font-mono text-[11px]">{formatTime(time)}</span>;
}

/** The overview: headline, paragraph, the key points to play from, and who made it. */
function Points({ summary, sentences, heading }: { summary: Summary; sentences: Sentence[]; heading: string }) {
  const playing = useApp((s) => playingPoint(summary.points, sentences, s.time));
  const { playSentence } = useApp.getState();
  return (
    <div className="scrollbar-none min-h-0 flex-1 overflow-y-auto overscroll-contain [mask-image:linear-gradient(to_bottom,black_calc(100%-32px),transparent)]">
      <article className="mx-auto w-full max-w-[760px] px-10 pt-7 pb-14">
        <h1 className="font-heading text-[22px] leading-snug font-semibold tracking-[-0.01em]">{summary.title}</h1>
        {summary.summary && <p className="mt-3 text-[15px] leading-[1.75] whitespace-pre-line text-fg/90">{summary.summary}</p>}
        {summary.points.length > 0 && (
          <>
            <h2 className="mt-8 mb-2 font-heading text-[13px] font-semibold text-muted">{heading}</h2>
            <ol className="-mx-2.5">
              {summary.points.map((p, i) => {
                const time = timeOf(p, sentences);
                const active = i === playing;
                return (
                  <li key={i}>
                    <button
                      disabled={time === null}
                      onClick={() => p.at !== undefined && playSentence(p.at)}
                      title={time === null ? undefined : t("从这里播放")}
                      className={`grid w-full grid-cols-[44px_1fr] items-baseline gap-2 rounded-[8px] px-2.5 py-2 text-left text-[14px] leading-relaxed transition-colors duration-150 enabled:cursor-pointer ${
                        active ? "bg-hover text-fg" : "text-fg/85 enabled:hover:bg-hover/60"
                      }`}
                    >
                      <span className={active ? "text-fg" : "text-faint"}>
                        <TimeLabel time={time} />
                      </span>
                      <span>{p.text}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </>
        )}
        <p className="mt-8 text-[11px] text-faint">{t("由「{plugin}」用 {source} 生成，可能有错，以原文为准。", { plugin: summary.plugin, source: summary.source })}</p>
      </article>
    </div>
  );
}
