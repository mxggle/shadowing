import { create } from "zustand";
import { AudioEngine } from "./audio/engine";
import { clampRate, clampSeekStep, cycleLoop, NO_LOOP, nudgeLoop, resumePosition, SEEK_STEP_DEFAULT, trackAfter, type Loop, type PlayMode } from "./audio/logic";
import { listen } from "@tauri-apps/api/event";
import { api, setMediaBase, type AiConfig, type Feature, type AiOverview, type DownloadStatus, type FolderListing, type LocalOverview, type OpenedFolder, type Progress, type Settings, type Track } from "./lib/api";
import { setLang, t, type Lang, type LangSetting } from "./lib/i18n";
import { keymap, keyName } from "./lib/keymap";
import { justAfterSentence, migratePace, paceActive, withPause } from "./lib/pace";
import { playKey } from "./lib/playKey";
import { takeTrackTime } from "./lib/takes";
import { createAnnotateSlice, type AnnotateState } from "./annotateSlice";
import { createSummarySlice, type SummaryState } from "./summarySlice";
import { createAnkiSlice, type AnkiState } from "./ankiSlice";
import { createBookSlice, type BookState } from "./bookSlice";
import { createCorrectSlice, type CorrectState } from "./correctSlice";
import { createDrillSlice, type DrillState } from "./drillSlice";
import { createExplainSlice, type ExplainState } from "./explainSlice";
import { createFeedbackSlice, type FeedbackState } from "./feedbackSlice";
import { createFolderSlice, type FolderState } from "./folderSlice";
import { createGuideSlice, type GuideState } from "./guideSlice";
import { createHideSlice, type HideState } from "./hideSlice";
import { createTranslateSlice, type TranslateState } from "./translateSlice";
import { fromSubtitles } from "./lib/translation";
import { createImportSlice, type ImportState } from "./importSlice";
import { createPracticeSlice, type PracticeState } from "./practiceSlice";
import { createPaceSlice, type PaceState } from "./paceSlice";
import { createProofreadSlice, type ProofreadState } from "./proofreadSlice";
import { createReadingSlice, type ReadingState } from "./readingSlice";
import { createRecordSlice, micOpen, type RecordState } from "./recordSlice";
import { createReshapeSlice, type ReshapeState } from "./reshapeSlice";
import { createSupportSlice, type SupportState } from "./supportSlice";
import { createTranscriptSlice, type LoopFrom, type TranscriptState } from "./transcriptSlice";
import { createUpdateSlice, type UpdateState } from "./updateSlice";
import { createVideoSlice, type VideoState } from "./videoSlice";

/** The pages of settings (components/settings/Settings.tsx). */
export type SettingsTab = "general" | "ai" | "shortcuts" | "plugins" | "about";

/** What went wrong with a setup (setupKey): its model isn't on the service's list, or a test failed. */
export interface AiTrouble {
  setup: string;
  from: "list" | "test";
}

export interface AppState extends TranscriptState, CorrectState, ReshapeState, ProofreadState, ExplainState, GuideState, PracticeState, UpdateState, RecordState, ReadingState, DrillState, ImportState, VideoState, AnnotateState, SummaryState, PaceState, HideState, TranslateState, BookState, AnkiState, FeedbackState, SupportState, FolderState {
  ready: boolean;
  folder: FolderListing | null;
  missingFolder: string | null;
  progress: Record<string, Progress>;
  settings: Settings;
  current: Track | null;
  playing: boolean;
  time: number;
  duration: number;
  loop: Loop;
  /** Passes the current loop has completed, counted by the Rust engine. */
  repeats: number;
  error: string | null;
  /** AI services and the choices made; loaded at start, never contains keys. */
  ai: AiOverview | null;
  /** Setups (setupKey) that last failed in settings, so they don't show as fine. Not saved. */
  aiTrouble: Partial<Record<Feature, AiTrouble>>;
  /** Whisper models for transcribing on this Mac. */
  local: LocalOverview | null;
  /** Latest model download update. */
  download: DownloadStatus | null;
  settingsOpen: boolean;
  /** Which page of settings shows; kept while the app runs, so ⌘, comes back to where you were. */
  settingsTab: SettingsTab;
  /** Whether the recordings sidebar is shown; remembered between launches. */
  shelfOpen: boolean;
  /** Interface language in use; the app re-renders when it changes (lib/i18n.ts). */
  lang: Lang;

  init(): Promise<void>;
  /** Opens (on `tab`, or the page last shown) or closes settings. */
  setSettingsOpen(open: boolean, tab?: SettingsTab): void;
  setUiLanguage(language: LangSetting): Promise<void>;
  setAppearance(appearance: Settings["appearance"]): void;
  toggleShelf(): void;
  setAiConfig(config: AiConfig): void;
  /** Notes that a setup doesn't work, or with null that it does. */
  setAiTrouble(feature: Feature, trouble: AiTrouble | null): void;
  setLocal(local: LocalOverview): void;
  chooseFolder(): Promise<void>;
  rescan(): Promise<void>;
  open(track: Track, autoplay?: boolean): void;
  /** The deck's play key: pauses / goes on with a recording or a playback, else plays / pauses the track. */
  toggle(): void;
  seek(t: number): void;
  seekBy(delta: number): void;
  /** Jump back (-1) or forward (+1) by the configured step. */
  jump(direction: 1 | -1): void;
  /** Previous / next track; `ended` when the current one just played to its end. */
  step(direction: 1 | -1, ended?: boolean): void;
  setRate(rate: number): void;
  setPlayMode(mode: PlayMode): void;
  setSeekStep(seconds: number): void;
  /** Light the playing sentence up a character at a time (true) or whole. */
  setWordHighlight(on: boolean): void;
  /** Shows or hides the plugins' marks on the sentences (标注). */
  setAnnotations(on: boolean): void;
  /** The learner's own keys (lib/keymap.ts): only those that differ from the defaults. */
  setShortcuts(shortcuts: Record<string, string>): void;
  /** 媒体键 on or off (hooks/useMediaKeys.ts lets go of them when off). */
  setMediaKeys(on: boolean): void;
  setPracticePlugin(id: import("./lib/practicePlugins").PracticePlugin, enabled: boolean): void;
  setTranscribeLanguage(language: string): void;
  cycleLoop(): void;
  clearLoop(): void;
  nudgeLoop(which: "a" | "b", delta: number): void;
}

const SHELF_KEY = "shadowing:shelfOpen";
function loadShelfOpen(): boolean {
  try {
    return localStorage.getItem(SHELF_KEY) !== "0";
  } catch {
    return true;
  }
}

/** Audio or a video: something the engine can play (not a WebM or MKV listed only to say why it can't). */
export const playable = (track: Track) => track.kind !== "unsupported";

/** What the deck's play key does now (lib/playKey.ts). */
export const playKeyOf = ({ rec, live, drill, playingTake, playingReading, playing, current, folder }: AppState) =>
  playKey({
    rec,
    live: live && { phase: live.phase, paused: live.pausedAt !== null },
    drill,
    playingTake,
    playingReading,
    playing,
    hasTracks: current ? playable(current) : !!folder?.tracks.some(playable),
  });

const SAVE_EVERY_MS = 2000;
/** Holding = or typing a seek step changes settings many times a second; write once it settles. */
const SETTINGS_SETTLE_MS = 400;
/** Exposed for the debug smoke test only. */
export let debugEngine: AudioEngine | null = null;
let theEngine: AudioEngine | null = null;

/**
 * What a video's picture follows: where the engine is now (between its status events
 * too), or, while a take said along plays back, the moment of the track it recorded.
 */
export function playhead() {
  if (!theEngine) return null;
  const { playingTake: p, takes } = useApp.getState();
  const take = p && takes.find((x) => x.id === p.id);
  if (p && take) {
    const secs = p.secs + (p.paused ? 0 : (performance.now() - p.secsAt) / 1000);
    const time = takeTrackTime(take, p.parts, secs);
    if (time !== null) return { time, playing: !p.paused, rate: take.rate };
  }
  return { time: theEngine.time, playing: !theEngine.paused, rate: theEngine.speed };
}
let lastSaved = { path: "", position: -1 };

export const useApp = create<AppState>((set, get) => {
  const engine = new AudioEngine({
    onTime: (t) => {
      const was = get().time;
      if (Math.abs(t - was) < 0.05) return;
      get().noteHeard(was, t);
      set({ time: t });
    },
    onRepeats: (repeats) => {
      set({ repeats });
      get().notePass();
    },
    onDuration: (d) => set({ duration: Number.isFinite(d) ? d : 0 }),
    onPlaying: (playing) => {
      set({ playing });
      if (playing) get().trackPlaying();
      if (!playing) {
        saveProgress(true);
        get().playbackStopped();
        get().readingPlaybackStopped();
      }
      get().pacePlaying(playing);
    },
    onEnded: () => {
      saveProgress(true);
      // An A–B or sentence loop never reaches the end, so this is the whole track finishing.
      if (get().loop.b === null) get().step(1, true);
    },
    onError: (error) => set({ error, playing: false }),
  });
  debugEngine = engine;
  theEngine = engine;

  void listen<DownloadStatus>("local:download", ({ payload }) => {
    set({ download: payload });
    if (payload.state !== "running") void api.local.models().then((local) => set({ local }));
  });

  // Fixed interval rather than a debounce: frequent time updates would keep
  // resetting a debounce and nothing would ever be saved.
  window.setInterval(() => {
    if (get().playing) saveProgress(false);
  }, SAVE_EVERY_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      saveProgress(true);
      flushSettings();
    }
  });
  window.addEventListener("pagehide", () => {
    saveProgress(true);
    flushSettings();
  });

  function saveProgress(force: boolean) {
    const { current } = get();
    const duration = engine.duration;
    if (!current || duration <= 0) return;
    const position = engine.time;
    const same = lastSaved.path === current.path;
    if (same && Math.abs(position - lastSaved.position) < (force ? 0.1 : 1)) return;
    lastSaved = { path: current.path, position };
    const entry = { position, duration, updatedAt: Date.now() / 1000 };
    set((s) => ({ progress: { ...s.progress, [current.path]: entry } }));
    void api.saveProgress(current.path, position, duration);
  }

  let settingsTimer: number | null = null;
  function persistSettings(patch: Partial<Settings>) {
    set({ settings: { ...get().settings, ...patch } });
    if (settingsTimer !== null) window.clearTimeout(settingsTimer);
    settingsTimer = window.setTimeout(flushSettings, SETTINGS_SETTLE_MS);
  }

  function flushSettings() {
    if (settingsTimer === null) return;
    window.clearTimeout(settingsTimer);
    settingsTimer = null;
    void api.saveSettings(get().settings);
  }

  let handPauses = 0;
  /** Pausing by hand right after sentences, a third time: 跟读停顿 could do it. */
  function noteHandPause() {
    const s = get();
    if (paceActive(s.settings) || !justAfterSentence(s.transcript?.sentences ?? [], engine.time)) return;
    if (++handPauses < 3) return;
    s.nudge("pauseByHand", { label: t("开启"), key: keyName(keymap(s.settings.shortcuts).pace), run: () => get().setPace(withPause(get().settings)) });
  }

  /**
   * A folder just opened (from the native dialog or the switcher): what was playing
   * stops, and `track` opens paused (null: none; left out, the one you were on there).
   */
  function enterFolder({ folder, lastTrack, folders }: OpenedFolder, track?: string | null) {
    saveProgress(true);
    get().cancelTake();
    get().stopTake();
    get().cancelReading();
    get().stopReadingPlayback();
    get().paceReset();
    engine.unload();
    set({ takes: [], readings: [], rec: null, live: null, recordAt: null, folder, folders, missingFolder: null, current: null, playing: false, time: 0, duration: 0, loop: NO_LOOP, repeats: 0, error: null, transcript: null, loopSentence: null, loopSection: null, practicing: false });
    if (!get().guide.welcomed) get().saveGuide({ welcomed: true });
    const want = track === undefined ? lastTrack : track;
    const resume = folder.tracks.find((t) => t.path === want && playable(t));
    if (resume) get().open(resume, false);
  }

  /** `from`: the transcript sentence or section this loop repeats, if any. */
  function applyLoop(loop: Loop, from: LoopFrom = {}) {
    engine.setLoop(loop);
    set({ loop, loopSentence: from.sentence ?? null, loopSection: from.section ?? null, repeats: 0 });
  }

  return {
    ready: false,
    folder: null,
    missingFolder: null,
    progress: {},
    settings: { rate: 1, playMode: "next", seekStep: SEEK_STEP_DEFAULT, transcribeLanguage: "", dailyGoals: [], recordMode: "listen", recordReplay: true, takePitch: false, takeChain: true, paragraphMode: "read", paragraphDrill: true, drillRounds: 3, wordHighlight: true, recordDub: false, importVideo: 0, pictureHeight: 300, pictureLayout: "side", pictureMask: false, maskTop: 0.74, maskBottom: 0.96, pictureHidden: false, annotations: true, paceOn: false, pauseMode: "length", pauseLength: "standard", pauseSeconds: 2, pauseRatio: 1.5, pauseWait: "key", sentenceRepeats: 1, hideText: "show", hideHow: "hide", translation: "show", translateTo: "", bilingualSplit: true, shortcuts: {}, mediaKeys: true, uiLanguage: "", appearance: "system" },
    current: null,
    playing: false,
    time: 0,
    duration: 0,
    loop: NO_LOOP,
    repeats: 0,
    error: null,
    ai: null,
    aiTrouble: {},
    local: null,
    download: null,
    settingsOpen: false,
    settingsTab: "general",
    shelfOpen: loadShelfOpen(),
    lang: "zh",
    ...createTranscriptSlice(set, get, engine, applyLoop),
    ...createCorrectSlice(set, get),
    ...createReshapeSlice(set, get, engine, applyLoop),
    ...createProofreadSlice(set, get),
    ...createExplainSlice(set, get),
    ...createGuideSlice(set, get, engine),
    ...createPracticeSlice(set, get, persistSettings),
    ...createUpdateSlice(set, get),
    ...createRecordSlice(set, get, engine, persistSettings),
    ...createReadingSlice(set, get, engine, persistSettings),
    ...createDrillSlice(set, get, engine, persistSettings),
    ...createImportSlice(set, get, persistSettings),
    ...createVideoSlice(set, get, persistSettings),
    ...createAnnotateSlice(set, get),
    ...createSummarySlice(set, get),
    ...createPaceSlice(set, get, engine, persistSettings),
    ...createHideSlice(set, get, persistSettings),
    ...createTranslateSlice(set, get, persistSettings),
    ...createBookSlice(set, get),
    ...createAnkiSlice(set, get),
    ...createFeedbackSlice(set, get),
    ...createSupportSlice(set),
    ...createFolderSlice(set, get, enterFolder),

    async init() {
      const [snap, ai, local] = await Promise.all([api.getSnapshot(), api.ai.get(), api.local.models()]);
      setLang(snap.uiLang);
      setMediaBase(snap.mediaBase);
      set({
        ready: true,
        lang: snap.uiLang,
        folder: snap.folder,
        missingFolder: snap.missingFolder,
        folders: snap.folders,
        progress: snap.progress,
        settings: migratePace(snap.settings),
        guide: snap.guide,
        ai,
        local,
        download: local.downloading ? { state: "running", id: local.downloading, done: 0, total: 0 } : null,
      });
      engine.setRate(snap.settings.rate);
      void api.sceneTracks().then((scenes) => set({ scenes })).catch(() => set({ scenes: [] }));
      void get().restoreJob();
      get().watchImports();
      void get().refreshToday();
      void get().loadBook();
      const last = snap.folder?.tracks.find((t) => t.path === snap.lastTrack && playable(t));
      if (last) get().open(last, false);
    },

    setSettingsOpen(settingsOpen, tab) {
      // One overlay at a time: ⌘, while the AI wizard is open replaces it (as the wizard replaces settings).
      const settingsTab = tab ?? get().settingsTab;
      set(settingsOpen ? { settingsOpen, settingsTab, wizardOpen: false, statsOpen: false, newsOpen: false, feedbackOpen: false } : { settingsOpen });
    },
    async setUiLanguage(uiLanguage) {
      // Kept in the store's settings too, so a settings save still pending can't undo it.
      set({ settings: { ...get().settings, uiLanguage } });
      const lang = await api.setUiLanguage(uiLanguage);
      // Service and model names (and notes) come from Rust in the language in use.
      const [ai, local] = await Promise.all([api.ai.get().catch(() => get().ai), api.local.models().catch(() => get().local)]);
      setLang(lang);
      // Explanations are kept per language (src-tauri/src/explain/saved.rs): drop this one's, bring back the other's.
      get().resetExplanations();
      set({ lang, ai, local });
      // The plugins' names and options too.
      void get().loadPlugins();
      const { current, transcript } = get();
      // A bilingual subtitle file beside the audio is read afresh, and which of its lines is the
      // translation depends on the language you read (src-tauri/src/bilingual.rs): read it again.
      if (current && transcript?.source === "sidecar" && fromSubtitles(transcript)) void get().loadTranscript(current.path);
      else if (current) void get().loadExplanations(current.path);
    },
    setAppearance(appearance) {
      persistSettings({ appearance });
      // Let the native window and menus change with the webview, without the usual debounce.
      flushSettings();
    },
    toggleShelf() {
      const shelfOpen = !get().shelfOpen;
      set({ shelfOpen });
      try {
        localStorage.setItem(SHELF_KEY, shelfOpen ? "1" : "0");
      } catch {
        /* a per-window convenience; fine to forget */
      }
    },

    setLocal(local) {
      set({ local });
    },

    setAiConfig(config) {
      const ai = get().ai;
      if (ai) set({ ai: { ...ai, config } });
    },

    setAiTrouble(feature, trouble) {
      set({ aiTrouble: { ...get().aiTrouble, [feature]: trouble ?? undefined } });
    },

    async chooseFolder() {
      const opened = await api.chooseFolder();
      if (opened) enterFolder(opened);
    },

    async rescan() {
      const folder = await api.rescanFolder();
      set({ folder });
    },

    open(track, autoplay = true) {
      saveProgress(true);
      get().paceReset();
      get().hideReset();
      get().cancelTake();
      get().stopTake();
      get().cancelReading();
      get().stopReadingPlayback();
      // Another track opens on its sentences.
      if (track.path !== get().current?.path) set({ summaryOpen: false });
      // Picking one of your own tracks ends the practice on the sample.
      if (get().practicing && track.path !== get().sample?.path) set({ practicing: false });
      if (!playable(track)) {
        // Shown with why it can't play (Stage); nothing to load, nothing to resume next time.
        engine.unload();
        set({ rec: null, live: null, current: track, playing: false, time: 0, duration: 0, loop: NO_LOOP, repeats: 0, error: null, transcript: null, loopSentence: null, loopSection: null, trackMs: 0, takes: [], readings: [] });
        return;
      }
      const start = resumePosition(get().progress[track.path]);
      // A new video's picture is found out again, and a failed one is tried again (a new <video>,
      // Picture.tsx). Otherwise the video already open keeps its <video>, which won't say again
      // what it already said: its look stays.
      if (track.path !== get().current?.path || get().pictureLook === "failed") set({ pictureLook: "loading" });
      set({ rec: null, live: null, current: track, time: start, duration: 0, loop: NO_LOOP, repeats: 0, error: null, transcript: null, loopSentence: null, loopSection: null, trackMs: 0 });
      void get().refreshToday();
      void get().loadBook();
      void get().loadTranscript(track.path);
      void get().loadTakes(track.path);
      void get().loadReadings(track.path);
      void engine.load(track.path, start, autoplay).then(() => engine.setRate(get().settings.rate));
      if (!track.scene) void api.setLastTrack(track.path);
    },

    toggle() {
      const key = playKeyOf(get());
      if (key.target !== "track") {
        if (!key.enabled) return;
        const s = get();
        const pause = key.running;
        if (key.target === "take") void s.pauseTake(pause);
        else if (key.target === "reading") void s.pauseReading(pause);
        else if (key.target === "takePlayback") s.pausePlayingTake(pause);
        else s.pausePlayingReading(pause);
        return;
      }
      if (micOpen(get())) return;
      const { current, folder } = get();
      if (!current) {
        const first = folder?.tracks.find(playable);
        if (first) get().open(first);
        return;
      }
      if (!playable(current) || get().paceToggle()) return;
      if (!engine.paused) noteHandPause();
      engine.toggle();
    },

    seek(t) {
      if (micOpen(get()) || get().paceSeek(t)) return;
      engine.seek(t);
      saveProgress(true);
    },

    seekBy(delta) {
      get().seek(engine.time + delta);
    },

    jump(direction) {
      get().seekBy(direction * get().settings.seekStep);
    },

    step(direction, ended = false) {
      const { folder, current, settings } = get();
      if (!current || micOpen(get())) return;
      // Over what can play; from a file that can't, on to its neighbours.
      const tracks = (folder?.tracks ?? []).filter((t) => playable(t) || t.path === current.path);
      // -1 for the sample clip, which isn't part of the folder.
      const i = tracks.findIndex((t) => t.path === current.path);
      const next = trackAfter(settings.playMode, i, tracks.length, direction, ended);
      // Starting the same track again (repeat one, or a one-track list): the engine restarts it from 0.
      if (ended && (settings.playMode === "one" || next === i)) engine.play();
      else if (next !== null) get().open(tracks[next], true);
    },

    setRate(rate) {
      if (micOpen(get())) return; // a take keeps the speed it began at
      const r = clampRate(rate);
      engine.setRate(r);
      persistSettings({ rate: r });
    },

    setPlayMode(playMode) {
      persistSettings({ playMode });
    },

    setSeekStep(seconds) {
      const seekStep = clampSeekStep(seconds);
      if (seekStep !== get().settings.seekStep) persistSettings({ seekStep });
    },

    setWordHighlight(wordHighlight) {
      persistSettings({ wordHighlight });
    },

    setShortcuts(shortcuts) {
      persistSettings({ shortcuts });
    },

    setPracticePlugin(id, enabled) {
      const disabled = new Set(get().settings.disabledPracticePlugins);
      if (enabled) disabled.delete(id);
      else disabled.add(id);
      persistSettings({ disabledPracticePlugins: [...disabled] });
    },

    setMediaKeys(mediaKeys) {
      persistSettings({ mediaKeys });
    },

    setAnnotations(annotations) {
      persistSettings({ annotations });
      void get().loadAnnotations();
    },

    setTranscribeLanguage(transcribeLanguage) {
      if (transcribeLanguage !== get().settings.transcribeLanguage) persistSettings({ transcribeLanguage });
    },

    cycleLoop() {
      if (!get().current || micOpen(get())) return;
      const loop = cycleLoop(get().loop, engine.time);
      applyLoop(loop);
      // Setting B starts the first repeat right away.
      if (loop.a !== null && loop.b !== null) get().playFrom(loop.a);
    },

    clearLoop() {
      if (micOpen(get())) return;
      applyLoop(NO_LOOP);
    },

    nudgeLoop(which, delta) {
      if (micOpen(get())) return;
      const loop = nudgeLoop(get().loop, which, delta, engine.duration);
      applyLoop(loop, { sentence: get().loopSentence, section: get().loopSection });
      // Re-hear the new boundary immediately.
      if (which === "a" && loop.a !== null) get().seek(loop.a);
      if (which === "b" && loop.b !== null) get().seek(Math.max(loop.a ?? 0, loop.b - 1.5));
    },
  };
});
