// 总结 part of the single store: a summarizing plugin's summary, key points and
// mind map of the open track, shown in place of the sentence list (Summary.tsx).
// The plugin asks the AI service set up for 句子解释 through the app; what it made
// is kept in app data, so it is made once per track (again only when asked).
import { listen } from "@tauri-apps/api/event";
import { api, type PluginInfo, type Summary, type SummaryProgress } from "./lib/api";
import { featureReady } from "./lib/aiReady";
import { isCancelled } from "./lib/i18n";
import type { AppState } from "./store";

export type SummaryEntry =
  | { state: "loading" }
  | /** None made yet: says what will be sent where, before anything is. */ { state: "none" }
  | { state: "running"; message: string; done: number; total: number }
  | { state: "done"; value: Summary }
  | { state: "failed"; message: string; value?: Summary };

export interface SummaryState {
  /** By track path, mode and language, while the app runs. */
  summaries: Record<string, SummaryEntry>;
  /** The summary shows in place of the sentence list. */
  summaryOpen: boolean;
  openSummary(): void;
  loadSummary(): void;
  summaryRunning: { path: string; key: string } | null;
  closeSummary(): void;
  /** Asks the plugin (again, when one was made). */
  makeSummary(): Promise<void>;
  cancelSummary(): void;
}

type Get = () => AppState;
type Set = (patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) => void;

/** Whether a plugin that summarizes is installed (and usable). */
export const canSummarize = (s: AppState) => s.plugins.some((p) => p.summarizers?.length && !p.disabled && !p.problem);

export function summaryVariant(plugin?: PluginInfo) {
  const setting = (key: string) => plugin?.settings.find((s) => s.key === key)?.value;
  return (setting("mode") === "expressions" ? "expressions" : "outline") + (setting("language") === "original" ? "-original" : "");
}

export const summaryPlugin = (s: AppState) => s.plugins.find((p) => p.summarizers?.length && !p.disabled && !p.problem);
export const summaryKey = (s: AppState) => JSON.stringify([s.current?.path, summaryVariant(summaryPlugin(s))]);

export function createSummarySlice(set: Set, get: Get): SummaryState {
  const put = (key: string, entry: SummaryEntry) => set((s) => ({ summaries: { ...s.summaries, [key]: entry } }));

  void listen<SummaryProgress>("summary:progress", ({ payload }) => {
    const run = get().summaryRunning;
    if (run?.path === payload.path) put(run.key, { state: "running", message: payload.message, done: payload.done, total: payload.total });
  });

  return {
    summaries: {},
    summaryRunning: null,
    summaryOpen: false,

    openSummary() {
      const path = get().current?.path;
      if (!path || !get().transcript) return;
      set({ summaryOpen: true });
    },

    loadSummary() {
      const path = get().current?.path;
      if (!path || !get().transcript) return;
      const key = summaryKey(get());
      const before = get().summaries[key];
      if (before?.state === "running") return;
      // Asked every time it opens: the subtitles may have been corrected, cut or joined, or removed and
      // imported again since, and only the kept copy knows (it says `stale`). What's on screen stays meanwhile.
      const pending: SummaryEntry = before ?? { state: "loading" };
      if (!before) put(key, pending);
      api.plugins
        .summary(path, summaryVariant(summaryPlugin(get())))
        .catch(() => null)
        .then((value) => {
          if (get().summaries[key] !== pending || pending.state === "failed") return;
          put(key, value ? { state: "done", value } : { state: "none" });
        });
    },

    closeSummary() {
      set({ summaryOpen: false });
    },

    async makeSummary() {
      const path = get().current?.path;
      if (!path || !featureReady("chat", get().ai, get().local)) return;
      const key = summaryKey(get());
      // The open correction first, so it's part of what is summarized.
      if (get().editing) await get().saveEdit();
      if (get().summaryRunning || key !== summaryKey(get())) return;
      const before = get().summaries[key];
      const earlier = before?.state === "done" ? before.value : before?.state === "failed" ? before.value : undefined;
      set({ summaryRunning: { path, key } });
      put(key, { state: "running", message: "", done: 0, total: 0 });
      try {
        const value = await api.plugins.summarize(path, summaryVariant(summaryPlugin(get())));
        put(key, { state: "done", value });
      } catch (e) {
        if (isCancelled(e)) put(key, earlier ? { state: "done", value: earlier } : { state: "none" });
        else put(key, { state: "failed", message: String(e), value: earlier });
      } finally {
        set({ summaryRunning: null });
      }
    },

    cancelSummary() {
      void api.plugins.summarizeCancel();
    },
  };
}
