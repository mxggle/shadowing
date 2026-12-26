import { LoaderCircle } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { api, type Sentence, type Take } from "../lib/api";
import { t, tk } from "../lib/i18n";
import { differences, differenceTitle, heard, level, pieces, stretchOf, type Piece, type TakePitch as Pitch } from "../lib/pitch";
import { sentenceOf } from "../lib/takes";
import { useApp } from "../store";

/** Semitones above or below each voice's median that fit in the band; further is drawn at its edge. */
const SPAN = 8;
/** Height (px) of the band over each line of text that the levels are drawn in. */
const BAND = 22;

/** Each take's pitch, worked out once (a take never changes). */
const loaded = new Map<string, Promise<Pitch>>();

function load(path: string, id: string): Promise<Pitch> {
  const key = `${path}\n${id}`;
  let p = loaded.get(key);
  if (!p) {
    p = api.record.pitch(path, id);
    if (loaded.size >= 24) loaded.delete(loaded.keys().next().value!);
    loaded.set(key, p);
    p.catch(() => {
      if (loaded.get(key) === p) loaded.delete(key);
    });
  }
  return p;
}

/**
 * 音高对照: the take's sentence with each character's pitch over it, the
 * original's (thick, faint) and yours (thin), each around its own voice's
 * middle. Characters where yours rises or falls differently are underlined;
 * a click plays that bit of the original and then yours. `note`: the card's
 * line about pace or lag, kept with this one.
 */
export function TakePitch({ plan, take, note }: { plan: import("../lib/exercises").Plan<"pitch">; take: Take; note: string }) {
  const path = useApp((s) => s.current?.path);
  const sentence = useApp((s) => {
    const list = s.transcript?.sentences ?? [];
    return list[sentenceOf(take, list)];
  });
  const [pitch, setPitch] = useState<Pitch | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return;
    let live = true;
    setPitch(null);
    setError(null);
    load(path, take.id).then(
      (p) => live && setPitch(p),
      (e) => live && setError(String(e)),
    );
    return () => {
      live = false;
    };
  }, [path, take.id]);

  if (error) return <p className="py-2 text-[12px] text-danger">{t("音高没算出来：{error}", { error })}</p>;
  if (!pitch) {
    return (
      <p className="flex h-14 items-center gap-2 text-[12px] text-faint">
        <LoaderCircle size={13} className="shrink-0 animate-spin" />
        {t("正在找音高…")}
      </p>
    );
  }
  return <Drawn plan={plan} take={take} pitch={pitch} sentence={sentence} note={note} />;
}

interface Box {
  left: number;
  top: number;
  width: number;
}

function Drawn({ plan, take, pitch, sentence, note }: { plan: import("../lib/exercises").Plan<"pitch">; take: Take; pitch: Pitch; sentence: Sentence | undefined; note: string }) {
  const { pieces: list, guessed } = useMemo(() => pieces(take, sentence, pitch), [take, sentence, pitch]);
  const levels = useMemo(
    () => ({ original: list.map((p) => level(pitch.original, pitch.hop, p)), mine: list.map((p) => level(pitch.mine, pitch.hop, p)) }),
    [list, pitch],
  );
  const enough = heard(pitch) >= plan.minCoverage;
  const marks = useMemo(() => new Map(enough ? differences(plan.rules, list, levels.original, levels.mine).map((d) => [d.index, d]) : []), [enough, list, levels, plan]);
  const text = useRef<HTMLDivElement>(null);
  const boxes = useBoxes(text, list);
  const [asked, setAsked] = useState<number | null>(null);
  const playing = useApp((s) => (s.playingTake?.id === take.id && !s.playingTake.chain ? s.playingTake : null));
  const hearing = playing ? asked : null;

  const hear = (i: number) => {
    const within = stretchOf(take, pitch, list, i);
    if (!within) return;
    setAsked(i);
    void useApp.getState().playTake(take.id, "compare", false, within);
  };

  return (
    <div>
      <div ref={text} className="relative pt-2 font-script text-[17px] leading-[56px] text-fg">
        {list.map((p, i) => {
          const d = marks.get(i);
          return (
            <Fragment key={i}>
              {p.text && (
                <button
                  type="button"
                  data-piece={i}
                  title={d ? `${differenceTitle(d)}${t("（点一下听这一小段）")}` : t("听这一小段")}
                  onClick={() => hear(i)}
                  className={`cursor-pointer rounded-[3px] leading-[21px] transition-colors hover:bg-hover ${hearing === i ? "bg-press" : ""} ${
                    d ? "underline decoration-danger decoration-2 underline-offset-[5px]" : ""
                  }`}
                >
                  {p.text}
                </button>
              )}
              {p.rest}
            </Fragment>
          );
        })}
        {boxes && <Levels list={list} levels={levels} boxes={boxes} />}
      </div>
      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-faint">
        <Key className="h-[3px] bg-fg/35" label={t("原句")} />
        <Key className="h-[1.5px] bg-fg/80" label={t("我的")} />
        <span>
          {!enough ? t(MISSED) : marks.size ? t("{n} 处升降和原句不一样，点字听这一小段", { n: marks.size }) : t("升降和原句没有明显不一样，点字听这一小段")}
          {guessed && t("（这句没有逐字时间，字的位置是估计的）")}
        </span>
        {note && <span>{note}</span>}
      </p>
    </div>
  );
}

const MISSED = tk("你的声音只录到了一部分，没有逐字比较");

function Key({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <i className={`inline-block w-4 rounded-full ${className}`} />
      {label}
    </span>
  );
}

/** Where each said piece is in the text (relative to it), measured again as the card's width changes. */
function useBoxes(text: React.RefObject<HTMLDivElement | null>, list: Piece[]): Map<number, Box> | null {
  const [boxes, setBoxes] = useState<Map<number, Box> | null>(null);
  useLayoutEffect(() => {
    const el = text.current;
    if (!el) return;
    const measure = () => {
      const at = el.getBoundingClientRect();
      const found = new Map<number, Box>();
      el.querySelectorAll<HTMLElement>("[data-piece]").forEach((s) => {
        const r = s.getBoundingClientRect();
        found.set(Number(s.dataset.piece), { left: r.left - at.left, top: r.top - at.top, width: r.width });
      });
      setBoxes(found);
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    void document.fonts?.ready.then(measure);
    return () => watch.disconnect();
  }, [text, list]);
  return boxes;
}

/** Each voice's level over each piece, joined to the next piece on the same line within a phrase. */
function Levels({ list, levels, boxes }: { list: Piece[]; levels: { original: (number | null)[]; mine: (number | null)[] }; boxes: Map<number, Box> }) {
  const y = (b: Box, v: number) => b.top - 3 - BAND / 2 - (Math.max(-SPAN, Math.min(SPAN, v)) / SPAN) * (BAND / 2);
  const path = (values: (number | null)[]) => {
    let d = "";
    let last: { i: number; top: number } | null = null;
    values.forEach((v, i) => {
      const b = boxes.get(i);
      if (v === null || !b) return;
      const joined = last && last.i === i - 1 && Math.abs(last.top - b.top) < 1 && !list[i - 1].rest.trim();
      const [x1, x2] = [b.left + b.width * 0.15, b.left + b.width * 0.85];
      d += `${joined ? "L" : "M"}${x1.toFixed(1)},${y(b, v).toFixed(1)}L${x2.toFixed(1)},${y(b, v).toFixed(1)}`;
      last = { i, top: b.top };
    });
    return d;
  };
  // A faint middle line under each line's pieces.
  const lines = new Map<number, [number, number]>();
  for (const b of boxes.values()) {
    const key = Math.round(b.top);
    const [l, r] = lines.get(key) ?? [b.left, b.left + b.width];
    lines.set(key, [Math.min(l, b.left), Math.max(r, b.left + b.width)]);
  }
  return (
    <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden>
      {[...lines].map(([top, [l, r]]) => (
        <line key={top} x1={l} x2={r} y1={top - 3 - BAND / 2} y2={top - 3 - BAND / 2} className="stroke-line" strokeWidth={1} />
      ))}
      <path d={path(levels.original)} fill="none" className="stroke-fg/35" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <path d={path(levels.mine)} fill="none" className="stroke-fg/80" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 波形 / 音高: what the card compares the two voices by. */
export function ViewSwitch() {
  const on = useApp((s) => s.settings.takePitch);
  const { setTakePitch } = useApp.getState();
  const views = [
    { pitch: false, label: t("波形"), title: t("两段声音的波形：哪里说了、说了多长") },
    { pitch: true, label: t("音高"), title: t("每个字上两段声音的高低：哪里升降和原句不一样") },
  ];
  return (
    <div className="tint flex h-7 rounded-[8px] p-0.5" role="radiogroup" aria-label={t("对照方式")}>
      {views.map((v) => (
        <button
          key={v.label}
          role="radio"
          aria-checked={on === v.pitch}
          title={v.title}
          onClick={() => setTakePitch(v.pitch)}
          className={`rounded-[6px] px-2.5 text-[12px] font-medium whitespace-nowrap transition-[background-color,color] duration-150 ${
            on === v.pitch ? "bg-raised text-fg shadow-[inset_0_0_0_1px_var(--line)]" : "text-muted hover:text-fg"
          }`}
        >
          {v.label}
        </button>
      ))}
    </div>
  );
}
