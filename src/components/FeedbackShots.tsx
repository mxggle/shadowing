import { getCurrentWebview } from "@tauri-apps/api/webview";
import { ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { t } from "../lib/i18n";
import { shortcut } from "../lib/platform";
import { isImage, MAX_SHOTS } from "../lib/screenshots";
import { useApp } from "../store";

const add = (images: Blob[]) => void useApp.getState().addFeedbackShots(images);

/** Images on the clipboard of a paste event (text pastes are left alone). */
function pastedImages(e: ClipboardEvent): File[] {
  const items = [...(e.clipboardData?.items ?? [])];
  return items.flatMap((i) => (i.kind === "file" && i.type.startsWith("image/") ? [i.getAsFile()].filter((f): f is File => !!f) : []));
}

/**
 * While the feedback window is open: ⌘V with an image on the clipboard and files dropped on the
 * window add screenshots. Drops arrive as Tauri's drag-drop event (the WebView never sees the files on
 * Mac and Windows); Rust reads only the paths of its own last drop. True while something is dragged over.
 */
export function useShotInput(open: boolean): boolean {
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const files = pastedImages(e);
      if (!files.length) return;
      e.preventDefault();
      add(files);
    };
    // In the browser mock the WebView gets the files itself.
    const onDragOver = (e: DragEvent) => {
      if (![...(e.dataTransfer?.types ?? [])].includes("Files")) return;
      e.preventDefault();
      setOver(true);
    };
    const onDragLeave = (e: DragEvent) => !e.relatedTarget && setOver(false);
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      setOver(false);
      add([...(e.dataTransfer?.files ?? [])].filter((f) => isImage(f.name, f.type)));
    };
    window.addEventListener("paste", onPaste);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    let off: (() => void) | undefined;
    let gone = false;
    // Not there in the browser mock, where the drop events above do the work.
    const webview = (() => {
      try {
        return getCurrentWebview();
      } catch {
        return null;
      }
    })();
    webview
      ?.onDragDropEvent(async ({ payload: p }) => {
        if (p.type === "enter") setOver(p.paths.some((path) => isImage(path)));
        else if (p.type === "leave") setOver(false);
        else if (p.type === "drop") {
          setOver(false);
          const paths = p.paths.filter((path) => isImage(path)).slice(0, MAX_SHOTS);
          const read = await Promise.all(paths.map((path) => api.feedback.dropped(path).then((b) => new Blob([b]), () => null)));
          add(read.filter((b): b is Blob => !!b));
        }
      })
      .then((f) => (gone ? f() : (off = f)), () => {});
    return () => {
      gone = true;
      off?.();
      setOver(false);
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [open]);
  return over;
}

/** The screenshots in the draft, each with ✕, and a tile to pick more. */
export function Shots({ disabled }: { disabled: boolean }) {
  const shots = useApp((s) => s.feedbackDraft.shots);
  const note = useApp((s) => s.feedbackShotNote);
  const remove = useApp((s) => s.removeFeedbackShot);
  const pending = useApp((s) => s.feedbackShotsPending);
  const picker = useRef<HTMLInputElement>(null);

  return (
    <div className="mt-4">
      <div className="flex flex-wrap gap-2">
        {shots.map((s, i) => (
          <div key={s.id} className="group relative h-16 w-24 overflow-hidden rounded-[8px] border border-line bg-fill">
            <img src={`data:${s.type};base64,${s.data}`} alt={t("截图 {n}", { n: i + 1 })} className="size-full object-cover" />
            {!disabled && (
              <button
                type="button"
                title={t("移除")}
                aria-label={t("移除")}
                onClick={() => remove(s.id)}
                className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-black/60 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100"
              >
                <X size={12} />
              </button>
            )}
          </div>
        ))}
        {Array.from({ length: pending }, (_, i) => (
          <div key={`pending-${i}`} className="grid h-16 w-24 place-items-center rounded-[8px] border border-line bg-fill text-[11px] text-muted">
            {t("处理中…")}
          </div>
        ))}
        {shots.length + pending < MAX_SHOTS && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => picker.current?.click()}
            className="flex h-16 w-24 flex-col items-center justify-center gap-1 rounded-[8px] border border-dashed border-line text-[11px] text-muted transition-colors duration-150 hover:bg-fill hover:text-fg disabled:opacity-50"
          >
            <ImagePlus size={16} />
            {t("添加截图")}
          </button>
        )}
      </div>
      <input
        ref={picker}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          add([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      <p className={`mt-1.5 text-[12px] leading-relaxed ${note ? "text-danger" : "text-muted"}`}>
        {note ?? t("可以直接粘贴（{key}）或拖进来，最多 {n} 张。", { key: shortcut("⌘V"), n: MAX_SHOTS })}
      </p>
    </div>
  );
}
