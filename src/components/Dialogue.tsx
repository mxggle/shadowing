import { ChevronRight, Mic, Play, RotateCcw, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { dialogueCues, dialogueTurns, type Cue } from "../lib/dialogue";
import { t } from "../lib/i18n";
import { speakerName } from "../lib/sentences";
import { useApp, type AppState } from "../store";
import { Button, IconButton } from "./ui";

type Job = "partner" | "record" | "compare" | "mine" | "replay";
const app = useApp.getState;

// Wait on actual engine / recorder transitions, never the nominal cue length.
// Abort removes the subscription before pause/stop can advance the conversation.
function until(signal: AbortSignal, ready: (s: AppState) => boolean, timeout?: number) {
  return new Promise<void>((resolve, reject) => {
    const timer = timeout && window.setTimeout(() => finish(t("这句没能播完，请重试。")), timeout);
    const abort = () => finish("cancelled");
    const unsubscribe = useApp.subscribe(check);
    signal.addEventListener("abort", abort);
    function finish(error?: string) {
      unsubscribe();
      window.clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      if (error) reject(error);
      else resolve();
    }
    function check(s: AppState) {
      if (signal.aborted || s.dialoguePath !== s.current?.path) abort();
      else if (ready(s)) finish();
    }
    check(app());
  });
}

async function partner(signal: AbortSignal, at: number) {
  const s = app();
  const line = s.transcript!.sentences[at];
  s.playPartner(line.start, line.end);
  await until(signal, (now) => now.playing, 5000);
  await until(signal, (now) => !now.playing, 5000 + (line.end - line.start) * 1000 / s.settings.rate);
  if (app().time + 0.15 < Math.min(line.end, app().duration || line.end)) throw new Error(t("这句没能播完，请重试。"));
}

async function playClip(signal: AbortSignal, id: string, what: "mine" | "compare") {
  await app().playTake(id, what, false);
  if (signal.aborted) return;
  const clip = app().playingTake;
  if (!clip || clip.id !== id) throw new Error(app().recError ?? t("这句没能播完，请重试。"));
  await until(signal, (s) => !s.playingTake, clip.duration * 1000 + 5000);
}

export function Dialogue({ plan, initial, close }: { plan: import("../lib/exercises").Plan<"dialogue">; initial: [number, number]; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const run = useRef<AbortController | null>(null);
  const [lines] = useState(() => app().transcript!.sentences);
  const [range, setRange] = useState(initial);
  const [first, end] = range;
  const [script, setScript] = useState(() => dialogueCues(plan, lines, first, end));
  const [role, setRole] = useState(script.roles[plan.learner]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [takes, setTakes] = useState(new Map<number, string>());
  const rec = useApp((s) => s.rec);
  const { cues, roles, labelled } = script;
  const cue = cursor === null ? undefined : cues[cursor];
  const mine = cue?.role === role;
  const id = cue && takes.get(cue.at);
  let previous: Cue | undefined;
  for (let i = (cursor ?? 0) - 1; i >= 0 && !previous; i--) {
    if (cues[i].role !== role) previous = cues[i];
  }
  const valid = cues.some((c) => c.role === role) && cues.some((c) => c.role !== role);

  useEffect(() => {
    const modal = dialog.current!;
    if (!app().openDialogue()) return close();
    modal.showModal();
    const unsubscribe = useApp.subscribe((s) => {
      if (s.current?.path !== s.dialoguePath || s.transcript?.sentences !== lines) {
        run.current?.abort();
        close();
      }
    });
    return () => {
      unsubscribe();
      run.current?.abort();
      app().stopDialogue(true);
      modal.close();
    };
  }, [lines, close]);

  function stop() {
    run.current?.abort();
    run.current = null;
    app().stopDialogue();
    setJob(null);
    if (job === "replay") setCursor(cues.length);
  }

  async function perform(kind: Job, action: (signal: AbortSignal) => Promise<void>) {
    if (run.current) return;
    const controller = new AbortController();
    run.current = controller;
    setJob(kind);
    setError("");
    try {
      await action(controller.signal);
    } catch (e) {
      if (!controller.signal.aborted) {
        app().stopDialogue();
        setError(e instanceof Error ? e.message : String(e));
      }
    } finally {
      if (!controller.signal.aborted) {
        run.current = null;
        setJob(null);
        if (kind === "replay") setCursor(cues.length);
      }
    }
  }

  function advance(from: number, replay = false) {
    setRevealed(false);
    void perform(replay ? "replay" : "partner", async (signal) => {
      const turns = dialogueTurns(cues, role, replay ? takes : undefined);
      for (let i = from; i < turns.length; i++) {
        if (signal.aborted) return;
        setCursor(i);
        const turn = turns[i];
        if (turn.action === "record") return;
        if (turn.action === "mine") await playClip(signal, turn.id, "mine");
        else await partner(signal, turn.at);
      }
      if (!signal.aborted) setCursor(turns.length);
    });
  }

  function record(at: number) {
    void perform("record", async (signal) => {
      const before = app().takes.length;
      await app().startTake(at, { dialogue: true, again: false });
      await until(signal, (s) => !s.rec, 30000 + 1000 * (lines[at].end - lines[at].start) / app().settings.rate);
      if (signal.aborted) return;
      const s = app();
      const take = s.takes.slice(before).find((x) => x.id === s.shownTake);
      if (!take) throw new Error(s.recError ?? t("再试一次"));
      setTakes(new Map(takes).set(at, take.id));
      setRevealed(true);
    });
  }

  function changeRange(a: number, b: number) {
    const updated = dialogueCues(plan, lines, a, b);
    setRange([a, b]);
    setScript(updated);
    if (!updated.roles.includes(role)) setRole(updated.roles[plan.learner]);
  }

  function changeRole(cue: Cue) {
    const next = roles[(roles.indexOf(cue.role) + 1) % roles.length];
    setScript({ ...script, cues: cues.map((c) => c === cue ? { ...c, role: next } : c) });
  }

  return (
    <dialog ref={dialog} aria-label={t("接话对练")} onCancel={close}
      className="m-auto w-[min(540px,92vw)] max-w-none overflow-hidden rounded-[16px] bg-raised text-[13px] text-fg shadow-lift backdrop:bg-black/40 backdrop:backdrop-blur-sm">
      <div className="flex max-h-[86vh] animate-pop-in flex-col">
        <header className="flex shrink-0 items-center gap-3 px-5 pt-4 pb-3">
          <h2 className="font-heading text-[16px] font-semibold">{t("接话对练")}</h2>
          {cue && <span className="tabular text-muted">{t("第 {n} / {total} 句", { n: cursor! + 1, total: cues.length })}</span>}
          <IconButton className="ml-auto" title={t("关闭")} onClick={close}><X /></IconButton>
        </header>
        {cursor === null ? (
          <>
            <div className="flex flex-wrap items-center gap-3 px-5">
              {[t("起始句"), t("结束句")].map((label, i) => (
                <label key={label} className="flex items-center gap-2 text-muted">
                  {label}
                  <input type="number" className="tint w-20 rounded-[7px] px-2 py-1 text-fg" min={i ? first + 2 : 1} max={i ? lines.length : end - 1}
                    defaultValue={i ? end : first + 1}
                    onBlur={(e) => {
                      const field = e.target;
                      if (!field.value || !field.validity.valid) field.value = String(i ? end : first + 1);
                    }}
                    onChange={(e) => {
                      if (e.target.value && e.target.validity.valid) {
                        const n = e.target.valueAsNumber;
                        changeRange(i ? first : n - 1, i ? n : end);
                      }
                    }} />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5 px-5 pt-3">
              {roles.map((n) => <Button key={n} primary={role === n} aria-pressed={role === n} onClick={() => setRole(n)}>{t("我演 {role}", { role: speakerName(n) })}</Button>)}
              <label className="ml-auto flex items-center gap-1.5 text-muted">
                <input type="checkbox" checked={preview} onChange={(e) => setPreview(e.target.checked)} />
                {t("看台词")}
              </label>
            </div>
            <p className="px-5 py-2 text-[12px] text-muted">{labelled ? t("已按说话人分配。点一句可以换角色。") : t("暂按 A、B 交替。点一句可以换角色。")}</p>
            <div className="min-h-0 overflow-y-auto border-y border-line px-3 py-1">
              {cues.map((c) => (
                <button key={c.at} className="flex w-full items-baseline gap-3 rounded-[8px] px-2 py-2 text-left hover:bg-hover" onClick={() => changeRole(c)}>
                  <span className="tabular w-7 shrink-0 text-right text-faint">{c.at + 1}</span>
                  <span className={c.role === role ? "font-bold text-danger" : "font-medium text-muted"}>{speakerName(c.role)}</span>
                  {preview || c.role !== role
                    ? <span className="min-w-0 break-words">{lines[c.at].text}</span>
                    : <span className="flex grow items-center gap-3 text-muted">{t("你")}<span className="h-2 w-1/3 rounded-full bg-press" /></span>}
                </button>
              ))}
            </div>
            <footer className="flex items-center gap-4 px-5 py-4">
              <span className="grow text-[12px] text-muted">{valid ? t("轮到你时点录音，直接接话。每句单独保存。") : t("双方都需要至少一句台词。")}</span>
              <Button primary disabled={!valid} onClick={() => advance(0)}>{t("开始")} <ChevronRight size={14} /></Button>
            </footer>
          </>
        ) : (
          <div className="overflow-y-auto px-5 pb-5">
            <div className="tint h-1 overflow-hidden rounded-full"><div className="h-full bg-fg transition-[width]" style={{ width: ((cursor + 1) / cues.length) * 100 + "%" }} /></div>
            {cue ? (
              <div className="my-5 space-y-3" aria-live="polite">
                {mine && previous && <p className="text-muted">{speakerName(previous.role)} · {lines[previous.at].text}</p>}
                <p className={mine ? "font-medium text-danger" : "font-medium text-muted"}>{speakerName(cue.role)} · {mine ? t("你") : t("对方")}</p>
                <div className="min-h-14 text-[19px] leading-relaxed break-words">
                  {mine && !revealed && !id ? <Button onClick={() => setRevealed(true)}>{t("看台词")}</Button> : lines[cue.at].text}
                </div>
                {rec && <div className="flex items-center gap-3 text-danger">
                  {rec.phase === "starting" ? t("正在打开麦克风…") : rec.phase === "saving" ? t("正在整理录音…") : <>
                    <Mic size={16} />{t("轮到你了")}
                    <meter min="0" max="1" value={rec.levels.at(-1) ?? 0} />
                    <span className="tabular">{rec.secs.toFixed(1)} s</span>
                  </>}
                </div>}
              </div>
            ) : <h3 className="py-8 text-center text-lg font-semibold">{t("对练完成")}</h3>}
            {job === "compare" && <p className="mb-3 text-muted">{t("原句")} → {t("我的")}</p>}
            {error && <p role="alert" className="mb-3 break-words text-danger">{error}</p>}
            <div className="flex flex-wrap items-center justify-end gap-2">
              {job ? (
                <>
                  <Button onClick={stop} disabled={rec?.phase === "saving"}><Square size={12} />{job === "record" ? t("取消") : t("停下")}</Button>
                  {rec?.phase === "speaking" && <Button primary onClick={() => void app().finishTake()}>{t("留下这遍")}</Button>}
                </>
              ) : (
                <>
                  <IconButton className="mr-auto" title={t("重选角色")} onClick={() => { setCursor(null); setTakes(new Map()); setError(""); }}><RotateCcw /></IconButton>
                  {!cue ? (
                    <Button primary onClick={() => advance(0, true)}><Play size={14} />{t("回放整段对话")}</Button>
                  ) : !mine ? (
                    <Button primary onClick={() => advance(cursor)}><Play size={14} />{t("再听对方")}</Button>
                  ) : (
                    <>
                      {previous && !id && <Button onClick={() => void perform("partner", (signal) => partner(signal, previous.at))}>{t("再听对方")}</Button>}
                      <Button primary={!id} onClick={() => record(cue.at)}><Mic size={14} />{id ? t("再录这句") : t("录一遍")}</Button>
                      {id && <>
                        <Button onClick={() => void perform("mine", (signal) => playClip(signal, id, "mine"))}>{t("我的")}</Button>
                        <Button onClick={() => void perform("compare", (signal) => playClip(signal, id, "compare"))}>{t("对比")}</Button>
                        <Button primary onClick={() => advance(cursor + 1)}>{cursor + 1 === cues.length ? t("完成") : t("下一句")}<ChevronRight size={14} /></Button>
                      </>}
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
