import { ArrowRight } from "lucide-react";
import { useId, useRef, type ReactNode } from "react";
import { useDismiss } from "../../hooks/useDismiss";
import { t } from "../../lib/i18n";
import { useApp } from "../../store";
import { Button } from "../ui";

/** Keep each pointer beside its real button, including inside the modal library. */
export function LibraryCoach({ step, show, onNext, children }: {
  step: "library" | "source"; show: boolean; onNext(): void; children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const end = useApp((s) => s.endLibraryTour);
  useDismiss(show, end, root);
  const first = step === "library";
  const welcome = useApp((s) => first && !s.folder && !s.current?.scene);
  const position = welcome ? "top-1/2 left-full ml-3 w-60 -translate-y-1/2" : first ? "top-full mt-3 left-0 w-full" : "top-full mt-3 right-0 w-64";
  const pointer = welcome ? "top-1/2 -left-1.5 -translate-y-1/2" : first ? "left-6 -top-1.5" : "right-10 -top-1.5";
  return (
    <div ref={root} className={`relative shrink-0 ${first ? "w-full" : ""}`} role={show ? "group" : undefined} aria-describedby={show ? id : undefined}>
      {children}
      {show && <>
        <span aria-hidden className="library-pointer pointer-events-none absolute -inset-[3px] rounded-[11px] border-2 border-ink/70" />
        <div className={`absolute z-20 animate-fade rounded-xl bg-raised p-3.5 text-left text-fg shadow-lift ${position}`}>
          <span aria-hidden className={`absolute size-3 rotate-45 bg-raised ${pointer}`} />
          <div id={id} role="status">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
              <span aria-hidden className={`h-1 w-4 rounded-full ${first ? "bg-ink" : "bg-track"}`} />
              <span aria-hidden className={`mr-1 h-1 w-4 rounded-full ${first ? "bg-track" : "bg-ink"}`} />
              {t("第 {step} 步，共 2 步", { step: first ? 1 : 2 })}
            </div>
            <h3 className="mt-2 text-[14px] font-semibold">{first ? t("收藏自己的素材来源") : t("粘贴公开链接")}</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">
              {first ? t("在素材库里按语言找素材，也能添加常听的播客和视频。") : t("支持播客、YouTube 和学习网站。保存后，在「我添加的」里就能找到。")}
            </p>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-1">
            <button type="button" className="h-8 px-1 text-[12px] text-muted hover:text-fg" onClick={end}>{t("跳过")}</button>
            <Button primary onClick={onNext}>{first ? t("打开素材库") : t("填写链接")}<ArrowRight size={14} aria-hidden /></Button>
          </div>
        </div>
      </>}
    </div>
  );
}
