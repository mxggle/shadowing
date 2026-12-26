import { describe, expect, it, vi } from "vitest";
import { createBookSlice } from "../bookSlice";
import { createGuideSlice } from "../guideSlice";
import type { AppState } from "../store";
import type { AudioEngine } from "../audio/engine";
import type { Track } from "./api";
import { newEntry } from "./book";

const lesson: Track = { path: "/samples/scenes/01.mp3", kind: "audio", name: "Coffee", size: 1000, scene: true, relDir: "" };

describe("unlisted candidate scenes", () => {
  it("reads the three real scripts for the mock without changing the existing sample", async () => {
    vi.stubGlobal("location", { search: "" });
    try {
      const { scenes, sampleTranscripts, samples } = await import("../dev/mockSamples");
      const scripts = new Map(sampleTranscripts);
      expect(scenes).toHaveLength(3);
      expect(scripts.has(samples.en.path)).toBe(true);
      for (const scene of scenes) {
        const lines = scripts.get(scene.path)!.sentences;
        expect(lines).toHaveLength(6);
        expect(lines.every((line) => line.text && line.end > line.start)).toBe(true);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("opens a saved scene line in the book with no folder selected", () => {
    const line = { start: 2, end: 3, text: "For here or to go?" };
    const entry = newEntry({ audio: lesson.path, ...line }, "2026-06-01", "line");
    const toggleSentenceLoop = vi.fn();
    let s: AppState;
    const set = (patch: Partial<AppState>) => { s = { ...s, ...patch }; };
    s = {
      ...createBookSlice(set, () => s), scenes: [lesson], book: [entry], folder: null, toggleSentenceLoop,
      open: vi.fn((current) => set({ current, transcript: { source: "sidecar", origin: "01.srt", sentences: [line] } })),
    } as unknown as AppState;
    s.reviewEntry(entry.id);
    expect(s.open).toHaveBeenCalledWith(lesson, false);
    expect(toggleSentenceLoop).toHaveBeenCalledWith(0);
  });

  it("leaves standalone playback without changing the onboarding checklist", () => {
    let s: AppState;
    const engine = { unload: vi.fn() };
    const set = (patch: Partial<AppState>) => { s = { ...s, ...patch }; };
    s = {
      ...createGuideSlice(set, () => s, engine as unknown as AudioEngine), current: lesson, playing: true, folder: null,
      setBookOpen: vi.fn(), cancelTake: vi.fn(), stopTake: vi.fn(), cancelReading: vi.fn(), stopReadingPlayback: vi.fn(), paceReset: vi.fn(),
    } as unknown as AppState;
    s.closeScene();
    expect(engine.unload).toHaveBeenCalledOnce();
    expect(s.current).toBeNull();
    expect(s.playing).toBe(false);
    expect(s.guide.practiced).toBe(false);
  });
});
