import { afterEach, describe, expect, it, vi } from "vitest";
import type { AudioEngine } from "./audio/engine";
import { createGuideSlice } from "./guideSlice";
import { createImportSlice } from "./importSlice";
import { api, type Guide } from "./lib/api";
import type { AppState } from "./store";

function setup(guide: Partial<Guide> = {}, saved: string | null = null) {
  let state = {} as AppState;
  const get = () => state;
  const set = (patch: Partial<AppState>) => { state = { ...state, ...patch }; };
  vi.stubGlobal("localStorage", { getItem: () => saved });
  vi.spyOn(api, "saveGuide").mockResolvedValue();
  set(createGuideSlice(set, get, {} as AudioEngine));
  set(createImportSlice(set, get, () => {}));
  set({ guide: { ...state.guide, welcomed: true, seenVersion: "0.35.1", ...guide } });
  state.queueLibraryTour();
  return get;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Library tour", () => {
  it("reaches people who acknowledged a patch and remembers the tour independently", () => {
    const app = setup({ tips: ["paceShorter"] });
    expect(app().libraryTour).toBe("pending");
    expect(api.saveGuide).not.toHaveBeenCalled();
    app().startLibraryTour();
    expect(app().libraryTour).toBe("library");
    expect(app().guide.seenVersion).toBe("0.35.1");
    expect(app().guide.tips).toContain("paceShorter");
    app().setDiscoveryOpen(true);
    expect(app().libraryTour).toBe("source");
    app().setDiscoveryOpen(false);
    expect(app().libraryTour).toBeNull();
    expect(api.saveGuide).toHaveBeenCalledExactlyOnceWith(app().guide);
    const nextLaunch = setup(app().guide);
    expect(nextLaunch().libraryTour).toBeNull();
  });

  it("allows replay after a skip and stops when the form opens", () => {
    const app = setup();
    app().startLibraryTour();
    app().endLibraryTour();
    app().setDiscoveryOpen(true);
    expect(app().libraryTour).toBeNull();
    app().setDiscoveryOpen(false);
    app().startLibraryTour();
    app().setDiscoveryOpen(true);
    expect(app().libraryTour).toBe("source");
    app().endLibraryTour();
    expect(app().discoveryOpen).toBe(true);
    expect(app().libraryTour).toBeNull();
    expect(api.saveGuide).toHaveBeenCalledTimes(1);
  });

  it("leaves onboarding, existing collections and unreadable storage alone", () => {
    expect(setup({ welcomed: false })().libraryTour).toBeNull();
    const saved = [{ kind: "site", url: "https://example.org/", title: "Example", language: "ja" }];
    expect(setup({}, JSON.stringify(saved))().libraryTour).toBeNull();
    expect(setup({}, "{")().libraryTour).toBeNull();
    expect(api.saveGuide).not.toHaveBeenCalled();
  });
});
