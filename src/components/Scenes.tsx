import { CalendarClock, ChevronRight, Coffee, MessagesSquare, TrainFront, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "../lib/i18n";
import { usePracticePlugin } from "../lib/practicePlugins";
import { useApp } from "../store";
import { IconButton, TextLink } from "./ui";

/** Opening a scene changes the track, never the selected folder. */
export function SceneButton({ welcome = false }: { welcome?: boolean }) {
  const enabled = usePracticePlugin("scenes");
  const [open, setOpen] = useState(false);
  const busy = useApp((s) => !!s.rec || !!s.live || !!s.drill || !!s.dialoguePath);
  const active = useApp((s) => !!s.current?.scene && !s.bookOpen);
  const count = useApp((s) => s.scenes.length);
  if (!enabled) return null;
  return (
    <>
      {welcome ? (
        <TextLink className="mt-3 flex items-center gap-1.5" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <MessagesSquare size={14} />{t("英语情景对话")}
        </TextLink>
      ) : (
        <div className="shrink-0 border-t border-line px-2.5 py-2">
          <button
            disabled={busy}
            aria-haspopup="dialog"
            onClick={() => setOpen(true)}
            className={`flex h-[30px] w-full items-center gap-2 rounded-[8px] px-2.5 text-left text-[13px] transition-colors disabled:opacity-35 ${active ? "bg-press font-medium text-fg" : "text-fg/80 hover:bg-hover hover:text-fg"}`}
          >
            <MessagesSquare size={14} strokeWidth={1.9} className="shrink-0" />
            <span className="min-w-0 flex-1 truncate">{t("英语情景对话")}</span>
            {count > 0 && <span className="tabular text-[11px] text-faint">{count}</span>}
          </button>
        </div>
      )}
      {open && <ScenePicker close={() => setOpen(false)} />}
    </>
  );
}

function sceneInfo(name: string) {
  if (name.startsWith("01 ")) return { Icon: Coffee, description: t("点咖啡，换一种奶") };
  if (name.startsWith("02 ")) return { Icon: CalendarClock, description: t("和朋友改约午饭时间") };
  if (name.startsWith("03 ")) return { Icon: TrainFront, description: t("问清去机场的站台和车票") };
  return { Icon: MessagesSquare, description: "" };
}

function ScenePicker({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const dialogue = usePracticePlugin("dialogue");
  const scenes = useApp((s) => s.scenes);
  const busy = useApp((s) => !!s.rec || !!s.live || !!s.drill || !!s.dialoguePath);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="scene-title" onCancel={close}
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
      className="m-auto w-[min(432px,92vw)] max-w-none overflow-hidden rounded-[16px] bg-raised text-fg shadow-lift backdrop:bg-black/25 dark:backdrop:bg-black/50">
      <div className="flex max-h-[86vh] animate-pop-in flex-col">
        <header className="flex shrink-0 items-center gap-2 px-5 pt-4">
          <h2 id="scene-title" className="font-heading text-[16px] font-semibold">{t("英语情景对话")}</h2>
          <IconButton className="ml-auto" title={t("关闭")} onClick={close}><X /></IconButton>
        </header>
        <p className="px-5 pt-1 pb-2 text-[13px] leading-relaxed text-muted">
          {dialogue
            ? t("选一段对话，点「{practice}」里的「{dialogue}」，选 A 或 B 接话。", { practice: t("跟读"), dialogue: t("接话对练") })
            : t("选一段对话，按空格播放，或点「{practice}」逐句练习。", { practice: t("跟读") })}
        </p>
        <div className="overflow-y-auto px-3 pb-3">
          {scenes.length === 0 && <p role="alert" className="px-2 py-3 text-[13px] text-danger">{t("没有找到内置对话音频和字幕。")}</p>}
          {scenes.map((track) => {
            const { Icon, description } = sceneInfo(track.name);
            return (
              <button key={track.path} disabled={busy}
                className="flex w-full items-center gap-3 rounded-[10px] px-2 py-2.5 text-left hover:bg-hover active:bg-press disabled:opacity-35"
                onClick={() => {
                  const app = useApp.getState();
                  if (app.rec || app.live || app.drill || app.dialoguePath) return;
                  close();
                  app.setBookOpen(false);
                  app.open(track, false);
                }}>
                <span className="tint grid size-9 shrink-0 place-items-center rounded-[10px]"><Icon size={17} strokeWidth={1.75} /></span>
                <span className="min-w-0 grow">
                  <span className="block truncate text-[14px] font-medium" lang="en">{track.name}</span>
                  <span className="block text-[12px] text-muted">{description}</span>
                </span>
                <ChevronRight size={14} className="shrink-0 text-faint" />
              </button>
            );
          })}
        </div>
      </div>
    </dialog>
  );
}
