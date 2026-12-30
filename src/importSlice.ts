import { exercise } from "./lib/exercises";
// Plugins and 从链接导入 part of the single store. The native importer handles
// direct files and calls a matching plugin for other links. Downloads queue up
// here and run one at a time; each shows as a row in the folder group it lands in
// (lib/imports.ts, Library.tsx), and becomes a normal track when it's done.
import { listen } from "@tauri-apps/api/event";
import { api, type CatalogPlugin, type ImportStatus, type PluginInfo, type Resolved, type Settings } from "./lib/api";
import { nextDownload, type Download } from "./lib/imports";
import type { AppState } from "./store";

interface LibraryImport {
  feed?: string;
  language: string;
}

export interface LinkImport {
  library?: LibraryImport;
  /** The link to download: the pasted one, or the episode picked from its list. */
  url: string;
  /** The link as pasted (shown in the field). */
  pasted: string;
  /** Asking the plugin what the link is (the first time it also fetches its tools). */
  resolving: boolean;
  progress: { message: string; done: number; total: number } | null;
  resolved: Resolved | null;
  error: string | null;
  /** No installed plugin takes the link: one from the plugin list that could. */
  suggestion: CatalogPlugin | null;
  /** Installing `suggestion`. */
  installing: boolean;
  /** Only while continuing the link that triggered a new install. */
  justInstalled?: string;
}

export interface ImportState {
  discoveryOpen: boolean;
  setDiscoveryOpen(open: boolean): void;
  plugins: PluginInfo[];
  /** The 从链接导入 sheet, while open. */
  linkImport: LinkImport | null;
  /** Downloads waiting, running (one) or failed, in the order they were asked for. */
  downloads: Download[];
  /** Plugins the first-run guide is installing, one at a time, by id (in the order picked). */
  starter: Record<string, StarterInstall>;
  loadPlugins(): Promise<void>;
  setPlugins(plugins: PluginInfo[]): void;
  /** Opens the sheet; with a link (or one on the clipboard) it is read at once. */
  openImport(url?: string, library?: LibraryImport): Promise<void>;
  resolveImport(url: string, justInstalled?: string, library?: LibraryImport): Promise<void>;
  /** Switches the sheet to another of the things the link names (an episode), keeping the list shown. */
  pickChoice(url: string): Promise<void>;
  /** Installs the plugins picked in the first-run guide, one after another, in the background. */
  installStarter(ids: string[]): Promise<void>;
  /** Installs the suggested plugin, then reads the link with it. */
  installSuggested(): Promise<void>;
  /**
   * Queues the link the sheet read. `folder`: subfolder of the open folder ("" = the folder itself);
   * `video`: the picture too, at most this tall (null: only the sound), remembered for next time.
   */
  startImport(subtitles: string | null, folder: string, video: number | null): void;
  closeImport(): void;
  /** Stops a running download, or drops a waiting or failed one. */
  dropDownload(id: number): void;
  retryDownload(id: number): void;
  /** ⌘V outside a text field: a link on the clipboard opens the sheet. */
  pasteLink(): Promise<void>;
  /** Settings, scrolled to 插件. */
  showPlugins(): void;
  watchImports(): void;
}

export type StarterInstall = { state: "waiting" | "installing" | "done" } | { state: "failed"; message: string };

type Get = () => AppState;
type Set = (patch: Partial<AppState>) => void;

let lastId = 0;

const blank = (url: string): LinkImport => ({
  url,
  pasted: url,
  resolving: false,
  progress: null,
  resolved: null,
  error: null,
  suggestion: null,
  installing: false,
});

export function createImportSlice(set: Set, get: Get, persistSettings: (patch: Partial<Settings>) => void): ImportState {
  const patch = (change: Partial<LinkImport>) => {
    const current = get().linkImport;
    if (current) set({ linkImport: { ...current, ...change } });
  };
  const update = (id: number, change: Partial<Download>) =>
    set({ downloads: get().downloads.map((d) => (d.id === id ? { ...d, ...change } : d)) });
  const remove = (id: number) => set({ downloads: get().downloads.filter((d) => d.id !== id) });
  const running = () => get().downloads.find((d) => d.state === "downloading");

  /** Starts the next waiting download when none is running. */
  const pump = () => {
    const next = nextDownload(get().downloads);
    if (!next) return;
    update(next.id, { state: "downloading", message: "", done: 0, total: 0 });
    api.imports.start(next.url, next.title, next.subtitles, next.folder, next.video, next.libraryFeed).catch((e) => {
      update(next.id, { state: "failed", message: String(e) });
      pump();
    });
  };

  return {
    plugins: [],
    discoveryOpen: false,
    setDiscoveryOpen(discoveryOpen) {
      set({ discoveryOpen, libraryTour: discoveryOpen && get().libraryTour === "library" ? "source" : null });
    },
    linkImport: null,
    downloads: [],
    starter: {},

    async loadPlugins() {
      try {
        const previous = get().plugins;
        const plugins = await api.plugins.list();
        if (get().plugins === previous) get().setPlugins(plugins);
      } catch {
        /* the list is only for showing what's installed */
      }
    },

    setPlugins(plugins) {
      const scenes = exercise(plugins, "scenes");
      if (!scenes && get().current?.scene) get().closeScene();
      if (!exercise(plugins, "dialogue") && get().dialoguePath) get().stopDialogue(true);
      const summary = plugins.some((p) => !p.disabled && !p.problem && p.summarizers?.length);
      set({ plugins, ...(!scenes && { scenes: [] }), ...(!summary && { summaryOpen: false }) });
      if (scenes) {
        void api.sceneTracks().catch(() => []).then((tracks) => {
          if (get().plugins === plugins) set({ scenes: tracks });
        });
      }
    },

    async installStarter(ids) {
      const mark = (id: string, state: StarterInstall) => set({ starter: { ...get().starter, [id]: state } });
      const waiting = () => Object.keys(get().starter).find((id) => get().starter[id].state === "waiting");
      const busy = Object.values(get().starter).some((s) => s.state === "installing");
      // Picked again (going back a step): only what isn't installed or on its way; a failed one is tried again.
      for (const id of ids) if (!["done", "installing"].includes(get().starter[id]?.state ?? "")) mark(id, { state: "waiting" });
      if (busy) return; // the loop running now picks them up
      for (let next = waiting(); next; next = waiting()) {
        mark(next, { state: "installing" });
        try {
          get().setPlugins(await api.plugins.installListed(next));
          mark(next, { state: "done" });
        } catch (e) {
          mark(next, { state: "failed", message: String(e) });
        }
      }
    },

    async openImport(url, library) {
      set({ linkImport: blank(url ?? "") });
      const link = url ?? (await api.imports.clipboard().catch(() => null));
      if (link && get().linkImport) await get().resolveImport(link, undefined, library);
    },

    async resolveImport(url, justInstalled, library) {
      url = url.trim();
      if (!url) return;
      set({ linkImport: { ...blank(url), resolving: true, justInstalled, library } });
      try {
        const resolved = await api.imports.resolve(url, library?.feed);
        // Closed or changed to another link meanwhile: this answer is stale.
        // A show's link: download the episode shown (`chosen`), not whichever is newest by then.
        if (get().linkImport?.url === url) patch({ url: resolved.chosen ?? url, resolving: false, resolved, progress: null });
      } catch (e) {
        if (get().linkImport?.url !== url) return;
        patch({ resolving: false, error: String(e), progress: null });
        // Maybe a plugin in the list takes it: offer to install that one.
        const suggestion = await api.plugins.suggest(url, library?.feed).catch(() => null);
        if (suggestion && get().linkImport?.url === url && !get().linkImport?.resolved) {
          // A missing importer is explained by the installation offer itself.
          patch({ suggestion, error: suggestion.installed ? String(e) : null });
        }
      }
    },

    async pickChoice(url) {
      const link = get().linkImport;
      if (!link || link.url === url) return;
      // The answer so far stays (with its list) while the other one is read.
      set({ linkImport: { ...link, url, resolving: true, progress: null, error: null } });
      try {
        const resolved = await api.imports.resolve(url, link.library?.feed);
        if (get().linkImport?.url === url) patch({ url: resolved.chosen ?? url, resolving: false, resolved, progress: null });
      } catch (e) {
        // Back to the episode still shown, so 下载 gets what the sheet says.
        if (get().linkImport?.url === url) patch({ url: link.url, resolving: false, error: String(e), progress: null });
      }
    },

    async installSuggested() {
      const link = get().linkImport;
      if (!link?.suggestion || link.installing) return;
      patch({ installing: true, error: null });
      try {
        get().setPlugins(await api.plugins.installListed(link.suggestion.id));
      } catch (e) {
        if (get().linkImport?.url === link.url) patch({ installing: false, error: String(e) });
        return;
      }
      if (get().linkImport?.url === link.url) await get().resolveImport(link.pasted, link.suggestion.update ? undefined : link.suggestion.id, link.library);
    },

    startImport(subtitles, folder, video) {
      const link = get().linkImport;
      if (!link?.resolved || link.resolving) return;
      if (link.resolved.videos?.length) persistSettings({ importVideo: video ?? 0 });
      const download: Download = {
        id: ++lastId,
        url: link.url,
        libraryFeed: link.library?.feed,
        title: link.resolved.title,
        subtitles,
        video,
        folder,
        state: "queued",
        message: "",
        done: 0,
        total: 0,
      };
      set({ linkImport: null, discoveryOpen: false, downloads: [...get().downloads, download] });
      pump();
    },

    closeImport() {
      if (get().linkImport?.resolving) void api.imports.cancel("resolve");
      set({ linkImport: null });
    },

    dropDownload(id) {
      // A running one ends with a “cancelled” status, which takes its row away.
      if (running()?.id === id) void api.imports.cancel("download");
      else remove(id);
    },

    retryDownload(id) {
      update(id, { state: "queued", message: "" });
      pump();
    },

    async pasteLink() {
      const url = await api.imports.clipboard().catch(() => null);
      if (url) await get().openImport(url);
    },

    showPlugins() {
      set({ linkImport: null });
      get().setSettingsOpen(true, "plugins");
    },

    watchImports() {
      void listen<ImportStatus>("import:status", ({ payload }) => {
        if (payload.state === "resolving") {
          const { message, done, total } = payload;
          if (get().linkImport?.resolving) patch({ progress: { message, done, total } });
          return;
        }
        const current = running();
        if (!current) return;
        switch (payload.state) {
          case "downloading":
            update(current.id, { message: payload.message, done: payload.done, total: payload.total });
            return;
          case "failed":
            update(current.id, { state: "failed", message: payload.message });
            break;
          case "cancelled":
            remove(current.id);
            break;
          case "done":
            // The row stays until the new track is listed, so nothing blinks out in between.
            update(current.id, { state: "finishing" });
            void get()
              .rescan()
              .finally(() => remove(current.id));
            break;
        }
        pump();
      });
      void get().loadPlugins();
    },
  };
}
