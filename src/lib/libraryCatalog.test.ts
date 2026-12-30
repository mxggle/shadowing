import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";
import { libraryKey, parseSource } from "./discovery";
import { catalog as bundled } from "./discoveryCatalog";
import { catalogKey, createLibraryCatalog } from "./libraryCatalog";

const day = 86_400_000;
const item = {
  kind: "feed", title: "Radio", language: "ja",
  url: "https://radio.example.org/show/feed.xml", appleId: "1300",
};
const body = { version: 1, sources: [item] };
const fresh = { text: JSON.stringify(body), etag: '"abc"' };
const same = { text: null, etag: null };
let disk: Map<string, string>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-01T08:00:00Z"));
  disk = new Map([[libraryKey, JSON.stringify([{ ...item, title: "My show", language: "en" }])]]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => disk.get(key) ?? null,
    setItem: (key: string, text: string) => disk.set(key, text),
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Library catalog synchronization", () => {
  it("starts offline, replaces the entire directory and restores it without changing bookmarks", async () => {
    const saved = disk.get(libraryKey);
    const request = vi.spyOn(api.discovery, "catalog").mockResolvedValue(fresh);
    const library = createLibraryCatalog();
    expect(library.store.getState().sources).toBe(bundled);
    expect(request).not.toHaveBeenCalled();
    await library.refresh();
    expect(request).toHaveBeenCalledWith(null, false);
    const reopened = createLibraryCatalog();
    const { sources } = reopened.store.getState();
    expect(sources).toEqual([item]);
    expect(parseSource("https://podcasts.apple.com/podcast/id1300", "en", sources)).toBe(sources[0]);
    await reopened.refresh();
    expect(request).toHaveBeenCalledTimes(1);
    expect(disk.get(libraryKey)).toBe(saved);
  });

  it("checks immediately on open and every 24 hours while open, and stops on close", async () => {
    const request = vi.spyOn(api.discovery, "catalog").mockResolvedValueOnce(fresh).mockResolvedValue(same);
    const library = createLibraryCatalog();
    const close = library.watch();
    expect(request).toHaveBeenCalledTimes(1);
    expect(library.store.getState().status).toBe("checking");
    await vi.advanceTimersByTimeAsync(day - 1);
    expect(request).toHaveBeenCalledTimes(1);
    const first = library.store.getState().sources;
    await vi.advanceTimersByTimeAsync(1);
    expect(request).toHaveBeenLastCalledWith(fresh.etag, false);
    expect(library.store.getState().sources).toBe(first);
    close();
    await vi.advanceTimersByTimeAsync(day * 3);
    expect(request).toHaveBeenCalledTimes(2);
    const stop = library.watch();
    expect(request).toHaveBeenCalledTimes(3);
    stop();
  });

  it("allows manual checks before expiry and advances time on 304 without discarding the tag", async () => {
    const request = vi.spyOn(api.discovery, "catalog").mockResolvedValueOnce(fresh).mockResolvedValue(same);
    const library = createLibraryCatalog();
    await library.refresh(true);
    expect(library.store.getState().status).toBe("updated");
    vi.advanceTimersByTime(day / 2);
    await library.refresh(true);
    expect(request).toHaveBeenLastCalledWith(fresh.etag, true);
    expect(library.store.getState().status).toBe("current");
    expect(createLibraryCatalog().store.getState()).toMatchObject({ checkedAt: Date.now(), etag: fresh.etag });
    vi.advanceTimersByTime(day / 2);
    await library.refresh();
    expect(request).toHaveBeenCalledTimes(2);
    request.mockResolvedValue({ text: fresh.text, etag: null });
    await library.refresh(true);
    expect(createLibraryCatalog().store.getState().etag).toBeNull();
  });

  it("does not run overlapping requests on double click, Strict Mode remount or close and reopen", async () => {
    const request = vi.spyOn(api.discovery, "catalog").mockResolvedValue(fresh);
    const library = createLibraryCatalog();
    library.watch()();
    const stop = library.watch();
    await library.refresh(true);
    expect(request).toHaveBeenCalledTimes(1);
    expect(library.store.getState().sources).toEqual([item]);
    stop();
  });

  it("keeps the last good data, validator and timestamp on invalid or interrupted updates", async () => {
    const request = vi.spyOn(api.discovery, "catalog").mockResolvedValueOnce(fresh);
    const library = createLibraryCatalog();
    await library.refresh();
    const persisted = disk.get(catalogKey);
    const { checkedAt, sources } = library.store.getState();
    vi.advanceTimersByTime(day);
    for (const text of ["<html>", "{", JSON.stringify({ ...body, version: 2 }),
      JSON.stringify({ ...body, sources: [] }), JSON.stringify({ ...body, sources: [item, item] }),
      JSON.stringify({ ...body, sources: [item, { ...item, url: "file:///local" }] }),
      fresh.text.padEnd(1024 * 1024 + 1)]) {
      request.mockResolvedValueOnce({ text, etag: '"bad"' });
      await library.refresh(true);
      expect(library.store.getState()).toMatchObject({ status: "failed", checkedAt, etag: fresh.etag, sources });
      expect(disk.get(catalogKey)).toBe(persisted);
    }
    request.mockRejectedValueOnce(new Error("timeout"));
    await library.refresh(true);
    expect(disk.get(catalogKey)).toBe(persisted);
    expect(createLibraryCatalog().store.getState().sources).toEqual([item]);
  });

  it("backs off after an offline check and retries while the dialog stays open", async () => {
    const request = vi.spyOn(api.discovery, "catalog").mockRejectedValueOnce(new Error("offline")).mockResolvedValue(fresh);
    const library = createLibraryCatalog();
    const stop = library.watch();
    await vi.advanceTimersByTimeAsync(60_000);
    await library.refresh();
    expect(request).toHaveBeenCalledTimes(1);
    expect(library.store.getState()).toMatchObject({ status: "offline", checkedAt: 0 });
    expect(library.store.getState().sources).toBe(bundled);
    await vi.advanceTimersByTimeAsync(14 * 60_000);
    expect(library.store.getState().sources).toEqual([item]);
    stop();
  });

  it("ignores a corrupt cache and an unsolicited 304, then accepts a manual retry", async () => {
    disk.set(catalogKey, JSON.stringify({ data: { ...body, sources: [] }, checkedAt: Date.now(), etag: '"bad"' }));
    const request = vi.spyOn(api.discovery, "catalog").mockResolvedValueOnce(same).mockResolvedValueOnce(fresh);
    const library = createLibraryCatalog();
    await library.refresh();
    expect(request).toHaveBeenCalledWith(null, false);
    expect(library.store.getState().sources).toBe(bundled);
    await library.refresh(true);
    expect(library.store.getState().sources).toEqual([item]);
  });

  it("shows a valid update in memory even when the cache cannot be written", async () => {
    disk.set(catalogKey, "broken");
    vi.stubGlobal("localStorage", { ...localStorage, setItem: () => { throw new Error("quota"); } });
    vi.spyOn(api.discovery, "catalog").mockResolvedValue(fresh);
    const library = createLibraryCatalog();
    expect(library.store.getState().sources).toBe(bundled);
    await library.refresh(true);
    expect(library.store.getState()).toMatchObject({ status: "unsaved", sources: [item] });
    expect(disk.get(catalogKey)).toBe("broken");
  });
});
