// 总结 part of the single store: a summarizing plugin's summary, key points and
// mind map of the open track, shown in place of the sentence list (Summary.tsx).
// The plugin asks the AI service set up for 句子解释 through the app; what it made
// is kept in app data, so it is made once per track (again only when asked).
import { listen } from "@tauri-apps/api/event";
import { api, type Summary, type SummaryProgress } from "./lib/api";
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
  /** By track path, while the app runs. */
  summaries: Record<string, SummaryEntry>;
  /** The summary shows in place of the sentence list. */
  summaryOpen: boolean;
  openSummary(): void;
  closeSummary(): void;
  /** Asks the plugin (again, when one was made). */
  makeSummary(): Promise<void>;
  cancelSummary(): void;
}

type Get = () => AppState;
type Set = (patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) => void;

/** Whether a plugin that summarizes is installed (and usable). */
export const canSummarize = (s: AppState) => s.plugins.some((p) => p.summarizers?.length && !p.problem);

export function createSummarySlice(set: Set, get: Get): SummaryState {
  const put = (path: string, entry: SummaryEntry) => set((s) => ({ summaries: { ...s.summaries, [path]: entry } }));

  void listen<SummaryProgress>("summary:progress", ({ payload }) => {
    if (get().summaries[payload.path]?.state === "running") put(payload.path, { state: "running", message: payload.message, done: payload.done, total: payload.total });
  });

  return {
    summaries: {},
    summaryOpen: false,

    openSummary() {
      const path = get().current?.path;
      if (!path || !get().transcript) return;
      set({ summaryOpen: true });
      const before = get().summaries[path];
      if (before?.state === "running") return;
      // Asked every time it opens: the subtitles may have been corrected, cut or joined, or removed and
      // imported again since, and only the kept copy knows (it says `stale`). What's on screen stays meanwhile.
      if (!before) put(path, { state: "loading" });
      api.plugins
        .summary(path)
        .catch(() => null)
        .then((value) => {
          const now = get().summaries[path]?.state;
          if (now === "running" || now === "failed") return;
          put(path, value ? { state: "done", value } : { state: "none" });
        });
    },

    closeSummary() {
      set({ summaryOpen: false });
    },

    async makeSummary() {
      const path = get().current?.path;
      if (!path || !featureReady("chat", get().ai, get().local)) return;
      // The open correction first, so it's part of what is summarized.
      if (get().editing) await get().saveEdit();
      const before = get().summaries[path];
      const earlier = before?.state === "done" ? before.value : before?.state === "failed" ? before.value : undefined;
      put(path, { state: "running", message: "", done: 0, total: 0 });
      try {
        const value = await api.plugins.summarize(path);
        put(path, { state: "done", value });
      } catch (e) {
        if (isCancelled(e)) put(path, earlier ? { state: "done", value: earlier } : { state: "none" });
        else put(path, { state: "failed", message: String(e), value: earlier });
      }
    },

    cancelSummary() {
      void api.plugins.summarizeCancel();
    },
  };
}
