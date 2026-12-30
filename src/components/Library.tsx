import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, ChevronRight, ChevronsDownUp, ChevronsUpDown, Film, FolderOpen, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { isFinished } from "../audio/logic";
import type { FolderListing, Progress, Track } from "../lib/api";
import { t } from "../lib/i18n";
import { placeDownloads } from "../lib/imports";
import { isWindows, shortcut } from "../lib/platform";
import { useApp } from "../store";
import { AddMenu } from "./AddMenu";
import { DiscoveryButton } from "./DiscoveryButton";
import { FolderSwitcher } from "./FolderSwitcher";
import { PhraseButton, SceneButton } from "./ExerciseEntries";
import { BookShelfRow } from "./Book";
import { DownloadRow } from "./ImportLink";
import { Button, IconButton } from "./ui";

/** Left edge of the sidebar's top bar: room for the Mac's window buttons, which sit over it; Windows has its own title bar above. */
const BAR_START = isWindows ? "pl-3" : "pl-20";

/** Counts and rare tools of the sidebar: only while the pointer (or the keyboard) is on it. */
const onHover = "opacity-0 transition-opacity duration-150 group-hover/shelf:opacity-100 focus-visible:opacity-100";

/** Shows or hides the sidebar; lives in the sidebar header while open and in the top bar once it is closed. */
export function ShelfToggle() {
  const open = useApp((s) => s.shelfOpen);
  const toggle = useApp((s) => s.toggleShelf);
  const key = shortcut("⌘B");
  return (
    <IconButton title={open ? t("收起左侧列表 ({key})", { key }) : t("展开左侧列表 ({key})", { key })} aria-expanded={open} onClick={toggle}>
      {open ? <PanelLeftClose /> : <PanelLeftOpen />}
    </IconButton>
  );
}

export function Library() {
  const folder = useApp((s) => s.folder);
  return folder ? <FolderView folder={folder} /> : <NoFolder />;
}

/** While practising on the sample before any folder is open. */
function NoFolder() {
  const chooseFolder = useApp((s) => s.chooseFolder);
  return (
    <aside className="flex h-full min-h-0 flex-col border-r border-line bg-shelf">
      <div data-tauri-drag-region className={`flex h-[52px] shrink-0 items-center justify-end pr-2.5 ${BAR_START}`}>
        <ShelfToggle />
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-start gap-3 overflow-y-auto px-5 pt-3">
        <DiscoveryButton />
        <p className="text-[13px] leading-relaxed text-muted">
          {t("你的音频会列在这里。")}
          <br />
          {t("选一个放着 mp3、m4a 的文件夹。")}
        </p>
        <Button onClick={() => void chooseFolder()}>
          <FolderOpen size={15} strokeWidth={1.8} /> {t("打开文件夹")}
        </Button>
      </div>
      <SceneButton />
      <PhraseButton />
      <BookShelfRow />
    </aside>
  );
}

function FolderView({ folder }: { folder: FolderListing }) {
  const downloads = useApp((s) => s.downloads);

  const groups = useMemo(() => {
    const map = new Map<string, Track[]>();
    for (const track of folder.tracks) {
      const list = map.get(track.relDir) ?? [];
      list.push(track);
      map.set(track.relDir, list);
    }
    // Links being downloaded show in the group they land in (a new one for a new folder).
    return placeDownloads([...map.entries()], downloads);
  }, [folder, downloads]);

  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const named = groups.filter((g) => g.dir);
  const allCollapsed = named.length > 0 && named.every((g) => collapsed.has(g.dir));
  const toggle = (dir: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (!next.delete(dir)) next.add(dir);
      return next;
    });

  return (
    <aside className="group/shelf flex h-full min-h-0 flex-col border-r border-line bg-shelf">
      <div data-tauri-drag-region className={`flex h-[52px] shrink-0 items-center justify-end gap-0.5 pr-2.5 ${BAR_START}`}>
        {/* Now and then: shown while the pointer is over the sidebar, on the left so it leaves no gap. */}
        {named.length > 0 && (
          <IconButton
            className={onHover}
            title={allCollapsed ? t("展开全部") : t("折叠全部")}
            onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(named.map((g) => g.dir)))}
          >
            {allCollapsed ? <ChevronsUpDown /> : <ChevronsDownUp />}
          </IconButton>
        )}
        <ShelfToggle />
        <AddMenu />
      </div>

      <div className="mx-2.5 mb-2 border-b border-line pb-2"><DiscoveryButton /></div>
      <div className="flex items-center justify-between gap-2 pr-5 pb-1 pl-3.5">
        <FolderSwitcher folder={folder} />
        <span className={`tabular shrink-0 font-mono text-[11px] text-faint ${onHover}`}>{folder.tracks.length}</span>
      </div>

      <div className="scrollbar-none min-h-0 flex-1 overflow-y-auto pb-6 [mask-image:linear-gradient(to_bottom,black_calc(100%-24px),transparent)]">
        {folder.tracks.length === 0 && downloads.length === 0 && (
          <div className="px-5 pt-2 text-[13px] leading-relaxed text-muted">
            {t("这个文件夹里没有可播放的音频。")}
            <div className="mt-1 text-[12px] text-faint">{t("支持 mp3、m4a、wav、flac 等格式，子文件夹也会扫描。")}</div>
          </div>
        )}
        {groups.map(({ dir, tracks, downloads }) => {
          const open = !collapsed.has(dir);
          return (
            <section key={dir}>
              {dir && (
                <button
                  onClick={() => toggle(dir)}
                  aria-expanded={open}
                  title={dir}
                  className="sticky top-0 z-10 flex w-full items-center gap-1 bg-shelf pt-4 pr-5 pb-1.5 pl-3.5 text-left text-[12px] font-medium text-faint transition-colors hover:text-muted"
                >
                  <ChevronRight size={12} strokeWidth={2.2} className={`shrink-0 transition-transform duration-200 ease-snappy ${open ? "rotate-90" : ""}`} />
                  <span className="min-w-0 flex-1 truncate">{dir}</span>
                  {tracks.length > 0 && <span className={`tabular shrink-0 font-mono text-[11px] font-normal ${onHover}`}>{tracks.length}</span>}
                </button>
              )}
              {/* 0fr ↔ 1fr animates the group open/closed without measuring heights. */}
              <div
                inert={!open}
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-snappy ${
                  open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="min-h-0 overflow-hidden">
                  {tracks.map((track) => (
                    <TrackRow key={track.path} track={track} />
                  ))}
                  {downloads.map((d) => (
                    <DownloadRow key={d.id} download={d} />
                  ))}
                </div>
              </div>
            </section>
          );
        })}
      </div>
      <SceneButton />
      <PhraseButton />
      <BookShelfRow />
    </aside>
  );
}

function TrackRow({ track }: { track: Track }) {
  const active = useApp((s) => s.current?.path === track.path);
  const playing = useApp((s) => active && s.playing);
  const progress = useApp((s) => s.progress[track.path]);
  // With 句子本 in the main area, that row is the selected one; this stays bold with its bars.
  const bookOpen = useApp((s) => s.bookOpen);
  const selectTrack = useApp((s) => s.selectTrack);
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [active]);

  return (
    <button
      ref={ref}
      onClick={() => selectTrack(track)}
      aria-current={active || undefined}
      title={track.name}
      className={`mx-2.5 my-px flex h-[30px] w-[calc(100%-1.25rem)] items-center gap-2 rounded-[8px] pr-2.5 pl-2.5 text-left text-[13px] transition-[background-color,box-shadow,color] duration-150 ${
        active ? `font-medium text-fg ${bookOpen ? "hover:bg-hover active:bg-press" : "bg-press"}` : "text-fg/80 hover:bg-hover hover:text-fg active:bg-press"
      }`}
    >
      <TrackName track={track} />
      {track.kind === "video" && (
        <span title={t("视频")} className="shrink-0 text-faint">
          <Film size={13} strokeWidth={1.75} aria-label={t("视频")} />
        </span>
      )}
      {track.kind === "unsupported" ? (
        <span title={t("这个视频放不了")} className="shrink-0 text-faint">
          <AlertCircle size={13} strokeWidth={2} aria-label={t("这个视频放不了")} />
        </span>
      ) : active ? (
        <NowPlayingBars paused={!playing} />
      ) : (
        <ProgressMark progress={progress} />
      )}
    </button>
  );
}

/** A video that can't play shows its extension too (a folder may hold the same video as mp4 and webm). */
function TrackName({ track }: { track: Track }) {
  if (track.kind !== "unsupported") return <span className="min-w-0 flex-1 truncate">{track.name}</span>;
  const ext = track.path.slice(track.path.lastIndexOf("."));
  return (
    <span className="min-w-0 flex-1 truncate text-faint">
      {track.name}
      {ext}
    </span>
  );
}

function NowPlayingBars({ paused }: { paused: boolean }) {
  return (
    <span className="eq mr-0.5 shrink-0 animate-fade text-fg" data-paused={paused || undefined} aria-label={paused ? t("已暂停") : t("正在播放")}>
      <span />
      <span />
      <span />
    </span>
  );
}

/** Small ring that fills as you listen; a check once finished. */
function ProgressMark({ progress }: { progress: Progress | undefined }) {
  if (!progress || progress.duration <= 0 || progress.position < 1) return null;
  if (isFinished(progress)) {
    return (
      <span title={t("已听完")} className="shrink-0 text-faint">
        <Check size={13} strokeWidth={2.4} />
      </span>
    );
  }
  const ratio = progress.position / progress.duration;
  // A pie rather than a ring: at this size a filled wedge reads at a glance.
  const r = 5.5;
  const angle = ratio * 2 * Math.PI;
  const x = (7 + r * Math.sin(angle)).toFixed(2);
  const y = (7 - r * Math.cos(angle)).toFixed(2);
  const wedge = `M7 7V1.5A${r} ${r} 0 ${angle > Math.PI ? 1 : 0} 1 ${x} ${y}Z`;
  const heard = t("已听 {percent}%", { percent: Math.round(ratio * 100) });
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" className="shrink-0 text-faint" aria-label={heard}>
      <title>{heard}</title>
      <circle cx="7" cy="7" r="6.25" fill="none" stroke="currentColor" strokeOpacity={0.45} strokeWidth="1.25" />
      <path d={wedge} fill="currentColor" fillOpacity={0.75} />
    </svg>
  );
}
