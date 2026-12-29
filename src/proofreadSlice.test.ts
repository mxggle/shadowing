import { afterEach, expect, it, vi } from "vitest";
import { api, type Suggestion } from "./lib/api";
import type { AppState } from "./store";
import { createProofreadSlice } from "./proofreadSlice";

vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn() }));
afterEach(() => vi.restoreAllMocks());

function makeStore() {
  let state = { current: { path: "lesson" } } as AppState;
  const get = () => state;
  const set = (patch: Partial<AppState>) => { state = { ...state, ...patch }; };
  set(createProofreadSlice(set, get));
  get().openProofread();
  const start = vi.spyOn(api.proofread, "start").mockResolvedValue([]);
  const cancel = vi.spyOn(api.proofread, "cancel").mockResolvedValue();
  return { get, start, cancel };
}

it("a cancelled request cannot overwrite a new one for the same recording", async () => {
  const { get, start, cancel } = makeStore();
  let finish!: (s: Suggestion[]) => void;
  start.mockReturnValueOnce(new Promise<Suggestion[]>((resolve) => { finish = resolve; }));
  const first = get().startProofread();
  await get().startProofread();
  expect(start).toHaveBeenCalledTimes(1);
  get().cancelProofread();
  expect(cancel).toHaveBeenCalledOnce();
  expect(get().proofread).toBeNull();
  get().openProofread();
  start.mockRejectedValueOnce("temporary");
  await get().startProofread();
  finish([]);
  await first;
  expect(get().proofread).toMatchObject({ state: "failed", message: "temporary" });
  await get().startProofread();
  expect(get().proofread?.state).toBe("done");
});

it("closing during an edit save prevents sending the old transcript", async () => {
  const { get, start } = makeStore();
  get().editing = {} as AppState["editing"];
  get().saveEdit = vi.fn().mockResolvedValue(undefined);
  const pending = get().startProofread();
  get().closeProofread();
  await pending;
  expect(start).not.toHaveBeenCalled();
});
