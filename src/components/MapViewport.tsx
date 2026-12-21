import { Maximize, Minus, Plus } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { t } from "../lib/i18n";
import { centerMap, maxScale, minScale, zoomAt, type View } from "../lib/mapView";
import { IconButton } from "./ui";

/** Keep the controls fixed and move the whole tree, including its connectors, as one layer. */
export function MapViewport({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const tree = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, scale: 1 });
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const moved = useRef(false);
  const autoFit = useRef(true);

  function center(fit: boolean) {
    const box = frame.current!;
    const map = tree.current!;
    autoFit.current = fit;
    setView(centerMap(box.clientWidth, box.clientHeight, map.offsetWidth, map.offsetHeight, fit));
  }

  function zoom(factor: number, clientX?: number, clientY?: number) {
    const rect = frame.current!.getBoundingClientRect();
    const x = clientX === undefined ? rect.width / 2 : clientX - rect.left;
    const y = clientY === undefined ? rect.height / 2 : clientY - rect.top;
    autoFit.current = false;
    setView((v) => zoomAt(v, v.scale * factor, x, y));
  }

  useLayoutEffect(() => {
    const box = frame.current!;
    center(true);
    const observer = new ResizeObserver(() => {
      if (autoFit.current) center(true);
    });
    observer.observe(box);
    observer.observe(tree.current!);

    // Chromium delivers trackpad pinches as ctrl+wheel. WKWebView uses gesture events.
    let pinch = 0;
    function wheel(e: WheelEvent) {
      e.preventDefault();
      if (pinch || !e.deltaY) return;
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? box.clientHeight : 1);
      zoom(Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.002)), e.clientX, e.clientY);
    }
    function gesture(event: Event) {
      event.preventDefault();
      const e = event as MouseEvent & { scale: number };
      if (event.type === "gestureend") pinch = 0;
      else if (e.scale > 0) {
        if (pinch) zoom(e.scale / pinch, e.clientX, e.clientY);
        pinch = e.scale;
      }
    }
    const types = ["gesturestart", "gesturechange", "gestureend"];
    box.addEventListener("wheel", wheel, { passive: false });
    for (const type of types) box.addEventListener(type, gesture, { passive: false });
    return () => {
      observer.disconnect();
      box.removeEventListener("wheel", wheel);
      for (const type of types) box.removeEventListener(type, gesture);
    };
  }, []);

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={frame}
        className="absolute inset-0 touch-none cursor-grab overflow-clip active:cursor-grabbing"
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return;
          moved.current = false;
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          // Capture on the original target so a stationary click still activates its button.
          (e.target as Element).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const from = drag.current;
          if (!from || from.id !== e.pointerId) return;
          const dx = e.clientX - from.x;
          const dy = e.clientY - from.y;
          if (!moved.current && Math.hypot(dx, dy) < 4) return;
          moved.current = true;
          autoFit.current = false;
          from.x = e.clientX;
          from.y = e.clientY;
          setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
        }}
        onLostPointerCapture={() => { drag.current = null; }}
        onClickCapture={(e) => {
          if (moved.current && e.detail > 0) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        <div
          ref={tree}
          role="tree"
          aria-label={t("思维导图")}
          className="mindmap flex w-max origin-top-left items-center px-10 py-14"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        >
          {children}
        </div>
      </div>
      <div className="absolute right-4 bottom-3 flex items-center gap-0.5 rounded-[10px] border border-line bg-paper p-1 shadow-sm">
        <IconButton title={t("缩小")} aria-label={t("缩小")} disabled={view.scale <= minScale} onClick={() => zoom(1 / 1.2)}><Minus /></IconButton>
        <IconButton className="tabular w-14 text-[12px]" title={t("恢复原始大小并居中")} onClick={() => center(false)}>
          {Math.round(view.scale * 100)}%
        </IconButton>
        <IconButton title={t("放大")} aria-label={t("放大")} disabled={view.scale >= maxScale} onClick={() => zoom(1.2)}><Plus /></IconButton>
        <span className="mx-1 h-4 w-px bg-line" />
        <IconButton title={t("显示全图")} aria-label={t("显示全图")} onClick={() => center(true)}><Maximize /></IconButton>
      </div>
    </div>
  );
}
