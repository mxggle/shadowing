import dialogue from "../../plugins/dialogue/exercise.json";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AudioEngine } from "../audio/engine";
import { createRecordSlice, type Set } from "../recordSlice";
import type { AppState } from "../store";
import { api } from "./api";

vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn() }));
vi.mock("./focus", () => ({ blurField: vi.fn() }));
vi.mock("./api", () => ({ api: { record: {
  begin: vi.fn(async () => "mic"),
  cancel: vi.fn(async () => {}),
  finish: vi.fn(async () => ({ takes: [{ id: "reply", mode: "shadow" }] })),
} } }));

function recorder() {
  const engine = { playRange: vi.fn(), pause: vi.fn(), paused: true };
  const persist = vi.fn();
  let state: AppState;
  const set: Set = (patch) => {
    state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  };
  const get = () => state;
  state = {
    ...createRecordSlice(set, get, engine as unknown as AudioEngine, persist),
    plugins: [{ exercise: dialogue }],
    current: { path: "track", kind: "audio" },
    transcript: { sentences: [{ start: 0, end: 1, text: "Hi" }, { start: 1, end: 3, text: "Hello" }] },
    settings: { recordMode: "listen", recordReplay: true, rate: 1 },
    loop: { a: 1, b: 3 },
    loopSentence: 1,
    paceReset: vi.fn(),
    stopReadingPlayback: vi.fn(),
    drillNext: vi.fn(() => false),
    noteTake: vi.fn(),
    playTake: vi.fn(),
  } as unknown as AppState;
  return { get, engine, persist };
}

describe("dialogue in the recorder", () => {
  beforeEach(() => vi.clearAllMocks());

  it("refuses dialogue without a plugin while core recording remains available", async () => {
    const { get } = recorder();
    get().plugins = [];
    expect(get().openDialogue()).toBe(false);
    await get().startTake(1, { dialogue: true });
    expect(api.record.begin).not.toHaveBeenCalled();
    await get().startTake(1);
    expect(api.record.begin).toHaveBeenCalledOnce();
  });

  it("uses silent dubbing, never auto-replays a reply and leaves regular recordings alone", async () => {
    const { get, engine, persist } = recorder();
    expect(get().openDialogue()).toBe(true);
    expect(get().paceReset).toHaveBeenCalledOnce();
    get().playPartner(0, 1);
    expect(engine.playRange).toHaveBeenCalledWith(0, 1);
    await get().startTake(1, { dialogue: true, again: false });
    expect(api.record.begin).toHaveBeenCalledWith(expect.objectContaining({ mode: "shadow", dub: true, start: 1, end: 3 }));
    expect(get().rec).toMatchObject({ again: false, phase: "speaking" });
    await get().finishTake();
    expect(get().takes.map((take) => take.id)).toEqual(["reply"]);
    expect(get().playTake).not.toHaveBeenCalled();
    expect(persist).not.toHaveBeenCalled();
    get().stopDialogue(true);
    await get().startTake(1);
    expect(api.record.begin).toHaveBeenLastCalledWith(expect.objectContaining({ mode: "listen", dub: false }));
    expect(get().rec).toMatchObject({ again: true, phase: "listening" });
    await get().finishTake();
    expect(get().playTake).toHaveBeenCalledOnce();
  });

  it("cancels while opening the mic and ignores late playback requests", async () => {
    const { get, engine } = recorder();
    get().openDialogue();
    const opening = get().startTake(1, { dialogue: true, again: false });
    get().playPartner(0, 1);
    get().stopDialogue(true);
    await opening;
    get().playPartner(0, 1);
    expect(api.record.cancel).toHaveBeenCalled();
    expect(engine.playRange).not.toHaveBeenCalled();
    expect(get().dialoguePath).toBeNull();
    expect(get().rec).toBeNull();
  });
});
