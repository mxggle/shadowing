// Rules for 音高对照, kept pure for tests: which piece of a take's sentence
// each stretch of the original is, each piece's pitch in both voices, and the
// pieces where yours rises or falls differently from the original's. The
// curves come from src-tauri/src/record/pitch (semitones around each voice's
// median, yours lined up with the original's moments). No score: a piece is
// only marked, with what each voice did there.
import type { Sentence, Take } from "./api";
import { t, tk } from "./i18n";

/** A take's pitch (record_pitch). */
export interface TakePitch {
  /** Seconds between values. */
  hop: number;
  /** The original from its first sound: semitones around its median, null where unvoiced. */
  original: (number | null)[];
  /** Yours at each of those moments. */
  mine: (number | null)[];
  /** Where those moments are in your voice (seconds from `take.mine[0]`). */
  at: number[];
  /** Each voice's median pitch (Hz). */
  hz: [number, number];
}

/** A character of the sentence (a word, in languages written with spaces) and what follows it unsaid. */
export interface Piece {
  text: string;
  /** Punctuation and spaces after it. */
  rest: string;
  /** When the original says it: seconds from its first sound (null: not known). */
  from: number | null;
  to: number | null;
}

/** Written without spaces: each character is a piece of its own. */
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}ー々〆]/u; // i18n: keep (characters matched, not shown)
/** A word where words are spaced: letters, digits, marks, and what joins one ("don't", "co-op"). */
const WORD = /^(?:(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}ー々〆])[\p{L}\p{N}\p{M}'’-])+/u; // i18n: keep (characters matched, not shown)

/** What's said at the start of `s`: one character written without spaces, or a word. */
function saidAt(s: string): string {
  if (!s) return "";
  const first = String.fromCodePoint(s.codePointAt(0)!);
  return UNSPACED.test(first) ? first : (WORD.exec(s)?.[0] ?? "");
}
/** Where a phrase ends: a voice may pause here, and rises and falls start over. */
const PAUSE = /[、。，,．.!?！？；;：:…]/; // i18n: keep (characters matched, not shown)
const SMALL_KANA = /[ゃゅょぁぃぅぇぉっャュョァィゥェォッ]/;
/** A pause in the original long enough to be between phrases (seconds). */
const PHRASE_GAP = 0.25;
/** Seconds to the millisecond. */
const ms = (x: number) => Math.round(x * 1000) / 1000;

/**
 * The take's sentence in pieces, each with when the original says it: from the
 * transcript's times when the sentence still reads as it did (`guessed` false),
 * else spread over the original's voiced stretches by rough length.
 */
export function pieces(take: Take, sentence: Sentence | undefined, pitch: TakePitch): { pieces: Piece[]; guessed: boolean } {
  const length = pitch.original.length * pitch.hop;
  const times = sentence?.text === take.text ? (sentence.times ?? []) : [];
  if (times.length) return { pieces: timed(take, times, length), guessed: false };
  return { pieces: spread(split(take.text), pitch), guessed: true };
}

function timed(take: Take, times: [number, number][], length: number): Piece[] {
  const text = take.text;
  const at = take.originalAt ?? take.start;
  const secs = (s: number) => ms(Math.min(length, Math.max(0, (s - at) / take.rate)));
  const out: Piece[] = [];
  if (times[0][0] > 0) out.push({ text: "", rest: text.slice(0, times[0][0]), from: null, to: null });
  times.forEach(([offset, s], k) => {
    const piece = text.slice(offset, times[k + 1]?.[0] ?? text.length);
    const said = saidAt(piece);
    out.push({ text: said, rest: piece.slice(said.length), from: secs(s), to: k + 1 < times.length ? secs(times[k + 1][1]) : ms(length) });
  });
  return out;
}

/** Pieces without times yet: a character each, or a word each where words are spaced. */
export function split(text: string): Piece[] {
  const out: Piece[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    const said = saidAt(text.slice(i));
    if (!said) {
      if (out.length) out[out.length - 1].rest += ch;
      else out.push({ text: "", rest: ch, from: null, to: null });
      i++;
      continue;
    }
    out.push({ text: said, rest: "", from: null, to: null });
    i += said.length;
  }
  return out;
}

/** Roughly how long a piece takes to say (in morae, or syllables). */
function weight(text: string): number {
  if (!text) return 0;
  if (SMALL_KANA.test(text) && text.length === 1) return text === "っ" || text === "ッ" ? 1 : 0.15;
  if (/[\p{Script=Hiragana}\p{Script=Katakana}ー]/u.test(text)) return 1;
  if (UNSPACED.test(text)) return 1.7;
  return Math.max(1, text.match(/[aeiouyàáâäèéêëìíîïòóôöùúûü]+/giu)?.length ?? Math.ceil(text.length / 3));
}

/** The original's voiced stretches, joined across gaps shorter than `PHRASE_GAP` (seconds). */
export function voicedStretches(pitch: TakePitch): [number, number][] {
  const out: [number, number][] = [];
  const gap = Math.round(PHRASE_GAP / pitch.hop);
  let last = -Infinity;
  pitch.original.forEach((v, f) => {
    if (v === null) return;
    if (f - last > gap || !out.length) out.push([f, f + 1]);
    else out[out.length - 1][1] = f + 1;
    last = f;
  });
  return out.map(([a, b]) => [ms(a * pitch.hop), ms(b * pitch.hop)]);
}

/** Untimed pieces over the original: phrase by phrase onto its stretches when they match in number, else over all of it. */
function spread(list: Piece[], pitch: TakePitch): Piece[] {
  const phrases: number[][] = [[]];
  list.forEach((p, i) => {
    if (p.text) phrases[phrases.length - 1].push(i);
    if (PAUSE.test(p.rest) && phrases[phrases.length - 1].length) phrases.push([]);
  });
  if (!phrases[phrases.length - 1].length) phrases.pop();
  const voiced = voicedStretches(pitch);
  const whole: [number, number] = voiced.length ? [voiced[0][0], voiced[voiced.length - 1][1]] : [0, pitch.original.length * pitch.hop];
  const groups = voiced.length === phrases.length ? phrases.map((p, k) => [p, voiced[k]] as const) : [[phrases.flat(), whole] as const];
  const out = list.map((p) => ({ ...p }));
  for (const [idx, [a, b]] of groups) {
    const w = idx.map((i) => weight(out[i].text));
    const total = w.reduce((s, x) => s + x, 0) || 1;
    let acc = 0;
    idx.forEach((i, k) => {
      out[i].from = ms(a + ((b - a) * acc) / total);
      acc += w[k];
      out[i].to = ms(a + ((b - a) * acc) / total);
    });
  }
  return out;
}

/** A piece's pitch in one voice: the mean over the middle half of its time, if it's mostly voiced there. */
export function level(curve: (number | null)[], hop: number, piece: Piece): number | null {
  if (!piece.text || piece.from === null || piece.to === null) return null;
  const a = Math.round(piece.from / hop);
  const b = Math.round(piece.to / hop);
  const quarter = Math.floor((b - a) / 4);
  const middle = curve.slice(a + quarter, Math.max(a + quarter + 1, b - quarter));
  const voiced = middle.filter((v): v is number => v !== null);
  if (voiced.length < Math.max(2, Math.ceil(middle.length / 3))) return null;
  return voiced.reduce((s, v) => s + v, 0) / voiced.length;
}

export type Kind = "opposite" | "missed" | "extra";

/** Where yours moves differently: piece `index`, and each voice's step (semitones) from the piece before. */
export interface Difference {
  index: number;
  kind: Kind;
  original: number;
  mine: number;
}

/** Steps (semitones) that count as rising or falling. */
const CLEAR = 2;
const SOME = 0.7;
const STILL = 0.6;

/**
 * Pieces where, from the piece before (in the same phrase), the original and
 * you go opposite ways, or one clearly rises or falls and the other stays put.
 */
export function differences(list: Piece[], original: (number | null)[], mine: (number | null)[]): Difference[] {
  const out: Difference[] = [];
  let prev = -1;
  list.forEach((p, i) => {
    const o = original[i];
    const m = mine[i];
    if (o !== null && m !== null) {
      if (prev >= 0) {
        const d = { original: o - (original[prev] as number), mine: m - (mine[prev] as number) };
        const big = Math.max(Math.abs(d.original), Math.abs(d.mine));
        const small = Math.min(Math.abs(d.original), Math.abs(d.mine));
        const kind: Kind | null =
          d.original * d.mine < 0 && big >= CLEAR && small >= SOME
            ? "opposite"
            : Math.abs(d.original) >= CLEAR + 0.5 && Math.abs(d.mine) < STILL
              ? "missed"
              : Math.abs(d.mine) >= CLEAR + 1 && Math.abs(d.original) < STILL
                ? "extra"
                : null;
        if (kind) out.push({ index: i, kind, original: round(d.original), mine: round(d.mine) });
      }
      prev = i;
    }
    if (PAUSE.test(p.rest)) prev = -1;
  });
  return out;
}

const round = (x: number) => Math.round(x * 10) / 10;

/** Of the moments the original is voiced, the share where yours is too: under `HEARD_ENOUGH`, pieces aren't marked. */
export function heard(pitch: TakePitch): number {
  let both = 0;
  let original = 0;
  pitch.original.forEach((v, i) => {
    if (v === null) return;
    original++;
    if (pitch.mine[i] !== null) both++;
  });
  return original ? both / original : 0;
}

export const HEARD_ENOUGH = 0.5;

/** What the two voices did at a marked piece, by kind and by whose step went up. */
const TITLES: Record<Kind, [string, string]> = {
  opposite: [tk("原句在这里往上走，你往下走"), tk("原句在这里往下走，你往上走")],
  missed: [tk("原句在这里往上走，你没怎么变"), tk("原句在这里往下走，你没怎么变")],
  extra: [tk("你在这里往上走，原句没怎么变"), tk("你在这里往下走，原句没怎么变")],
};

export function differenceTitle(d: Difference): string {
  const up = (d.kind === "extra" ? d.mine : d.original) > 0;
  return t(TITLES[d.kind][up ? 0 : 1]);
}

/**
 * What to play for piece `i`: from the piece before it (to hear the step) to its
 * end, in the original and where that is in yours (seconds in the take's file).
 */
export function stretchOf(take: Take, pitch: TakePitch, list: Piece[], i: number): { original: [number, number]; mine: [number, number] } | null {
  const p = list[i];
  if (p.from === null || p.to === null) return null;
  const before = list.slice(0, i).reverse().find((q) => q.text && q.from !== null);
  const a = Math.max(0, (before?.from ?? p.from) - 0.05);
  const b = p.to + 0.05;
  const mineAt = (s: number) => pitch.at[Math.min(pitch.at.length - 1, Math.max(0, Math.round(s / pitch.hop)))] ?? 0;
  return {
    original: [take.original[0] + a, take.original[0] + b],
    mine: [take.mine[0] + mineAt(a), take.mine[0] + Math.max(mineAt(a) + 0.1, mineAt(b))],
  };
}
