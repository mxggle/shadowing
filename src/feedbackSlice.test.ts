import { beforeEach, describe, expect, it, vi } from "vitest";

// A plain stand-in for api.feedback.send (Tauri's invoke rejects with a string).
let reply: () => Promise<void> = () => Promise.resolve();
const sent: unknown[] = [];
vi.mock("./lib/api", () => ({ api: { feedback: { send: (feedback: unknown) => (sent.push(feedback), reply()) } } }));

// Shrinking needs a canvas: here each image is "ready" when the test says so.
let finish: Array<() => void> = [];
vi.mock("./lib/screenshots", async (real) => ({
  ...(await real<typeof import("./lib/screenshots")>()),
  prepare: (blob: Blob) =>
    new Promise((r) => finish.push(() => r(blob.size ? { id: String(finish.length), type: "image/png", data: "iVBORw0KGgo" } : null))),
}));

const { createFeedbackSlice } = await import("./feedbackSlice");
type Slice = ReturnType<typeof createFeedbackSlice>;

/** The slice on its own, with the other sheets' flags it closes. */
function store() {
  let state = {} as Slice & Record<string, unknown>;
  const set = (patch: object) => void (state = { ...state, ...patch });
  state = { ...createFeedbackSlice(set as never, (() => state) as never), settingsOpen: true };
  return () => state;
}

describe("feedbackSlice", () => {
  beforeEach(() => {
    sent.length = 0;
    reply = () => Promise.resolve();
  });

  it("opens over settings and keeps the draft when closed", () => {
    const get = store();
    get().setFeedbackOpen(true);
    expect(get()).toMatchObject({ feedbackOpen: true, settingsOpen: false });
    get().editFeedback({ message: "录音没声音" });
    get().setFeedbackOpen(false);
    expect(get().feedbackDraft.message).toBe("录音没声音");
  });

  it("sends what was written, ignores edits meanwhile, and starts empty after", async () => {
    let done = () => {};
    reply = () => new Promise<void>((r) => (done = r));
    const get = store();
    get().editFeedback({ message: "录音没声音", contact: "me@example.com" });
    const sending = get().sendFeedback();
    get().editFeedback({ message: "改了" });
    expect(get().feedbackDraft.message).toBe("录音没声音");
    done();
    await sending;
    expect(sent).toEqual([{ kind: "feedback", message: "录音没声音", contact: "me@example.com", diagnostics: true, shots: [] }]);
    expect(get().feedbackSend.state).toBe("sent");
    await get().sendFeedback();
    expect(sent).toHaveLength(1);
    get().setFeedbackOpen(false);
    expect(get().feedbackDraft.message).toBe("");
  });

  it("keeps the draft and the reason when sending fails", async () => {
    reply = () => Promise.reject("发送失败，请检查网络后再试");
    const get = store();
    get().editFeedback({ message: "想要导出" });
    await get().sendFeedback();
    expect(get().feedbackSend).toEqual({ state: "failed", message: "发送失败，请检查网络后再试" });
    expect(get().feedbackDraft.message).toBe("想要导出");
    get().editFeedback({ message: "想要导出到 Anki" });
    expect(get().feedbackSend.state).toBe("idle");
  });

  it("sends nothing empty", async () => {
    const get = store();
    get().editFeedback({ message: "  \n" });
    await get().sendFeedback();
    expect(sent).toHaveLength(0);
  });

  it("waits for screenshots being prepared, and keeps at most three", async () => {
    finish = [];
    const get = store();
    get().editFeedback({ message: "菜单是透明的" });
    const adding = get().addFeedbackShots([new Blob(["a"]), new Blob(["b"])]);
    expect(get().feedbackShotsPending).toBe(2);
    await get().sendFeedback();
    expect(sent).toEqual([]);
    finish.forEach((f) => f());
    await adding;
    expect(get().feedbackShotsPending).toBe(0);
    expect(get().feedbackDraft.shots).toHaveLength(2);
    finish = [];
    const more = get().addFeedbackShots([new Blob(["c"]), new Blob(["d"])]);
    finish.forEach((f) => f());
    await more;
    expect(get().feedbackDraft.shots).toHaveLength(3);
    expect(get().feedbackShotNote).toBe("最多 3 张截图");
    await get().sendFeedback();
    expect(sent).toHaveLength(1);
  });

  it("says when an image can't be read", async () => {
    finish = [];
    const get = store();
    const adding = get().addFeedbackShots([new Blob([])]);
    finish.forEach((f) => f());
    await adding;
    expect(get().feedbackDraft.shots).toEqual([]);
    expect(get().feedbackShotNote).toContain("打不开");
  });
});
