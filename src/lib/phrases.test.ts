import recipe from "../../plugins/phrases/exercise.json";
import { describe, expect, it, vi } from "vitest";
import { findPhrases, searchPaths } from "./phrases";
import type { Track } from "./api";

const plan = recipe as import("./exercises").Plan<"phrases">;

const track = (path: string, kind: Track["kind"] = "audio"): Track => ({ path, kind, size: 1, name: path, relDir: "" });
const paths = Array.from({ length: 43 }, (_, i) => String(i));
const hit = { index: 0, path: "1", text: "How about it?", start: 2, end: 4 };

describe("cross-track listening", () => {
  it("prefers other sources and skips unplayable or duplicate paths", () => {
    expect(searchPaths(plan, [track("a"), track("b", "video"), track("c", "unsupported"), track("b")], "a")).toEqual(["b", "a"]);
  });
  it("stays within the native limit and searches the last partial batch", async () => {
    const progress = vi.fn();
    const search = vi.fn(async (batch: string[], query: string) => batch.includes(hit.path) && query === "about" ? [hit] : []);
    expect(await findPhrases(plan, paths, " about ", search, new AbortController().signal, progress)).toEqual([hit]);
    expect(search.mock.calls.map(([batch]) => batch.length)).toEqual([20, 20, 3]);
    expect(progress.mock.calls.flat()).toEqual([20, 40, 43]);
  });
  it("discards results arriving after the dialog closed or the query changed", async () => {
    const controller = new AbortController();
    const search = vi.fn(async () => { controller.abort(); return [hit]; });
    expect(await findPhrases(plan, paths, "about", search, controller.signal, vi.fn())).toEqual([]);
    expect(search).toHaveBeenCalledTimes(1);
  });
  it("does not scan a library for an empty or oversize query", async () => {
    const search = vi.fn();
    for (const q of [" ", "a".repeat(121)]) expect(await findPhrases(plan, paths, q, search, new AbortController().signal, vi.fn())).toEqual([]);
    expect(search).not.toHaveBeenCalled();
  });
});
