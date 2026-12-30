import { useEffect } from "react";
import { nextPlayMode, RATE_STEP } from "../audio/logic";
import { copyText } from "../lib/clipboard";
import { isTypingTarget } from "../lib/focus";
import { t } from "../lib/i18n";
import { actionFor, keymap, letsGo, pressOf, REPEATING, unshifted, type Action } from "../lib/keymap";
import { paceLabel } from "../lib/pace";
import { isBrowserKey, isMod } from "../lib/platform";
import { sentenceIndexAt } from "../lib/sentences";
import { useApp } from "../store";
import { flash, type FlashId } from "./useFlash";

type State = ReturnType<typeof useApp.getState>;

/**
 * While recording only the recording's own keys act: a paragraph finishes,
 * cancels or puts the highlight right; a take skips the original, finishes or
 * cancels. Other single keys do nothing; other combinations (⌘B…) go on as
 * usual (false).
 */
function recordingKey(e: KeyboardEvent, s: State, combo: boolean): boolean {
  const map = keymap(s.settings.shortcuts);
  const key = pressOf(e);
  const keys: Record<string, () => void> = {};
  if (s.live) {
    keys[" "] = () => void s.finishReading();
    if (map.record) keys[map.record] = () => void s.finishReading();
    keys.Escape = s.cancelReading;
    if (map.prevSentence) keys[map.prevSentence] = () => s.stepReading(-1);
    if (map.nextSentence) keys[map.nextSentence] = () => s.stepReading(1);
  } else {
    keys[" "] = s.advanceTake;
    if (map.record) keys[map.record] = s.advanceTake;
    keys.Escape = s.cancelTake;
  }
  const run = keys[e.key === "Escape" && !combo ? "Escape" : (key ?? "")];
  if (combo && !run) return false;
  e.preventDefault();
  if (!run) return true;
  const stepping = key !== null && (key === map.prevSentence || key === map.nextSentence);
  if (!e.repeat || stepping) run();
  return true;
}

/** ⌘C with nothing selected: the sentence playing (or looping) goes to the clipboard. */
function copySentence(s: State): boolean {
  if (window.getSelection()?.toString()) return false; // a selection copies as usual
  const list = s.transcript?.sentences ?? [];
  const i = s.loopSentence ?? sentenceIndexAt(list, s.time);
  const sentence = list[i];
  if (!sentence) return false;
  void copyText(sentence.text).then((ok) => s.say(ok ? t("已复制第 {n} 句", { n: i + 1 }) : t("没能复制"), 1800));
  return true;
}

/** Each action: what it does, and the on-screen button it presses. */
function actions(s: State, e: KeyboardEvent): Record<Action, [() => void, FlashId?]> {
  return {
    toggle: [s.toggle, "toggle"],
    back: [() => s.jump(-1), "back"],
    forward: [() => s.jump(1), "forward"],
    prevTrack: [() => s.step(-1), "prev"],
    nextTrack: [() => s.step(1), "next"],
    slower: [() => s.setRate(s.settings.rate - RATE_STEP), "slower"],
    faster: [() => s.setRate(s.settings.rate + RATE_STEP), "faster"],
    playMode: [() => s.setPlayMode(nextPlayMode(s.settings.playMode)), "playMode"],
    picture: [s.cyclePictureLayout],
    loop: [s.cycleLoop, "loop"],
    // A press shows or hides the text; held, it peeks at the sentence playing (on key up: hideKeyUp).
    hideText: [() => s.hideKeyDown()],
    translation: [
      () => {
        s.cycleTranslation();
        const mode = useApp.getState().settings.translation;
        s.say(mode === "blur" ? t("译文：模糊") : mode === "off" ? t("译文：不显示") : t("译文：显示"), 1800);
      },
    ],
    pace: [
      () => {
        const before = useApp.getState().hint;
        s.togglePace();
        const now = useApp.getState();
        // Turned on for the first time: the tip on how to use it takes the spot.
        if (now.hint && now.hint !== before) return;
        s.say(now.settings.paceOn ? t("跟读停顿：开（{how}）", { how: paceLabel(now.settings) }) : t("跟读停顿：关"), 2500);
      },
      "pace",
    ],
    sentenceLoop: [() => s.toggleSentenceLoop(), "sentenceLoop"],
    prevSentence: [() => s.stepSentence(-1), "prevSentence"],
    // Going through 句子本, ] is 过了: on to the next one due.
    nextSentence: [() => (s.bookOpen && s.bookAt ? s.reviewDone(true) : s.stepSentence(1)), "nextSentence"],
    book: [() => s.toggleBook()],
    prevSection: [() => s.stepSection(-1)],
    nextSection: [() => s.stepSection(1)],
    explain: [() => s.toggleExplain()],
    edit: [() => s.editSentence()],
    // With ⇧ a paragraph, without a sentence (by Shift, not the letter's case: Caps Lock doesn't count).
    record: [() => void (e.shiftKey ? s.startReading() : s.startTake())],
    replay: [() => s.replayTake()],
  };
}

export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || (e.target instanceof Element && e.target.closest("dialog[open]"))) return;
      const s = useApp.getState();
      if (s.discoveryOpen || s.dialoguePath || s.settingsOpen || s.wizardOpen || s.statsOpen || s.newsOpen || s.feedbackOpen || s.linkImport || s.ankiWaiting) return;
      // Ctrl, Alt or ⌘ held: a combination. The app's own ⌘ shortcuts come first, then the learner's keys.
      const combo = e.metaKey || e.ctrlKey || e.altKey;
      if ((s.live || s.rec) && recordingKey(e, s, combo)) return;
      if (isMod(e) && !e.altKey && !e.shiftKey) {
        const command: Record<string, (() => boolean | void) | false> = {
          b: s.toggleShelf,
          // Another folder: the switcher (folders opened before), or the native dialog.
          o: () => s.openSwitcher(),
          // A link copied elsewhere: import it (when a plugin takes it).
          v: () => void s.pasteLink(),
          // Find in the sentences, starting from any text selected in them.
          f: !!s.transcript && (() => s.openReplace(window.getSelection()?.toString().trim() || undefined)),
          z: s.undo.length > 0 && (() => void s.undoEdit()),
          c: () => copySentence(s),
        };
        const run = command[e.key.toLowerCase()];
        if (run !== undefined) {
          // A command that declines (⌘C with text selected) leaves the key to the WebView.
          if (run && run() !== false) e.preventDefault();
          return;
        }
      }
      if (!combo && s.playingReading && (e.key === " " || e.key === "Escape")) {
        e.preventDefault();
        s.stopReadingPlayback();
        return;
      }
      // A take playing back: Space or Esc stops it (instead of starting the track).
      if (!combo && s.playingTake && (e.key === " " || e.key === "Escape")) {
        e.preventDefault();
        s.stopTake();
        return;
      }
      if (!combo && e.key === "Escape") {
        e.preventDefault();
        // The nearest thing first; a pause after a sentence waits for you instead of going on.
        if (s.replace) s.closeReplace();
        else if (s.recordAt !== null) s.closeRecorder();
        else if (s.shownReading) s.showReading(null);
        else if (!s.paceHold()) s.clearLoop();
        return;
      }
      const map = keymap(s.settings.shortcuts);
      const key = pressOf(e);
      // ⇧ with the record key's combination: a whole section, as ⇧M is.
      const action = actionFor(map, key) ?? (combo && key !== null && map.record === unshifted(key) ? "record" : undefined);
      if (!action) return;
      e.preventDefault();
      if (e.repeat && !REPEATING.has(action)) return;
      const [run, flashId] = actions(s, e)[action];
      run();
      if (flashId) flash(flashId);
    };
    // Windows' WebView has shortcuts of its own (reload, print, find); none of them belongs in the app
    // (`tauri dev` keeps them: reloading is handy there).
    const onBrowserKey = (e: KeyboardEvent) => {
      if (import.meta.env.PROD && isBrowserKey(e)) e.preventDefault();
    };
    // 藏字幕's key acts on release: a press toggles, holding it peeks (by its letter, whatever else is let go first).
    const onKeyUp = (e: KeyboardEvent) => {
      const held = keymap(useApp.getState().settings.shortcuts).hideText;
      if (held && letsGo(e, held)) useApp.getState().hideKeyUp();
    };
    const onBlur = () => useApp.getState().hideKeyUp(false);
    window.addEventListener("keydown", onBrowserKey, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onBrowserKey, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);
}
