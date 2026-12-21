// The 请开发者喝杯咖啡 sheet, loaded only when it's first opened (SupportEntry.tsx): Buy Me a Coffee
// first, then the WeChat code, shown straight away in Simplified Chinese and one click away otherwise.
import { ChevronDown, Coffee, ExternalLink, X } from "lucide-react";
import { useEffect } from "react";
import { getLang, t } from "../lib/i18n";
import { SUPPORT, WECHAT_QR, wechatFirst } from "../lib/support";
import { useApp } from "../store";
import { openBuyMeACoffee } from "./SupportEntry";
import { Button, IconButton } from "./ui";

export default function SupportSheet({ wechat }: { wechat: boolean }) {
  const close = () => useApp.getState().setSupport(null);
  const showWechat = wechat || wechatFirst(getLang());

  useEffect(() => {
    // Capture phase: Esc closes the sheet instead of also clearing the loop.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      useApp.getState().setSupport(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  return (
    <div
      className="fixed inset-0 z-30 flex animate-fade justify-center bg-black/25 px-6 pt-[7vh] pb-6 dark:bg-black/50"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="support-title"
        className="flex max-h-full w-full max-w-[440px] animate-pop-in flex-col self-start overflow-hidden rounded-[16px] bg-raised shadow-lift"
      >
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-line pr-2.5 pl-6">
          <h2 id="support-title" className="text-[14px] font-semibold">
            {t(SUPPORT.title)}
          </h2>
          <IconButton title={t("关闭 (Esc)")} onClick={close}>
            <X />
          </IconButton>
        </header>
        <div className="scrollbar-none overflow-y-auto px-6 pt-5 pb-6">
          <p className="text-[13px] leading-relaxed text-muted">{t(SUPPORT.description)}</p>
          <Button primary className="mt-5 h-9 w-full" onClick={openBuyMeACoffee}>
            <Coffee size={15} strokeWidth={1.9} />
            {t(SUPPORT.buyMeACoffee)}
            <ExternalLink size={13} strokeWidth={1.9} className="opacity-70" />
          </Button>
          {showWechat ? (
            <div className="mt-5">
              <div className="flex items-center gap-3 text-[12px] text-faint">
                <span className="h-px flex-1 bg-line" aria-hidden />
                {t(SUPPORT.wechatLabel)}
                <span className="h-px flex-1 bg-line" aria-hidden />
              </div>
              <WechatCode />
            </div>
          ) : (
            <details className="group mt-4 rounded-[10px] shadow-[inset_0_0_0_1px_var(--line)]">
              <summary className="flex h-9 cursor-pointer list-none items-center justify-center gap-1 text-[12px] text-muted transition-colors hover:text-fg [&::-webkit-details-marker]:hidden">
                {t(SUPPORT.wechatLabel)}
                <ChevronDown size={14} className="transition-transform duration-150 group-open:rotate-180" />
              </summary>
              <div className="px-4 pb-4">
                <WechatCode />
              </div>
            </details>
          )}
          <div className="mt-5 flex justify-end">
            <Button onClick={close}>{t(SUPPORT.done)}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The code on white in either theme, so a phone can read it off a dark screen. */
function WechatCode() {
  return (
    <>
      <img
        src={WECHAT_QR}
        alt={t(SUPPORT.qrAlt)}
        width={176}
        height={176}
        draggable={false}
        className="mx-auto mt-3 block size-44 rounded-[10px] bg-white object-contain p-2 shadow-[inset_0_0_0_1px_var(--line)]"
      />
      <p className="mt-3 text-center text-[12px] leading-relaxed text-muted">{t(SUPPORT.scanHint)}</p>
    </>
  );
}
