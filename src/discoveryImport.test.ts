import { afterEach, describe, expect, it, vi } from "vitest";
import { createImportSlice } from "./importSlice";
import { api, type CatalogPlugin, type PluginInfo, type Resolved } from "./lib/api";
import { linkAction } from "./lib/imports";
import type { AppState } from "./store";

const feed = "https://radio.example.org/series/708";
const url = feed + "#episode=1";
const other = feed + "#episode=2";

function library() {
  let state = {} as AppState;
  const get = () => state;
  const set = (patch: Partial<AppState>) => { state = { ...state, ...patch }; };
  set(createImportSlice(set, get, () => {}));
  set({ plugins: [{ id: "podcast", importers: ["Podcast"], problem: null }] as PluginInfo[], discoveryOpen: true });
  return get;
}

afterEach(() => vi.restoreAllMocks());

describe("Library to link import", () => {
  it("opens and queues a standalone movie without any installed plugin", async () => {
    const get = library();
    get().setPlugins([]);
    const movie = "https://cdn.example.org/lesson.mp4";
    vi.spyOn(api.imports, "route").mockResolvedValue("direct");
    const resolve = vi.spyOn(api.imports, "resolve").mockResolvedValue({
      title: "lesson", folder: "", plugin: "", via: "", subtitles: [],
      duration: null, uploader: null, language: null,
    });
    const suggest = vi.spyOn(api.plugins, "suggest");
    const start = vi.spyOn(api.imports, "start").mockResolvedValue();
    expect(await linkAction(movie)).toBe("direct");
    await get().openImport(movie, { language: "ja" });
    expect(resolve).toHaveBeenCalledWith(movie, undefined);
    expect(start).not.toHaveBeenCalled();
    expect(suggest).not.toHaveBeenCalled();
    get().startImport(null, "", null);
    expect(start).toHaveBeenCalledWith(movie, "lesson", null, "", null, undefined);
    expect(get().discoveryOpen).toBe(false);
    vi.spyOn(api.imports, "clipboard").mockResolvedValue(movie);
    await get().pasteLink();
    expect(resolve).toHaveBeenCalledTimes(2);
  });

  it("honors any matching importer or its disabled state and leaves ordinary sites external", async () => {
    const site = "https://training.example.org/lesson";
    const route = vi.spyOn(api.imports, "route").mockResolvedValue("plugin");
    const suggest = vi.spyOn(api.plugins, "suggest").mockResolvedValue(null);
    expect(await linkAction(site)).toBe("plugin");
    route.mockResolvedValue("disabled");
    expect(await linkAction(site)).toBe("disabled");
    expect(suggest).not.toHaveBeenCalled();
    route.mockResolvedValue("unknown");
    expect(await linkAction(site)).toBe("external");
    suggest.mockResolvedValue({ id: "another-importer" } as CatalogPlugin);
    expect(await linkAction(site)).toBe("suggest");
  });

  it("keeps the verified feed through an optional installation and retries only on request", async () => {
    const get = library();
    get().setPlugins([]);
    vi.spyOn(api.imports, "route").mockResolvedValue("unknown");
    const suggest = vi.spyOn(api.plugins, "suggest").mockResolvedValue({ id: "podcast" } as CatalogPlugin);
    const install = vi.spyOn(api.plugins, "installListed").mockResolvedValue([]);
    const resolve = vi.spyOn(api.imports, "resolve").mockRejectedValueOnce("missing")
      .mockResolvedValue({ title: "episode", chosen: url } as Resolved);
    expect(await linkAction(feed, feed)).toBe("suggest");
    await get().openImport(url, { feed, language: "ja" });
    expect(suggest).toHaveBeenLastCalledWith(url, feed);
    expect(get().linkImport?.error).toBeNull();
    expect(get().linkImport?.suggestion?.id).toBe("podcast");
    expect(install).not.toHaveBeenCalled();
    await get().installSuggested();
    expect(install).toHaveBeenCalledWith("podcast");
    expect(resolve).toHaveBeenLastCalledWith(url, feed);
    expect(get().linkImport?.library?.language).toBe("ja");
    expect(get().linkImport?.resolved?.title).toBe("episode");
  });

  it("preserves the verified feed when switching episodes, and only downloads on confirmation", async () => {
    const get = library();
    const resolve = vi.spyOn(api.imports, "resolve").mockImplementation(async (link) =>
      ({ title: "Episode", subtitles: [], chosen: link }) as unknown as Resolved);
    const start = vi.spyOn(api.imports, "start").mockResolvedValue();
    await get().openImport(url, { feed, language: "ja" });
    expect(resolve).toHaveBeenCalledWith(url, feed);
    await get().pickChoice(other);
    expect(resolve).toHaveBeenCalledWith(other, feed);
    expect(get().linkImport?.library?.language).toBe("ja");
    expect(start).not.toHaveBeenCalled();
    get().startImport("ja", "Podcast", null);
    expect(start).toHaveBeenCalledWith(other, "Episode", "ja", "Podcast", null, feed);
    expect(get().discoveryOpen).toBe(false);
  });

  it("drops the feed override on manual URL entry and goes back to Library after cancellation", async () => {
    const get = library();
    const resolve = vi.spyOn(api.imports, "resolve").mockResolvedValue({ title: "Episode" } as Resolved);
    await get().openImport(url, { feed, language: "ja" });
    await get().resolveImport("https://example.org/other.mp3");
    expect(resolve).toHaveBeenLastCalledWith("https://example.org/other.mp3", undefined);
    expect(get().linkImport?.library).toBeUndefined();
    get().closeImport();
    expect(get().discoveryOpen).toBe(true);
    expect(get().linkImport).toBeNull();
  });
});
