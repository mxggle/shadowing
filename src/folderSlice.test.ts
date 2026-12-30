import { afterEach, describe, expect, it, vi } from "vitest";
import { createBookSlice } from "./bookSlice";
import { createFolderSlice } from "./folderSlice";
import type { Track } from "./lib/api";
import { newEntry } from "./lib/book";
import type { AppState } from "./store";

const audio: Track = { path: "/a.mp3", name: "A", kind: "audio", size: 100, relDir: "" };
const video: Track = { ...audio, path: "/b.mp4", name: "B", kind: "video" };
const line = { start: 1, end: 2, text: "One" };
const entry = newEntry({ audio: video.path, ...line }, "2026-12-30", "saved");

function setup() {
  let state = {} as AppState;
  const get = () => state;
  const set = (patch: Partial<AppState>) => { state = { ...state, ...patch }; };
  const open = vi.fn((track: Track) => set({ current: track, transcript: null }));
  const toggleSentenceLoop = vi.fn();
  set({
    ...createFolderSlice(set, get, vi.fn()),
    ...createBookSlice(set, get),
    book: [entry], bookOpen: true, bookAt: entry.id, summaryOpen: true,
    folder: { root: "/", name: "Tracks", tracks: [audio, video] },
    current: audio, scenes: [], open, toggleSentenceLoop,
  });
  return { get, set, open, toggleSentenceLoop };
}

afterEach(() => vi.unstubAllGlobals());

describe("selecting media while reviewing", () => {
  it.each([audio, video])("reveals $name even when it was already playing", (track) => {
    const { get, open } = setup();
    get().selectTrack(track);
    expect(get()).toMatchObject({ current: track, bookOpen: false, bookAt: null, summaryOpen: false, book: [entry] });
    expect(open).toHaveBeenCalledWith(track, true);
  });

  it("can show a folder without a last track or resume one paused", () => {
    const { get, open } = setup();
    get().selectTrack(null, false);
    expect(get()).toMatchObject({ bookOpen: false, bookAt: null, summaryOpen: false });
    expect(open).not.toHaveBeenCalled();
    get().selectTrack(video, false);
    expect(open).toHaveBeenCalledWith(video, false);
  });

  it("keeps the book for internal playback and cancels its pending loop on a manual pick", () => {
    const { get, set, open, toggleSentenceLoop } = setup();
    const timeout = vi.fn();
    vi.stubGlobal("window", { setTimeout: timeout });
    get().reviewEntry(entry.id);
    expect(open).toHaveBeenCalledWith(video, false);
    expect(get()).toMatchObject({ bookOpen: true, bookAt: entry.id });
    expect(timeout).toHaveBeenCalledOnce();
    get().selectTrack(video);
    set({ transcript: { source: "sidecar", origin: "b.srt", sentences: [line] } });
    timeout.mock.calls[0][0]();
    expect(toggleSentenceLoop).not.toHaveBeenCalled();
    expect(get().bookOpen).toBe(false);
  });
});
