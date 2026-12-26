import { AlertCircle, ChevronRight, X } from "lucide-react";
import { t } from "../lib/i18n";
import { pathParts } from "../lib/paths";
import { formatDuration } from "../lib/practice";
import { useApp } from "../store";
import { IconButton } from "./ui";

/**
 * The top bar's left: folder › subfolder › the track's name, on one line. The name isn't repeated in
 * large type over the sentences: it's read once when the track is picked, the sentences all the time.
 * When it's tight the folders give way first. How long the track has been practised is in the name's
 * tooltip (and in 学习记录).
 */
export function TrackTitle() {
  const folderName = useApp((s) => s.folder?.name);
  const current = useApp((s) => s.current);
  const busy = useApp((s) => !!s.rec || !!s.live || !!s.drill);
  const onSample = useApp((s) => !!s.current && s.current.path === s.sample?.path);
  // 句子本 takes the main area over, and the name: its sentences come from any track.
  const book = useApp((s) => s.bookOpen);
  const ms = useApp((s) => s.trackMs);
  const folders = book ? [] : current?.scene ? [t("英语情景对话")] : onSample ? [t("示例")] : [folderName, ...(current?.relDir ? pathParts(current.relDir) : [])].filter(Boolean);
  const name = book ? t("句子本") : current?.name;
  const practised = !book && ms >= 60_000 ? `\n${t("已练")} ${formatDuration(ms)}` : "";
  return (
    // pointer-events-none: drags on the text still reach the bar's drag region.
    <div className="pointer-events-none flex min-w-0 flex-1 items-center gap-1 pr-4 text-[12px] text-faint">
      <span className={`flex min-w-0 items-center gap-1 ${name ? "max-w-[40%] shrink-0" : ""}`}>
        {folders.map((p, i) => (
          <span key={i} className="flex min-w-0 items-center gap-1">
            {i > 0 && <ChevronRight size={12} strokeWidth={2} className="shrink-0 opacity-60" />}
            <span className="truncate">{p}</span>
          </span>
        ))}
      </span>
      {name && (
        <>
          {folders.length > 0 && <ChevronRight size={12} strokeWidth={2} className="shrink-0 opacity-60" />}
          {/* Takes the pointer for its tooltip, so it's a drag region of its own. */}
          <h1 data-tauri-drag-region className="pointer-events-auto min-w-0 truncate text-[13px] font-medium text-fg" title={name + practised}>
            {name}
          </h1>
          {current?.scene && !book && !folderName && (
            <IconButton className="pointer-events-auto" disabled={busy} title={t("返回欢迎页")} onClick={useApp.getState().closeScene}>
              <X />
            </IconButton>
          )}
        </>
      )}
    </div>
  );
}

/** What went wrong with the track, over what you're practising. `bare`: in a column of its own, without the page's width and margins. */
export function TrackError({ bare = false }: { bare?: boolean }) {
  const error = useApp((s) => s.error);
  if (!error) return null;
  return (
    <div className={`shrink-0 animate-fade-in pt-1 pb-2 ${bare ? "" : "mx-auto w-full max-w-[760px] px-10"}`}>
      <p className="flex w-fit max-w-full items-start gap-1.5 rounded-[8px] bg-danger-soft px-3 py-1.5 text-[13px] text-danger">
        <AlertCircle size={15} className="mt-0.5 shrink-0" />
        <span className="min-w-0 break-words">{error}</span>
      </p>
    </div>
  );
}
