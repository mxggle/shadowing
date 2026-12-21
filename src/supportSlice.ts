// 请开发者喝杯咖啡 part of the single store: whether its sheet (components/SupportSheet.tsx) is open,
// and whether it was opened on the WeChat code (the card's 微信扫码). Only ever opened by a click.
import type { AppState } from "./store";

export interface SupportState {
  /** null while closed. `wechat`: show the WeChat code right away, whatever the language. */
  support: { wechat: boolean } | null;
  setSupport(open: { wechat: boolean } | null): void;
}

type Set = (patch: Partial<AppState>) => void;

export function createSupportSlice(set: Set): SupportState {
  return {
    support: null,
    // One sheet at a time, as with 意见反馈: the one it was opened from closes.
    setSupport(support) {
      if (!support) return set({ support });
      set({ support, settingsOpen: false, statsOpen: false, newsOpen: false, feedbackOpen: false, wizardOpen: false });
    },
  };
}
