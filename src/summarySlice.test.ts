import { afterEach, describe, expect, it, vi } from "vitest";
import { api, type PluginInfo, type Summary } from "./lib/api";
import type { AppState } from "./store";
import { createSummarySlice, summaryKey, summaryVariant } from "./summarySlice";

vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn() }));
vi.mock("./lib/aiReady", () => ({ featureReady: () => true }));
afterEach(() => vi.restoreAllMocks());

const plugin = (mode: string, language = "interface") => ({
  summarizers: ["Summary"],
  settings: [{ key: "mode", value: mode }, { key: "language", value: language }],
} as PluginInfo);

function fixture() {
  const state = { current: { path: "track" }, transcript: {}, plugins: [plugin("outline")] } as AppState;
  const slice = createSummarySlice((patch) => Object.assign(state, typeof patch === "function" ? patch(state) : patch), () => state);
  return Object.assign(state, slice);
}

describe("summary variants", () => {
  it("retains the default key for the old plugin and separates both settings", () => {
    expect(summaryVariant()).toBe("outline");
    expect(summaryVariant(plugin("outline"))).toBe("outline");
    expect(summaryVariant(plugin("outline", "original"))).toBe("outline-original");
    expect(summaryVariant(plugin("expressions"))).toBe("expressions");
    expect(summaryVariant(plugin("expressions", "original"))).toBe("expressions-original");
  });

  it("does not interrupt a run or move its result when plugin settings change elsewhere", async () => {
    const state = fixture();
    const key = summaryKey(state);
    const value = { title: "Outline" } as Summary;
    const generate = vi.spyOn(api.plugins, "summarize").mockResolvedValue(value);
    const run = state.makeSummary();
    expect(state.summaries[key].state).toBe("running");
    state.plugins = [plugin("expressions")];
    const busy = state.makeSummary();
    await Promise.all([run, busy]);
    expect(generate).toHaveBeenCalledExactlyOnceWith("track", "outline");
    expect(state.summaries[key]).toEqual({ state: "done", value });
    expect(state.summaries[summaryKey(state)]).toBeUndefined();
    expect(state.summaryRunning).toBeNull();
  });

  it("ignores a delayed disk read after a new result arrives", async () => {
    const state = fixture();
    const value = { title: "New" } as Summary;
    let finish!: (old: Summary) => void;
    const read = new Promise<Summary>((resolve) => { finish = resolve; });
    vi.spyOn(api.plugins, "summary").mockReturnValue(read);
    vi.spyOn(api.plugins, "summarize").mockResolvedValue(value);
    state.loadSummary();
    await state.makeSummary();
    finish({ title: "Old" } as Summary);
    await read;
    await Promise.resolve();
    expect(state.summaries[summaryKey(state)]).toEqual({ state: "done", value });
  });

  it("loads the selected language and mode without reusing the previous result", async () => {
    const state = fixture();
    const read = vi.spyOn(api.plugins, "summary").mockResolvedValueOnce({ title: "Outline" } as Summary).mockResolvedValueOnce(null);
    state.loadSummary();
    state.plugins = [plugin("expressions", "original")];
    state.loadSummary();
    await vi.waitFor(() => expect(state.summaries[summaryKey(state)]).toEqual({ state: "none" }));
    expect(read).toHaveBeenLastCalledWith("track", "expressions-original");
  });
});
