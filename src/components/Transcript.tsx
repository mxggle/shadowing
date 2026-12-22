import { Play } from "lucide-react";
import { Fragment, memo, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { Sentence, Suggestion } from "../lib/api";
import { explainKey, type Explain } from "../explainSlice";
import { sentenceFor } from "../lib/book";
import { hideModeOf, textShown } from "../lib/hide";
import { t } from "../lib/i18n";
import { sectionIndexOf, sectionsOf } from "../lib/sections";
import { sentenceIndexAt, speakerCount, speakerName, startsTurn } from "../lib/sentences";
import { partAt } from "../lib/readings";
import { sentenceOf, takeCounts } from "../lib/takes";
import { formatTime } from "../lib/time";
import { useApp } from "../store";
import { ExplainNote } from "./Explain";
import { ProofreadBar, SuggestionNote } from "./Proofread";
import { DrillBar } from "./Drill";
import { FlowLine } from "./guide/Flow";
import { LiveReadingBar, ReadingButton, ReadingProblem } from "./Reading";
import { ReadingBar } from "./ReadingResult";
import { RecorderCard } from "./Recorder";
import { ListMenu } from "./ListMenu";
import { ReplaceBar } from "./ReplaceBar";
import { SentenceEditor } from "./SentenceEditor";
import { SectionHeading, SectionMenu } from "./Sections";
import { HiddenLine, HideTextButton } from "./HideText";
import { hasRuby, SaidText, SentenceText, UnsureCount, useAnnotation } from "./SentenceText";
import { SentenceActions } from "./SentenceActions";
import { SummaryView } from "./Summary";
import { TakePeek } from "./TakePeek";
import { TranslationButton, TranslationLine } from "./Translation";

/**
 * The script: one row per sentence. A click on its text plays it, and on the one
 * playing loops it (dragging still selects); the time on the left turns into a
 * play button, and the actions on the right (SentenceActions) explain, loop, record
 * and, under 「…」, correct, merge, split and keep it in 句子本. A track with more than one
 * section (对话段落) gets a heading above each; any sentence can start a new one.
 */
export function SentenceList() {
  // 总结 takes the list's place while it's open (from ⋯); reading aloud or a drill brings the list back.
  const summary = useApp((s) => s.summaryOpen && !s.live && !s.drill);
  return summary ? <SummaryView /> : <Sentences />;
}

function Sentences() {
  const sentences = useApp((s) => s.transcript?.sentences ?? []);
  const active = useApp((s) => {
    if (!s.transcript) return -1;
    // Reading on your own: the sentence you're on; playing a reading or a take back: the one playing.
    if (s.live?.mode === "read" && s.live.phase === "reading") return s.live.current;
    // Listening through your takes: the sentence of the one playing.
    const take = s.playingTake && s.takes.find((t) => t.id === s.playingTake!.id);
    const of = take ? sentenceOf(take, s.transcript.sentences) : -1;
    if (of >= 0) return of;
    const p = s.playingReading;
    const at = p ? partAt(p, p.secs) : null;
    const part = p && at !== null ? s.readings.find((r) => r.id === p.id)?.parts[at] : undefined;
    if (part) return sentenceIndexAt(s.transcript.sentences, part.start + 0.01);
    return sentenceIndexAt(s.transcript.sentences, s.time);
  });
  // The paragraph being read, as plain numbers: the live reading changes with every level (30 a second).
  const readFirst = useApp((s) => (s.live?.phase === "reading" ? s.live.first : -1));
  const readEnd = useApp((s) => (s.live?.phase === "reading" ? s.live.end : -1));
  const reading = readFirst >= 0;
  const shown = useApp((s) => s.readings.find((r) => r.id === s.shownReading) ?? null);
  const shownAt = useMemo(() => (shown ? sentenceIndexAt(sentences, shown.start + 0.01) : -1), [shown, sentences]);
  const loopSentence = useApp((s) => s.loopSentence);
  const editing = useApp((s) => s.editing?.index ?? null);
  const find = useApp((s) => s.replace?.find ?? "");
  const proofread = useApp((s) => s.proofread);
  const suggestions = useMemo(() => {
    const byRow = new Map<number, Suggestion[]>();
    if (proofread?.state === "done") for (const s of proofread.suggestions) byRow.set(s.index, [...(byRow.get(s.index) ?? []), s]);
    return byRow;
  }, [proofread]);
  const path = useApp((s) => s.current?.path);
  const explain = useApp((s) => s.explain);
  const takes = useApp((s) => s.takes);
  const counts = useMemo(() => takeCounts(takes, sentences), [takes, sentences]);
  const recordAt = useApp((s) => s.recordAt);
  // Like lyrics: the sentence playing (or paused on) opens to show your take, if you've recorded it.
  const recording = useApp((s) => !!s.live || !!s.rec);
  const peekAt = !recording && active >= 0 && (counts[active] ?? 0) > 0 ? active : -1;
  const sections = useApp((s) => sectionsOf(s.transcript));
  const headed = sections.length > 1;
  const starts = useMemo(() => new Map(sections.map((x, k) => [x.start, k])), [sections]);
  const activeSection = active < 0 ? -1 : sectionIndexOf(sections, active);
  const voices = speakerCount(sentences) > 1;
  const list = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  // Hold the list still while a sentence is corrected, matches are looked through, or you're recording
  // (going through a paragraph, it follows you).
  const drilling = useApp((s) => !!s.drill);
  useFollow(list, active, !reading && !drilling && (editing !== null || !!find || recordAt !== null));
  // A character at a time while the track itself plays there: not a take or a reading played back, nor reading on your own.
  const lightUp = useApp(
    (s) => s.settings.wordHighlight && !s.playingTake && !s.playingReading && !(s.live?.mode === "read" && s.live.phase === "reading"),
  );
  // 藏字幕: everything shows while looking something up or reading a paragraph out (you read it then).
  const hideMode = useApp((s) => (s.live || find ? "show" : hideModeOf(s.settings.hideText)));
  const revealed = useApp((s) => s.revealed);
  const peeking = useApp((s) => s.peek);
  const heard = useApp((s) => s.heard);
  // 句子本: which of these sentences are in it.
  const book = useApp((s) => s.book);
  const inBook = useMemo(() => new Set(book.filter((e) => e.audio === path).map((e) => sentenceFor(sentences, e))), [book, path, sentences]);

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <Header scrolled={scrolled} />
      <div
        ref={list}
        onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 4)}
        className="scrollbar-none min-h-0 flex-1 overflow-y-auto overscroll-contain [mask-image:linear-gradient(to_bottom,black_calc(100%-32px),transparent)]"
      >
        <div className="mx-auto w-full max-w-[760px] px-8 pt-2 pb-12">
          {sentences.map((sentence, i) => {
            const k = starts.get(i);
            return (
              <Fragment key={i}>
                {headed && k !== undefined && <SectionHeading k={k} active={k === activeSection} />}
                {i === shownAt && shown && <ReadingBar reading={shown} />}
                <Row
                  index={i}
                  sentence={sentence}
                  active={i === active}
                  said={lightUp && i === active}
                  looping={i === loopSentence}
                  editing={i === editing}
                  find={find}
                  suggestions={suggestions.get(i)}
                  explain={path ? explain[explainKey(path, i, sentence.text)] : undefined}
                  takes={counts[i] ?? 0}
                  reading={reading && i === active && i >= readFirst && i < readEnd}
                  recorder={recordAt === i}
                  peek={i === peekAt}
                  voices={voices}
                  turn={voices && startsTurn(sentences, i)}
                  opensSection={headed && k !== undefined}
                  canSplit={i > 0 && k === undefined}
                  last={i === sentences.length - 1}
                  hidden={!textShown(hideMode, i, { active, revealed, peek: peeking, heard })}
                  inBook={inBook.has(i)}
                />
              </Fragment>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** Count, voices and where the text came from; a hairline appears once the list scrolls under it. */
function Header({ scrolled }: { scrolled: boolean }) {
  const transcript = useApp((s) => s.transcript);
  const headed = useApp((s) => sectionsOf(s.transcript).length > 1);
  const live = useApp((s) => !!s.live);
  const drilling = useApp((s) => !!s.drill);
  if (!transcript) return null;
  if (live || drilling) {
    return <div className="relative z-10 shrink-0 border-b border-line">{live ? <LiveReadingBar /> : <DrillBar />}</div>;
  }
  const voices = speakerCount(transcript.sentences);
  // relative z-10: its menus (译文, 整段录音…) must paint over the list. Older WebKit (macOS 13) makes the
  // @container row a stacking context, so the masked list below covered them and took their clicks (feedback #11).
  return (
    <div className={`relative z-10 shrink-0 border-b transition-colors duration-200 ${scrolled ? "border-line" : "border-transparent"}`}>
      <div className="@container mx-auto flex h-10 w-full max-w-[760px] items-center gap-2 pr-8 pl-10">
        {/* Left: where you are. What the subtitles are (count, origin) is at the top of ⋯. */}
        <p className="flex min-w-0 items-center gap-1.5 text-[12px] text-faint" title={t("[ ] 换句，S 循环本句 · {origin}", { origin: transcript.origin })}>
          {headed ? (
            <SectionMenu />
          ) : (
            <span className="shrink-0">
              <span className="tabular font-mono text-muted">{transcript.sentences.length}</span> {t("句", { n: transcript.sentences.length })}
              {voices > 1 && (
                <>
                  {" "}
                  · <span className="tabular font-mono text-muted">{voices}</span> {t("人", { n: voices })}
                </>
              )}
            </span>
          )}
          <UnsureCount />
        </p>
        {/* Right: how the list looks (H, T) | the one practice action | everything else. */}
        <span className="ml-auto flex shrink-0 items-center gap-0.5">
          <HideTextButton />
          <TranslationButton />
          <span aria-hidden className="mx-1.5 h-4 w-px bg-line-strong" />
          <ReadingButton />
          <ListMenu />
        </span>
      </div>
      <FlowLine />
      <ReplaceBar />
      <ProofreadBar />
      <ReadingProblem />
    </div>
  );
}

/**
 * One sentence. With more than one voice (`voices`), a column names the
 * speaker where their turn starts (`turn`), like a script, and turns get a little air between them.
 */
const Row = memo(function Row({ index, sentence, active, said, looping, editing, find, suggestions, explain, takes, recorder, peek, reading, voices, turn, opensSection, canSplit, last, hidden, inBook }: {
  index: number;
  sentence: Sentence;
  active: boolean;
  /** Light it up as it's said, where its characters are timed. */
  said: boolean;
  looping: boolean;
  editing: boolean;
  /** Text to mark in the sentence (from the replace bar). */
  find: string;
  /** What the AI proofreading would change in this sentence. */
  suggestions?: Suggestion[];
  /** The note asking the model to explain this sentence, once asked. */
  explain?: Explain;
  /** Recordings of you saying it, and whether its recorder card is open. */
  takes: number;
  recorder: boolean;
  /** Open its latest take under it: the sentence playing, when you've recorded it. */
  peek: boolean;
  /** The sentence being read now, in a paragraph recording. */
  reading: boolean;
  voices: boolean;
  turn: boolean;
  /** First sentence under a section heading (the heading already gives it air). */
  opensSection: boolean;
  /** A new section may start here: not the first sentence, nor one that starts a section already. */
  canSplit: boolean;
  /** The last sentence: nothing after it to join. */
  last: boolean;
  /** 藏字幕: a bar instead of the text (and no notes that give it away). */
  hidden: boolean;
  /** In 句子本 (its star shows). */
  inBook: boolean;
}) {
  const { playSentence, clickSentence } = useApp.getState();
  const [menu, setMenu] = useState(false);
  const annotation = useAnnotation(sentence.text);
  const ruby = hasRuby(annotation);
  const explaining = !!explain?.open;
  // Readings push the text down in its line: the time, the speaker and the actions go down with it.
  const drop = ruby && !editing && !hidden ? "mt-1.5" : "";
  const tone = reading ? "bg-danger-soft" : looping ? "bg-loop-soft" : active ? "bg-hover" : "hover:bg-hover/60";
  const lit = active || looping || recorder;
  const columns = voices ? "grid-cols-[3.25rem_1.75rem_1fr_auto]" : "grid-cols-[3.25rem_1fr_auto]";
  // Content-visibility clips what sticks out of the row: not while its menu is open. And not while it is
  // being edited: a skipped row reports a height of 0, so the field would be sized to a thin bar.
  const contain = menu || editing ? "relative z-10 [content-visibility:visible]" : "[content-visibility:auto]";
  return (
    <div
      data-index={index}
      className={`group grid ${columns} items-start gap-x-2 rounded-[12px] py-2 pr-1.5 pl-2 transition-colors duration-200 [contain-intrinsic-size:auto_48px] ${tone} ${contain} ${turn && index > 0 && !opensSection ? "mt-3" : "mt-0.5"}`}
    >
      <div className={`flex flex-col items-start ${drop}`}>
        <button
          title={t("从这一句播放")}
          onClick={() => playSentence(index)}
          className="relative flex h-[30px] w-full items-center rounded-[6px] text-left"
        >
          <span
            className={`tabular font-mono text-[11px] transition-opacity duration-150 group-hover:opacity-0 ${
              looping ? "text-loop-text" : active ? "text-fg" : "text-faint"
            }`}
          >
            {formatTime(sentence.start)}
          </span>
          <span className="absolute inset-y-0 left-0 grid place-items-center opacity-0 transition-opacity duration-150 group-hover:opacity-100">
            <span className="grid size-[22px] place-items-center rounded-full bg-ink text-on-ink">
              <Play size={10} fill="currentColor" strokeWidth={0} className="ml-px" />
            </span>
          </span>
        </button>
        {lit && <Meter sentence={sentence} looping={looping} />}
      </div>
      {voices && (
        <span className={`flex h-[30px] items-center ${drop}`}>
          {turn && sentence.speaker !== undefined && (
            <span
              title={t("说话人 {name}", { name: speakerName(sentence.speaker) })}
              className={`tint grid size-5 place-items-center rounded-[5px] font-mono text-[11px] font-medium ${lit ? "text-fg" : "text-muted"}`}
            >
              {speakerName(sentence.speaker)}
            </span>
          )}
        </span>
      )}
      <div className="min-w-0">
        {editing ? (
          <SentenceEditor />
        ) : hidden ? (
          <HiddenLine index={index} text={sentence.text} start={sentence.start} end={sentence.end} active={active} />
        ) : (
          <p
            onClick={() => {
              // Dragging over the text (or double-clicking a word) selects it instead.
              if (window.getSelection()?.isCollapsed === false) return;
              clickSentence(index);
            }}
            className={`cursor-pointer font-script text-[18px] ${ruby ? "leading-[40px]" : "leading-[30px]"} break-words select-text transition-colors duration-200 ${
              lit ? "text-fg" : "text-muted"
            }`}
          >
            {said ? (
              <SaidText sentence={sentence} find={find} fixes={suggestions?.map((s) => s.from)} />
            ) : (
              <SentenceText text={sentence.text} find={find} unsure={sentence.unsure} fixes={suggestions?.map((s) => s.from)} />
            )}
          </p>
        )}
        {/* Under a hidden sentence too: knowing what it means while saying it by ear. */}
        {!editing && <TranslationLine text={sentence.text} />}
        {!editing &&
          !hidden &&
          annotation?.below?.map((line, i) => (
            <p key={i} className="mt-0.5 mb-1 text-[13px] leading-relaxed break-words text-faint select-text">
              {line}
            </p>
          ))}
        {!hidden && suggestions?.map((s) => <SuggestionNote key={`${s.from}→${s.to}`} suggestion={s} />)}
        {takes > 0 && !recorder && !editing && <TakePeek sentence={sentence} open={peek} />}
      </div>
      <SentenceActions
        index={index}
        looping={looping}
        explaining={explaining}
        editing={editing}
        canSplit={canSplit}
        last={last}
        inBook={inBook}
        takes={takes}
        menu={menu}
        setMenu={setMenu}
        className={drop}
      />
      {/* Under the row's actions too: in a narrow column (the picture beside it) they still have room. */}
      {((explain?.open && !hidden) || recorder) && (
        <div className={`min-w-0 ${voices ? "col-[3/-1]" : "col-[2/-1]"}`}>
          {explain?.open && !hidden && <ExplainNote index={index} entry={explain} />}
          {recorder && <RecorderCard at={index} />}
        </div>
      )}
    </div>
  );
});

/** How far through the sentence playback is: a short line under its time. */
function Meter({ sentence, looping }: { sentence: Sentence; looping: boolean }) {
  const ratio = useApp((s) => {
    const span = sentence.end - sentence.start;
    return span > 0 ? Math.round(Math.min(1, Math.max(0, (s.time - sentence.start) / span)) * 60) / 60 : 0;
  });
  return (
    <span className="mt-0.5 h-[2px] w-7 animate-fade overflow-hidden rounded-full bg-track">
      <span
        className={`block h-full origin-left rounded-full transition-[scale] duration-100 ease-linear ${looping ? "bg-loop" : "bg-fg/70"}`}
        style={{ scale: `${ratio} 1` }}
      />
    </span>
  );
}

const PAUSE_AFTER_USER_SCROLL_MS = 3000;

/**
 * Keeps the playing sentence in view, but leaves the list alone while you
 * browse it, or while `paused` (following picks up at the next sentence).
 */
function useFollow(list: RefObject<HTMLDivElement | null>, active: number, paused: boolean) {
  const userScrolledAt = useRef(0);
  const first = useRef(true);
  const hold = useRef(paused);

  useEffect(() => {
    hold.current = paused;
  }, [paused]);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const mark = () => (userScrolledAt.current = Date.now());
    el.addEventListener("wheel", mark, { passive: true });
    el.addEventListener("touchmove", mark, { passive: true });
    return () => {
      el.removeEventListener("wheel", mark);
      el.removeEventListener("touchmove", mark);
    };
  }, [list]);

  useEffect(() => {
    const el = list.current;
    if (!el || active < 0 || hold.current) return;
    if (Date.now() - userScrolledAt.current < PAUSE_AFTER_USER_SCROLL_MS) return;
    const instant = first.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    first.current = false;
    /**
     * Scrolls the row into the comfortable band: "none" when it's already there, "jump"
     * when it went there at once, "glide" when it scrolls there smoothly. Far away (a
     * seek on the progress bar, a click in the loop panel) it jumps: gliding past rows
     * that haven't been laid out yet ends somewhere else once they take their real height.
     */
    const place = (smooth: boolean): "none" | "jump" | "glide" => {
      const row = el.querySelector<HTMLElement>(`[data-index="${active}"]`);
      if (!row) return "none";
      const box = el.getBoundingClientRect();
      const r = row.getBoundingClientRect();
      // Upper part of the list, with room to see what's coming.
      if (r.top >= box.top + box.height * 0.1 && r.bottom <= box.bottom - box.height * 0.4) return "none";
      const by = r.top - box.top - box.height * 0.3;
      const glide = smooth && Math.abs(by) < box.height;
      el.scrollTo({ top: el.scrollTop + by, behavior: glide ? "smooth" : "auto" });
      return glide ? "glide" : "jump";
    };
    if (place(!instant) !== "jump") return;
    // Rows off screen are laid out at an estimated height (content-visibility)
    // and the layout may still be settling: hold the row in place while
    // sizes change, until the learner scrolls or it's had a moment to settle.
    const settle = new ResizeObserver(() => {
      if (Date.now() - userScrolledAt.current > PAUSE_AFTER_USER_SCROLL_MS) place(false);
    });
    settle.observe(el);
    if (el.firstElementChild) settle.observe(el.firstElementChild);
    const stop = window.setTimeout(() => settle.disconnect(), 1500);
    return () => {
      settle.disconnect();
      window.clearTimeout(stop);
    };
  }, [list, active]);
}
