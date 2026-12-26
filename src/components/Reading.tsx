import { AlertCircle, BookOpenText, MessagesSquare, LoaderCircle, Pause, Square, X } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useDismiss } from "../hooks/useDismiss";
import { t, tk } from "../lib/i18n";
import { usePracticePlugin } from "../lib/practicePlugins";
import { readingHow, readingRange, readingsFor, type ReadingHow, type ReadingScope } from "../lib/readings";
import { clampRounds, drillNote } from "../lib/rounds";
import { sectionIndexOf, sectionName, sectionsOf } from "../lib/sections";
import { sentenceIndexAt } from "../lib/sentences";
import { useApp } from "../store";
import { RoundsInput } from "./Drill";
import { Button, fillNodes, IconButton, Kbd, TextLink } from "./ui";

const Dialogue = lazy(() => import("./Dialogue").then((m) => ({ default: m.Dialogue })));

// In the order to learn them. `note` is the tooltip with the details; 逐句跟读's depends on 每句几遍 (drillNote).
const MODES: { mode: ReadingHow; label: string; line: string; note: string }[] = [
  { mode: "drill", label: tk("逐句跟读"), line: tk("听一句，说一句，自动到下一句"), note: "" },
  {
    mode: "shadow",
    label: tk("跟着原文读"),
    line: tk("原文一直放，你贴着它同时说"),
    note: tk("原文一直往下放，你跟着读（不戴耳机也可以，录进来的原文会被去掉）。"),
  },
  { mode: "read", label: tk("自己读"), line: tk("不放原文，你一个人读完整段"), note: tk("不放原文，你按自己的速度读；停顿一下，高亮就跳到下一句。") },
];

/**
 * Under the list header: why a paragraph recording didn't start or wasn't kept
 * (the mic, or nothing heard). Nothing else shows it then — the live bar is
 * gone and no reading is open.
 */
export function ReadingProblem() {
  const error = useApp((s) => (!s.live && !s.shownReading ? s.readingError : null));
  if (!error) return null;
  return (
    <div className="mx-auto flex w-full max-w-[760px] animate-fade items-start gap-2 pr-8 pb-2.5 pl-10 text-[12px] text-danger">
      <AlertCircle size={14} className="mt-[5px] shrink-0" />
      <span className="min-w-0 py-1 break-words">{error}</span>
      <IconButton title={t("知道了")} onClick={() => useApp.getState().showReading(null)} className="ml-auto !h-6 !min-w-6 shrink-0">
        <X />
      </IconButton>
    </div>
  );
}

/** In the list header: practise a whole paragraph (or the text), picking how. */
export function ReadingButton() {
  const open = useApp((s) => s.readingMenu);
  const enabled = usePracticePlugin("dialogue");
  const [dialogue, setDialogue] = useState<[number, number] | null>(null);
  const closeDialogue = useCallback(() => setDialogue(null), []);
  const setOpen = useApp.getState().setReadingMenu;
  const root = useRef<HTMLDivElement>(null);
  useDismiss(open, () => setOpen(false), root);
  const busy = useApp((s) => !!s.live || !!s.rec || !!s.drill);
  return (
    <div ref={root} className="relative">
      {/* The header's one practice action: filled and always named, never one more icon. */}
      <button
        title={t("跟读这一段或全文")}
        aria-label={t("跟读")}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={busy}
        onClick={() => setOpen(!open)}
        className={`flex h-7 items-center gap-1.5 rounded-[8px] px-2 text-[12px] font-medium whitespace-nowrap text-fg ${open ? "bg-press" : "btn disabled:opacity-35"}`}
      >
        <BookOpenText size={14} strokeWidth={2} aria-hidden />
        {t("跟读")}
      </button>
      {open && <ReadingMenu onClose={() => setOpen(false)} onDialogue={enabled ? setDialogue : undefined} />}
      {enabled && dialogue && <Suspense fallback={null}><Dialogue plan={enabled} initial={dialogue} close={closeDialogue} /></Suspense>}
    </div>
  );
}

/** Each way to practise as a picture of who speaks when; picking one starts it. */
function ReadingMenu({ onClose, onDialogue }: { onClose: () => void; onDialogue?: (range: [number, number]) => void }) {
  const last = useApp((s) => readingHow(s.settings));
  const along = useApp((s) => s.settings.recordMode === "shadow");
  const drill = useApp((s) => drillNote(s.settings.recordMode, clampRounds(s.settings.drillRounds)));
  const sections = useApp((s) => sectionsOf(s.transcript));
  const count = useApp((s) => s.transcript?.sentences.length ?? 0);
  const here = useApp((s) => s.loopSentence ?? Math.max(0, sentenceIndexAt(s.transcript?.sentences ?? [], s.time)));
  const [scope, setScope] = useState<ReadingScope>(sections.length > 1 ? "section" : "all");
  const [first, end] = readingRange(scope, sections, here, count);
  const past = useApp((s) => {
    const list = s.transcript?.sentences;
    return list?.[first] && list[end - 1] ? readingsFor(s.readings, list[first].start, list[end - 1].end).length : 0;
  });
  // Nothing of yours on this track yet: say which to start with.
  const fresh = useApp((s) => s.takes.length === 0 && s.readings.length === 0);
  const flowOpen = useApp((s) => s.flow?.path === s.current?.path);
  const { startReading, startDrill, setParagraphMode, showReading, openFlow } = useApp.getState();
  const start = (mode: ReadingHow) => {
    onClose();
    if (mode !== "drill") return void startReading({ scope, mode });
    setParagraphMode(mode); // ⇧M does it again
    startDrill({ scope });
  };
  const latest = () => {
    const s = useApp.getState();
    const list = s.transcript!.sentences;
    return readingsFor(s.readings, list[first].start, list[end - 1].end).at(-1);
  };
  // Under a video there may be little room below the button: as tall as fits, and it scrolls.
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<number>();
  useLayoutEffect(() => {
    const fit = () => {
      const button = box.current?.parentElement?.getBoundingClientRect();
      if (button) setRoom(window.innerHeight - button.bottom - 6 - 12);
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return (
    <div
      ref={box}
      role="dialog"
      aria-label={t("跟读")}
      style={{ maxHeight: room }}
      className="absolute top-full right-0 z-20 mt-1.5 w-[372px] origin-top-right animate-pop-in overflow-y-auto overscroll-contain rounded-[12px] bg-raised p-3 text-[13px] shadow-lift"
    >
      <div className="flex items-baseline gap-3">
        <p className="font-heading text-[14px] font-semibold">{t("选一种，点了就开始")}</p>
        <span className="tabular ml-auto shrink-0 text-[12px] text-muted">{t("{n} 句", { n: end - first })}</span>
      </div>
      {sections.length > 1 && (
        <Choice
          label={t("读哪些")}
          value={scope}
          options={[
            ["section", sectionName(sections, sectionIndexOf(sections, here))],
            ["all", t("全文")],
          ]}
          onChange={(v) => setScope(v as ReadingScope)}
        />
      )}
      <div className="mt-2.5 flex flex-col gap-1.5">
        {MODES.map((m) => (
          <div key={m.mode} className="rounded-[10px] shadow-[inset_0_0_0_1px_var(--line)] transition-shadow duration-150 hover:shadow-[inset_0_0_0_1px_var(--line-strong)]">
            <button
              title={m.mode === "drill" ? drill : t(m.note)}
              onClick={() => start(m.mode)}
              className="flex w-full items-center gap-3 rounded-[10px] p-2.5 text-left transition-colors duration-150 hover:bg-hover active:bg-press"
            >
              <WhoSpeaks how={m.mode} along={along} />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-medium">
                  {t(m.label)}
                  {fresh && m.mode === "drill" && <span className="tint rounded-[5px] px-1.5 text-[11px] whitespace-nowrap text-muted">{t("新手推荐")}</span>}
                  {last === m.mode && (
                    <span className="ml-auto flex shrink-0 gap-0.5" aria-hidden>
                      <Kbd>⇧</Kbd>
                      <Kbd>M</Kbd>
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-[12px] leading-snug text-muted">{m.mode === "drill" && along ? t("原句一放你就跟着说，自动到下一句") : t(m.line)}</span>
              </span>
            </button>
            {m.mode === "drill" && (
              <div className="flex items-start gap-2 pr-2.5 pb-2.5 pl-[154px]">
                <span className="mt-1.5 shrink-0 text-[12px] text-muted">{t("每句")}</span>
                <RoundsInput />
              </div>
            )}
          </div>
        ))}
      </div>
      {onDialogue && count >= 2 && (
        <button
          className="mt-1.5 flex w-full items-center gap-3 rounded-[10px] p-2.5 text-left shadow-[inset_0_0_0_1px_var(--line)] hover:bg-hover"
          onClick={() => {
            onClose();
            onDialogue(end - first >= 2 ? [first, end] : [Math.min(first, count - 2), Math.min(first + 2, count)]);
          }}
        >
          <MessagesSquare size={20} className="mx-2 shrink-0 text-muted" />
          <span><span className="block font-medium">{t("接话对练")}</span>
            <span className="text-[12px] text-muted">{t("选一个角色，听对方说，轮到你时接话")}</span>
          </span>
        </button>
      )}
      <p className="mt-2 text-[12px] leading-snug text-faint">{t("录音按句子分开保存，录完可以逐句和原文对比。")}</p>
      {(past > 0 || !flowOpen) && (
        <div className="mt-1.5 flex items-center gap-3 text-[12px]">
          {past > 0 && (
            <TextLink
              className="text-[12px]"
              title={t("看上次的整段录音")}
              onClick={() => {
                onClose();
                const r = latest();
                if (r) showReading(r.id);
              }}
            >
              {t("看上次的整段录音")}
            </TextLink>
          )}
          {!flowOpen && (
            <TextLink
              className="ml-auto text-[12px]"
              title={t("先完整听一遍，再逐句跟读，最后整段录音")}
              onClick={() => {
                onClose();
                openFlow();
              }}
            >
              {t("推荐练法")}
            </TextLink>
          )}
        </div>
      )}
    </div>
  );
}

/** [from, to] in percent of the picture's width: when the original sounds, and when you speak. */
function lanesOf(how: ReadingHow, along: boolean): { original: [number, number][]; you: [number, number][] } {
  if (how === "read") return { original: [], you: [[0, 100]] };
  if (how === "shadow") return { original: [[0, 96]], you: [[4, 100]] };
  // 逐句跟读 said along with the original (跟着说), or after it.
  if (along) return { original: [[0, 42], [54, 96]], you: [[4, 46], [58, 100]] };
  return { original: [[0, 22], [52, 74]], you: [[26, 48], [78, 100]] };
}

/** Two little waveforms, the original's over yours, and a line passing over them (still under Reduce Motion). */
function WhoSpeaks({ how, along }: { how: ReadingHow; along: boolean }) {
  const { original, you } = lanesOf(how, along);
  return (
    <span className="grid w-[132px] shrink-0 grid-cols-[auto_1fr] items-center gap-x-1.5 gap-y-1 text-[11px] leading-none" aria-hidden>
      <span className="max-w-[44px] truncate text-faint">{t("原句")}</span>
      <MiniWave spans={original} className="text-muted" />
      <span className="max-w-[44px] truncate text-danger">{t("你")}</span>
      <MiniWave spans={you} className="text-danger" />
    </span>
  );
}

function MiniWave({ spans, className }: { spans: [number, number][]; className: string }) {
  const bars = Array.from({ length: 25 }, (_, i) => i * 4 + 1).filter((x) => spans.some(([a, b]) => x >= a && x <= b));
  return (
    <span className={`relative block h-5 overflow-hidden ${className}`}>
      <svg viewBox="0 0 100 20" preserveAspectRatio="none" className="absolute inset-0 size-full">
        {bars.length === 0 && <line x1="0" x2="100" y1="10" y2="10" stroke="var(--line-strong)" strokeWidth="1.5" strokeDasharray="2 3" />}
        {bars.map((x) => {
          const h = 5 + Math.abs(Math.sin(x * 1.7) * 9 + Math.sin(x * 0.23) * 4);
          return <rect key={x} x={x - 1.1} y={10 - h / 2} width="2.2" height={h} rx="1.1" fill="currentColor" />;
        })}
      </svg>
      <span className="absolute inset-0 animate-sweep border-l-[1.5px] border-fg motion-reduce:hidden" />
    </span>
  );
}

function Choice({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <div className="mt-2 flex items-center gap-2">
      <span className="shrink-0 text-[12px] text-muted">{label}</span>
      <div className="tint flex min-h-7 min-w-0 flex-1 rounded-[8px] p-0.5" role="radiogroup" aria-label={label}>
        {options.map(([v, text]) => (
          <button
            key={v}
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={`min-w-0 flex-1 rounded-[6px] px-2 py-1 text-[12px] leading-tight font-medium transition-[background-color,color] duration-150 ${
              value === v ? "bg-raised text-fg shadow-[inset_0_0_0_1px_var(--line)]" : "text-muted hover:text-fg"
            }`}
          >
            <span className="line-clamp-2 break-words">{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Takes the list header's place while a paragraph is being read. */
export function LiveReadingBar() {
  const live = useApp((s) => s.live);
  const { finishReading, cancelReading } = useApp.getState();
  const paused = live?.pausedAt != null;
  const ticking = useClock(live?.phase === "reading" && !paused ? live.startedAt : null);
  if (!live) return null;
  const reading = live.phase === "reading";
  // Paused, the clock stands where it was (going on, it leaves the pause out).
  const secs = live.pausedAt !== null ? (live.pausedAt - live.startedAt) / 1000 : ticking;
  const label = live.mode === "read" ? t("自己读") : t("跟着原文读");
  const at = live.mode === "read" ? live.current : null;
  return (
    <div className="mx-auto w-full max-w-[760px] pr-8 pl-10">
      <div className="flex h-10 items-center gap-3 text-[13px]">
        {live.phase === "starting" || live.phase === "saving" ? (
          <span className="flex items-center gap-2 text-muted">
            <LoaderCircle size={14} className="animate-spin" />
            {live.phase === "starting" ? t("正在打开麦克风…") : live.mode === "shadow" ? t("正在去掉录进来的原文，按句子分开…") : t("正在按句子分开…")}
          </span>
        ) : (
          <>
            <span className="flex shrink-0 items-center gap-1.5 font-medium text-fg" title={paused ? t("按底部的播放键继续") : undefined}>
              {paused ? (
                <Pause size={12} fill="currentColor" strokeWidth={0} />
              ) : (
                <span className="relative grid size-2.5 place-items-center">
                  <span className="absolute size-2.5 rounded-full bg-danger/25" />
                  <span className="size-2 rounded-full bg-danger" />
                </span>
              )}
              {paused ? `${label} · ${t("已暂停")}` : label}
            </span>
            {at !== null && (
              <span className="tabular shrink-0 text-[12px] text-muted">
                {fillNodes(t("第 {n} / {total} 句", { total: live.end - live.first }), { n: <span className="font-mono text-fg">{at - live.first + 1}</span> })}
              </span>
            )}
            <Meter levels={live.levels} />
            <span className="tabular w-10 shrink-0 text-right font-mono text-[12px] text-fg">{fmt(secs)}</span>
            <Button className="h-7 px-2.5" title={t("读完了 (空格)")} onClick={() => void finishReading()}>
              <Square size={10} fill="currentColor" strokeWidth={0} /> {t("读完了")}
            </Button>
            <button className="shrink-0 text-[12px] text-faint hover:text-fg" onClick={cancelReading}>
              {t("取消")}
            </button>
          </>
        )}
      </div>
      {reading && (
        <p className="-mt-1 pb-1.5 text-[12px] text-faint">
          {live.mode === "read" ? (
            <>
              {t("停顿一下就跳到下一句，读完最后一句会自动结束")} · {t("高亮不对时按")} <Kbd>[</Kbd> <Kbd>]</Kbd> · <EndKeys />
            </>
          ) : (
            <>
              {t("原文放完、你停下就结束")} · <EndKeys />
            </>
          )}
        </p>
      )}
    </div>
  );
}

/** "Space to finish · Esc to cancel", the keys where the language puts them. */
function EndKeys() {
  return (
    <>
      {fillNodes(t("{key} 结束"), { key: <Kbd>{t("空格")}</Kbd> })} · {fillNodes(t("{key} 取消"), { key: <Kbd>Esc</Kbd> })}
    </>
  );
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Seconds since `from` (ms), ticking. */
function useClock(from: number | null) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (from === null) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [from]);
  return from === null ? 0 : Math.max(0, (now - from) / 1000);
}

function Meter({ levels }: { levels: number[] }) {
  const n = 32;
  const bars = [...Array(Math.max(0, n - levels.length)).fill(0), ...levels.slice(-n)] as number[];
  return (
    <span className="flex h-6 min-w-0 flex-1 items-center gap-[2px]" aria-hidden>
      {bars.map((v, i) => (
        <span key={i} className="min-w-0 flex-1 rounded-full bg-fg/70" style={{ height: `${Math.max(8, Math.min(1, v * 1.15) ** 2 * 100)}%`, opacity: v < 0.05 ? 0.25 : 1 }} />
      ))}
    </span>
  );
}
