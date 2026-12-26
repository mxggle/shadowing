import { AudioLines, ChevronLeft, ChevronRight, Eye, Play, Search, Square, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, type PhraseHit, type Track } from "../lib/api";
import { isCancelled, t } from "../lib/i18n";
import { findPhrases, searchPaths } from "../lib/phrases";
import { usePracticePlugin } from "../lib/practicePlugins";
import { formatTime } from "../lib/time";
import { useApp } from "../store";
import { Button, fieldClass, IconButton } from "./ui";

export function PhraseButton() {
  const enabled = usePracticePlugin("phrases");
  const scenes = usePracticePlugin("scenes");
  const tracks = useApp((s) => s.folder?.tracks.length ? s.folder.tracks : scenes && s.current?.scene ? s.scenes : undefined);
  const busy = useApp((s) => !!(s.rec || s.live || s.drill || s.dialoguePath));
  const [initial, setInitial] = useState<string | null>(null);
  if (!enabled || !tracks?.length) return null;
  return (
    <div className="shrink-0 border-t border-line px-2.5 py-2">
      <button
        className="flex h-[30px] w-full items-center gap-2 rounded-[8px] px-2.5 text-[13px] text-fg/80 hover:bg-hover hover:text-fg disabled:opacity-40"
        disabled={busy} aria-haspopup="dialog"
        onClick={() => setInitial(window.getSelection()?.toString().trim().slice(0, 120) ?? "")}
      >
        <AudioLines size={14} strokeWidth={2} /> {t("跨节目听辨")}
      </button>
      {initial !== null && !busy && <PhraseDialog plan={enabled} tracks={tracks} initial={initial} close={() => setInitial(null)} />}
    </div>
  );
}

function PhraseDialog({ plan, tracks, initial, close }: { plan: import("../lib/exercises").Plan<"phrases">; tracks: Track[]; initial: string; close: () => void }) {
  const PAGE = plan.pageSize;
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<AbortController | null>(null);
  const playback = useRef(0);
  const timer = useRef<number>(undefined);
  const [draft, setDraft] = useState(initial);
  const [query, setQuery] = useState("");
  const [scanned, setScanned] = useState<number | null>(null);
  const [hits, setHits] = useState<PhraseHit[]>([]);
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [playing, setPlaying] = useState<string | null>(null);
  const current = useApp((s) => s.current?.path);
  const paths = useMemo(() => searchPaths(plan, tracks, current), [plan, tracks, current]);

  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    modal.querySelector("input")?.focus();
    return () => {
      search.current?.abort();
      ++playback.current;
      window.clearTimeout(timer.current);
      void api.phraseStop().catch(() => {});
      modal.close();
    };
  }, []);

  function stop() {
    ++playback.current;
    window.clearTimeout(timer.current);
    setPlaying(null);
    void api.phraseStop().catch(() => {});
  }

  async function submit() {
    const needle = draft.trim();
    if (!needle) return;
    stop();
    search.current?.abort();
    const run = new AbortController();
    search.current = run;
    setRevealed(new Set());
    setPage(0);
    setHits([]);
    setQuery(needle);
    setScanned(0);
    setError("");
    try {
      const found = await findPhrases(plan, paths, needle, api.phraseSearch, run.signal, setScanned);
      if (!run.signal.aborted) {
        setHits(found);
        if (plan.reveal) setRevealed(new Set(found.map((hit) => hit.path)));
      }
    } catch (e) {
      if (!run.signal.aborted) setError(String(e));
    } finally {
      if (!run.signal.aborted) setScanned(null);
    }
  }

  async function hear(hit: PhraseHit) {
    if (playing === hit.path) return stop();
    const token = ++playback.current;
    window.clearTimeout(timer.current);
    const app = useApp.getState();
    app.paceReset();
    if (app.playingTake) app.stopTake();
    if (app.playingReading) app.stopReadingPlayback();
    if (app.playing) app.toggle();
    setError("");
    setPlaying(hit.path);
    try {
      const seconds = await api.phrasePreview(hit);
      if (token === playback.current) timer.current = window.setTimeout(() => setPlaying(null), seconds * 1000);
    } catch (e) {
      if (token !== playback.current) return;
      setPlaying(null);
      if (!isCancelled(e)) setError(String(e));
    }
  }

  function move(step: number) {
    stop();
    setPage((n) => n + step);
    setError("");
  }

  return (
    <dialog ref={dialog} data-phrases aria-labelledby="phrases-title" onCancel={close}
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
      className="m-auto w-[min(560px,92vw)] max-w-none overflow-hidden rounded-[16px] bg-raised text-fg shadow-lift backdrop:bg-black/25 dark:backdrop:bg-black/50">
      <div className="flex max-h-[85vh] flex-col p-5">
        <header className="flex items-center justify-between gap-3">
          <h2 id="phrases-title" className="font-heading text-[20px] font-semibold">{t("跨节目听辨")}</h2>
          <IconButton title={t("关闭 (Esc)")} onClick={close}><X /></IconButton>
        </header>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">
          {tracks[0]?.scene
            ? t("在英语情景对话里搜索，比如 to。每段对话取一句，先听，再看原文。")
            : t("只搜索当前文件夹的字幕。每个音频取一句，先听，再看原文。")}
        </p>
        <form className="mt-4 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <input type="search" maxLength={120} value={draft} className={fieldClass} aria-label={t("想听的表达")}
            placeholder={t("输入一个词或短语")} onChange={(e) => setDraft(e.target.value)} />
          <Button primary disabled={!draft.trim()} type="submit"><Search size={14} />{t("搜索")}</Button>
        </form>
        <div role="status" className="mt-3 flex items-center justify-between gap-2 text-[12px] text-muted">
          {scanned !== null ? t("正在搜索 {n} / {total}", { n: scanned, total: paths.length })
            : hits.length ? <span className="truncate">{t("「{query}」出现在 {n} 个音频中", { query, n: hits.length })}</span>
            : query && !error ? t("没找到这个表达。试试更短的词，或先给音频加上字幕。") : null}
          {hits.length > PAGE && (
            <div className="flex shrink-0 items-center gap-1">
              <IconButton title={t("上一组")} disabled={!page} onClick={() => move(-1)}><ChevronLeft /></IconButton>
              <span className="tabular">{page + 1} / {Math.ceil(hits.length / PAGE)}</span>
              <IconButton title={t("下一组")} disabled={(page + 1) * PAGE >= hits.length} onClick={() => move(1)}><ChevronRight /></IconButton>
            </div>
          )}
        </div>
        {error && <p role="alert" className="mt-2 text-[12px] text-danger">{error}</p>}
        <ol className="min-h-0 divide-y divide-line overflow-y-auto">
          {hits.slice(page * PAGE, (page + 1) * PAGE).map((hit) => {
            const visible = revealed.has(hit.path);
            const active = playing === hit.path;
            const name = tracks.find((track) => track.path === hit.path)?.name;
            return (
              <li key={hit.path} className="flex items-start gap-3 py-3 last:pb-0">
                <IconButton active={active} title={active ? t("停止播放") : t("听原句")} onClick={() => void hear(hit)}>
                  {active ? <Square /> : <Play />}
                </IconButton>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] leading-7 text-muted" title={name}>{name} · {formatTime(hit.start)}</p>
                  {visible && <p className="mt-1 select-text font-script text-[16px] leading-relaxed break-words">{hit.text}</p>}
                </div>
                <IconButton title={visible ? t("隐藏原句") : t("显示原句")} active={visible} aria-pressed={visible}
                  onClick={() => setRevealed((before) => {
                    const after = new Set(before);
                    if (visible) after.delete(hit.path); else after.add(hit.path);
                    return after;
                  })}>
                  <Eye />
                </IconButton>
              </li>
            );
          })}
        </ol>
      </div>
    </dialog>
  );
}
