import { createStore } from "zustand/vanilla";
import { api } from "./api";
import type { Source } from "./discovery";
import { catalog as bundled, validateCatalog } from "./discoveryCatalog";

// Personal bookmarks live in shadowing.library.v1. Refreshing or removing an
// official source must never replace a learner's copy.
export const catalogKey = "shadowing.library.catalog.v1";
const day = 24 * 60 * 60 * 1000;
const retry = 15 * 60 * 1000;
const maxBytes = 1024 * 1024;

interface Snapshot {
  sources: Source[];
  etag: string | null;
  checkedAt: number;
}

type Status = "idle" | "checking" | "current" | "updated" | "offline" | "failed" | "unsaved";

function restore(): Snapshot {
  try {
    const text = localStorage.getItem(catalogKey);
    if (text && text.length <= 2 * maxBytes) {
      const { data, etag, checkedAt } = JSON.parse(text);
      const sources = validateCatalog(data);
      return {
        sources,
        etag: typeof etag === "string" && etag.length <= 256 ? etag : null,
        checkedAt: Number.isSafeInteger(checkedAt) && checkedAt > 0 && checkedAt <= Date.now() ? checkedAt : 0,
      };
    }
  } catch {
    // Storage may be disabled, or an older cache may be incomplete.
  }
  return { sources: bundled, etag: null, checkedAt: 0 };
}

/** The same instance is reused across dialog opens, including a slow request
 * that finishes after the user closes the dialog. No network work at import. */
export function createLibraryCatalog() {
  const store = createStore<Snapshot & { status: Status }>(() => ({ ...restore(), status: "idle" }));
  let retryAt = 0;

  function dueIn() {
    const { checkedAt } = store.getState();
    const now = Date.now();
    // A clock correction must not indefinitely suppress checks.
    if (retryAt > now + retry) retryAt = 0;
    return Math.max(0, retryAt - now, checkedAt && checkedAt <= now ? checkedAt + day - now : 0);
  }

  async function refresh(manual = false) {
    const before = store.getState();
    if (before.status === "checking" || (!manual && dueIn() > 0)) return;
    store.setState({ status: "checking" });
    try {
      const { text, etag } = await api.discovery.catalog(before.etag, manual);
      let sources = before.sources;
      if (text === null) {
        if (!before.etag) throw new Error("Unexpected 304");
      } else {
        if (typeof text !== "string" || new TextEncoder().encode(text).length > maxBytes) throw new Error("Invalid catalog size");
        sources = validateCatalog(JSON.parse(text));
      }
      const changed = sources !== before.sources && JSON.stringify(sources) !== JSON.stringify(before.sources);
      const checkedAt = Date.now();
      const tag = text === null ? etag ?? before.etag : etag;
      let status: Status = manual ? (changed ? "updated" : "current") : "idle";
      try {
        // Commit content, validator and timestamp in one write, only after
        // every entry has passed the same validation used in CI.
        localStorage.setItem(catalogKey, JSON.stringify({ data: { version: 1, sources }, checkedAt, etag: tag }));
      } catch {
        status = "unsaved";
      }
      retryAt = 0;
      store.setState({ sources: changed ? sources : before.sources, checkedAt, etag: tag, status });
    } catch {
      // Neither a failed check nor an invalid update can advance the validator.
      retryAt = Date.now() + retry;
      store.setState({ status: manual ? "failed" : "offline" });
    }
  }

  // Check on open, then once per day while Library stays open. Delay retries
  // after errors. A manual refresh can always bypass both waiting periods.
  function watch() {
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      clearTimeout(timer);
      if (store.getState().status === "checking") return;
      const delay = dueIn();
      if (delay > 0) timer = setTimeout(schedule, delay);
      else void refresh();
    }
    const stop = store.subscribe(schedule);
    schedule();
    return () => { stop(); clearTimeout(timer); };
  }

  return { store, watch, refresh };
}
