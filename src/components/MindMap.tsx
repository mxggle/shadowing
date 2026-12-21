import { useMemo, useRef, useState, type PointerEvent } from "react";
import type { Sentence, Summary, SummaryNode } from "../lib/api";
import { t } from "../lib/i18n";
import { folded as foldedAtFirst, nodeId, onPlayingPath, playingPath, timeOf } from "../lib/mindmap";
import { formatTime } from "../lib/time";
import { useApp } from "../store";

/**
 * The summary as a mind map, left to right: the headline, then the plugin's branches. The lines
 * between them are drawn by CSS (`.mindmap` in index.css), so text wraps freely. A branch plays
 * from where it starts; the one playing and those above it are lit. Big maps open folded below
 * the second level; drag the background to move around.
 */
export function MindMap({ summary, sentences }: { summary: Summary; sentences: Sentence[] }) {
  // As a string: a new array every 30th of a second would redraw the map each time.
  const playingId = useApp((s) => nodeId(playingPath(summary.outline, sentences, s.time) ?? []));
  const playing = useMemo(() => (playingId ? playingId.split(".").map(Number) : null), [playingId]);
  const [folded, setFolded] = useState(() => foldedAtFirst(summary.outline));
  const toggle = (id: string) =>
    setFolded((f) => {
      const next = new Set(f);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const pan = usePan();

  return (
    <div
      ref={pan.ref}
      onPointerDown={pan.down}
      className="mindmap scrollbar-none min-h-0 flex-1 cursor-grab overflow-auto overscroll-contain active:cursor-grabbing"
      role="tree"
      aria-label={t("思维导图")}
    >
      <div className="inline-flex min-h-full min-w-full items-center px-10 py-8">
        <div className="max-w-[240px] shrink-0 rounded-[10px] border border-line-strong bg-raised px-3.5 py-2 font-heading text-[15px] leading-snug font-semibold">
          {summary.title}
        </div>
        {summary.outline.length > 0 && <Branches nodes={summary.outline} path={[]} sentences={sentences} playing={playing} folded={folded} toggle={toggle} />}
      </div>
    </div>
  );
}

interface BranchProps {
  sentences: Sentence[];
  playing: number[] | null;
  folded: Set<string>;
  toggle: (id: string) => void;
}

function Branches({ nodes, path, ...rest }: BranchProps & { nodes: SummaryNode[]; path: number[] }) {
  return (
    <ul className="mm-children" role="group">
      {nodes.map((node, i) => (
        <Branch key={i} node={node} path={[...path, i]} {...rest} />
      ))}
    </ul>
  );
}

function Branch({ node, path, sentences, playing, folded, toggle }: BranchProps & { node: SummaryNode; path: number[] }) {
  const { playSentence } = useApp.getState();
  const id = nodeId(path);
  const children = node.children ?? [];
  const open = children.length > 0 && !folded.has(id);
  const lit = onPlayingPath(path, playing);
  const here = lit && playing?.length === path.length;
  const time = timeOf(node, sentences);
  const top = path.length === 1;
  const look = top
    ? `rounded-[8px] px-3 py-1.5 text-[13.5px] font-medium ${lit ? "bg-raised text-fg shadow-[0_0_0_1px_var(--line-strong)]" : "tint text-fg"}`
    : `rounded-[6px] px-2 py-1 text-[13px] ${here ? "bg-hover text-fg" : lit ? "text-fg" : "text-fg/80"}`;

  return (
    <li className="mm-item" role="treeitem" aria-expanded={children.length ? open : undefined} aria-current={here || undefined}>
      <span className="group relative flex items-center">
        <button
          disabled={time === null}
          onClick={() => node.at !== undefined && playSentence(node.at)}
          title={time === null ? undefined : `${formatTime(time)} · ${t("从这里播放")}`}
          className={`max-w-[260px] text-left leading-snug transition-colors duration-150 enabled:cursor-pointer enabled:hover:bg-hover ${look}`}
        >
          {node.text}
        </button>
        {children.length > 0 && (
          <button
            onClick={() => toggle(id)}
            title={open ? t("收起") : t("展开")}
            aria-label={open ? t("收起") : t("展开")}
            className={`tabular absolute top-1/2 -right-[27px] z-10 flex h-[18px] min-w-[18px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-line-strong bg-paper px-1 font-mono text-[10.5px] text-muted transition-opacity duration-150 hover:text-fg ${
              open ? "opacity-0 group-hover:opacity-100 focus-visible:opacity-100" : ""
            }`}
          >
            {open ? "−" : children.length}
          </button>
        )}
      </span>
      {open && <Branches nodes={children} path={path} sentences={sentences} playing={playing} folded={folded} toggle={toggle} />}
    </li>
  );
}

/** Drag the background to scroll the map (a click on a branch still plays it). */
function usePan() {
  const ref = useRef<HTMLDivElement>(null);
  return useMemo(
    () => ({
      ref,
      down(e: PointerEvent<HTMLDivElement>) {
        const box = ref.current;
        if (!box || e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
        const from = { x: e.clientX, y: e.clientY, left: box.scrollLeft, top: box.scrollTop };
        const move = (m: globalThis.PointerEvent) => {
          box.scrollLeft = from.left - (m.clientX - from.x);
          box.scrollTop = from.top - (m.clientY - from.y);
        };
        const up = () => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      },
    }),
    [],
  );
}
