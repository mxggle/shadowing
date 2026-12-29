import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./lib/api";
import { BATCH } from "./lib/translation";
import type { AppState } from "./store";
import { createTranslateSlice } from "./translateSlice";

function track(count: number) {
  const progress: number[] = [];
  let state = {
    current: { path: "lesson" },
    transcript: { sentences: Array.from({ length: count }, (_, i) => ({ text: String(i), start: i, end: i + 1 })) },
    settings: { translation: "show", translateTo: "en" },
    ai: {
      presets: [{ id: "ollama", baseUrl: "http://localhost", key: "none" }],
      config: { chat: { provider: "ollama", model: "demo" }, baseUrls: {} },
    },
  } as AppState;
  const get = () => state;
  const set = (patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) => {
    state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
    const status = state.translations.status;
    if (status.state === "running") progress.push(status.done);
  };
  set(createTranslateSlice(set, get, () => {}));
  const saved = vi.spyOn(api, "savedTranslations").mockResolvedValue({});
  const translate = vi.spyOn(api, "translateSentences").mockRejectedValue("Unexpected request");
  return { get, progress, saved, translate };
}

afterEach(() => vi.restoreAllMocks());

describe("translation batches", () => {
  it("retains unsaved answers and counts only answered lines, including intentional blanks", async () => {
    const { get, progress, saved, translate } = track(BATCH + 2);
    saved.mockResolvedValueOnce({ "0": "saved" }).mockRejectedValueOnce("unreadable");
    const first = Object.fromEntries(Array.from({ length: BATCH - 1 }, (_, i) => [i + 1, i === 0 ? "" : "answer"]));
    translate.mockResolvedValueOnce(first).mockResolvedValueOnce({ [BATCH + 1]: "last" });
    await get().loadTranslations();
    expect(progress).toEqual([0, BATCH - 1, BATCH]);
    expect(get().translations.status.state).toBe("failed");
    expect(get().translations.byText).toEqual({ "0": "saved", ...first, [BATCH + 1]: "last" });

    translate.mockResolvedValueOnce({ [BATCH]: "missing" });
    await get().loadTranslations();
    expect(translate).toHaveBeenCalledTimes(3);
    expect(translate).toHaveBeenLastCalledWith("lesson", "en", [BATCH]);
    expect(get().translations.status.state).toBe("idle");
    expect(Object.keys(get().translations.byText)).toHaveLength(BATCH + 2);
  });

  it("retries only the failed batch after an error and skips a later cache-only reload", async () => {
    const { get, translate } = track(BATCH + 1);
    translate.mockResolvedValueOnce(Object.fromEntries(Array.from({ length: BATCH }, (_, i) => [i, "ok"])))
      .mockRejectedValueOnce("timeout").mockResolvedValueOnce({ [BATCH]: "recovered" });
    await get().loadTranslations();
    expect(get().translations.status).toEqual({ state: "failed", message: "timeout" });
    await get().loadTranslations();
    await get().loadTranslations();
    expect(translate).toHaveBeenCalledTimes(3);
    expect(translate).toHaveBeenLastCalledWith("lesson", "en", [BATCH]);
    expect(get().translations.status.state).toBe("idle");
  });

  it("does not reuse answers across languages or let a stale batch replace the new track", async () => {
    const { get, translate } = track(1);
    let finish!: (answers: Record<string, string>) => void;
    const pending = new Promise<Record<string, string>>((resolve) => { finish = resolve; });
    translate.mockResolvedValueOnce({ "0": "first" }).mockReturnValueOnce(pending).mockResolvedValueOnce({ "0": "new" });
    await get().loadTranslations();
    get().settings.translateTo = "ja";
    const stale = get().loadTranslations();
    await vi.waitFor(() => expect(translate).toHaveBeenLastCalledWith("lesson", "ja", [0]));
    get().current!.path = "other";
    await get().loadTranslations();
    finish({ "0": "old" });
    await stale;
    expect(get().translations).toEqual({ key: "other\nja", byText: { "0": "new" }, status: { state: "idle" } });
  });
});
