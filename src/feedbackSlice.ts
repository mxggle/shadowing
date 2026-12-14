// 意见反馈 part of the single store: whether the window (components/Feedback.tsx) is open, what has
// been written (kept while the app runs, so closing the window by accident loses nothing) and sending.
// Opened from settings (版本) and the app menu's 发送反馈… (`feedback:open`, on Mac).
import { api } from "./lib/api";
import { canSend } from "./lib/feedback";
import { MAX_SHOTS, prepare, room, type Shot } from "./lib/screenshots";
import { t } from "./lib/i18n";
import type { AppState } from "./store";

export interface FeedbackDraft {
  message: string;
  contact: string;
  /** 附上诊断信息, ticked to start with. */
  diagnostics: boolean;
  /** Screenshots, ready to send (lib/screenshots.ts). */
  shots: Shot[];
}

export type FeedbackSend = { state: "idle" } | { state: "sending" } | { state: "sent" } | { state: "failed"; message: string };

export interface FeedbackState {
  feedbackOpen: boolean;
  feedbackDraft: FeedbackDraft;
  feedbackSend: FeedbackSend;
  /** A line under the screenshots: some didn't fit or couldn't be read. Cleared by the next add or remove. */
  feedbackShotNote: string | null;
  /** Screenshots still being shrunk: 发送 waits for them. */
  feedbackShotsPending: number;
  setFeedbackOpen(open: boolean): void;
  editFeedback(patch: Partial<FeedbackDraft>): void;
  sendFeedback(): Promise<void>;
  /** Pasted, dropped or picked images (only the first few that fit; others are left out with a note). */
  addFeedbackShots(images: Blob[]): Promise<void>;
  removeFeedbackShot(id: string): void;
}

type Get = () => AppState;
type Set = (patch: Partial<AppState>) => void;

const EMPTY: FeedbackDraft = { message: "", contact: "", diagnostics: true, shots: [] };

export function createFeedbackSlice(set: Set, get: Get): FeedbackState {
  /** One that went out is done with: the window starts empty again. */
  const fresh = (): Partial<AppState> =>
    get().feedbackSend.state === "sent" ? { feedbackDraft: EMPTY, feedbackSend: { state: "idle" }, feedbackShotNote: null } : {};

  return {
    feedbackOpen: false,
    feedbackDraft: EMPTY,
    feedbackSend: { state: "idle" },
    feedbackShotNote: null,
    feedbackShotsPending: 0,

    setFeedbackOpen(feedbackOpen) {
      if (!feedbackOpen) return set({ feedbackOpen, ...fresh() });
      set({ feedbackOpen, settingsOpen: false, wizardOpen: false, statsOpen: false, newsOpen: false, ...fresh() });
    },

    editFeedback(patch) {
      const { feedbackDraft, feedbackSend } = get();
      // What is being sent is what was written: no changes until it is through (the fields are read-only meanwhile).
      if (feedbackSend.state === "sending") return;
      // Changing what failed to send clears the error.
      set({ feedbackDraft: { ...feedbackDraft, ...patch }, ...(feedbackSend.state === "failed" && { feedbackSend: { state: "idle" } }) });
    },

    async sendFeedback() {
      const { feedbackDraft: draft, feedbackSend } = get();
      // Once out, it isn't sent again (⌘↩ on the thank-you page).
      if (feedbackSend.state === "sending" || feedbackSend.state === "sent" || !canSend(draft.message, draft.contact)) return;
      if (get().feedbackShotsPending > 0) return;
      set({ feedbackSend: { state: "sending" } });
      try {
        const shots = draft.shots.map(({ type, data }) => ({ type, data }));
        await api.feedback.send({ kind: "feedback", message: draft.message, contact: draft.contact, diagnostics: draft.diagnostics, shots });
        set({ feedbackSend: { state: "sent" } });
      } catch (e) {
        set({ feedbackSend: { state: "failed", message: String(e) } });
      }
    },

    async addFeedbackShots(images) {
      if (get().feedbackSend.state === "sending" || !images.length) return;
      const take = images.slice(0, room(get().feedbackDraft.shots.length + get().feedbackShotsPending, images.length));
      const pending = (n: number) => set({ feedbackShotsPending: get().feedbackShotsPending + n });
      pending(take.length);
      const ready = await Promise.all(take.map(prepare)).finally(() => pending(-take.length));
      // Read again: another paste may have landed meanwhile.
      const have = get().feedbackDraft.shots;
      const added = ready.filter((s): s is Shot => !!s).slice(0, room(have.length, ready.length));
      const unreadable = ready.some((s) => !s);
      const note = unreadable
        ? t("有的图片打不开，换成 PNG 或 JPEG 再试")
        : images.length > added.length
          ? t("最多 {n} 张截图", { n: MAX_SHOTS })
          : null;
      get().editFeedback({ shots: [...have, ...added] });
      set({ feedbackShotNote: note });
    },

    removeFeedbackShot(id) {
      get().editFeedback({ shots: get().feedbackDraft.shots.filter((s) => s.id !== id) });
      set({ feedbackShotNote: null });
    },
  };
}
