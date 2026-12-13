// 请开发者喝杯咖啡: the quiet button in the top bar, the card at the bottom of the welcome screen,
// 学习记录, settings (版本) and 新功能, and the place the sheet is drawn. Nothing here opens by
// itself; the sheet is loaded only when someone opens it.
import { Coffee, ExternalLink, QrCode } from "lucide-react";
import { lazy, Suspense } from "react";
import { api } from "../lib/api";
import { t } from "../lib/i18n";
import { SUPPORT } from "../lib/support";
import { useApp } from "../store";
import { Button, IconButton } from "./ui";

const SupportSheet = lazy(() => import("./SupportSheet"));

/** Opens Buy Me a Coffee in the browser (the link is fixed in Rust). */
export const openBuyMeACoffee = () => void api.support.open().catch(() => {});

/** Coffee cup in the top bar, beside 学习记录. */
export function SupportButton() {
  const open = useApp((s) => !!s.support);
  const title = t(SUPPORT.title);
  return (
    <IconButton title={title} aria-label={title} aria-haspopup="dialog" active={open} onClick={() => useApp.getState().setSupport({ wechat: false })}>
      <Coffee />
    </IconButton>
  );
}

/** Buy Me a Coffee straight from the card, and the WeChat code one click away. */
export function SupportCard({ className = "" }: { className?: string }) {
  const title = t(SUPPORT.title);
  return (
    <section aria-label={title} className={`w-full rounded-[12px] px-4 py-3.5 shadow-[inset_0_0_0_1px_var(--line-strong)] ${className}`}>
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-fill text-muted">
          <Coffee size={16} strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] font-medium text-fg">{title}</h3>
          <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{t(SUPPORT.cardSubtitle)}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button className="flex-1" onClick={openBuyMeACoffee}>
          <Coffee size={14} strokeWidth={1.75} />
          Buy Me a Coffee
          <ExternalLink size={12} strokeWidth={1.75} className="text-muted" />
        </Button>
        <Button aria-haspopup="dialog" onClick={() => useApp.getState().setSupport({ wechat: true })}>
          <QrCode size={14} strokeWidth={1.75} />
          {t(SUPPORT.wechatAction)}
        </Button>
      </div>
    </section>
  );
}

/** Where the sheet appears once opened; its code is fetched the first time. */
export function SupportSheetHost() {
  const support = useApp((s) => s.support);
  if (!support) return null;
  return (
    <Suspense fallback={null}>
      <SupportSheet wechat={support.wechat} />
    </Suspense>
  );
}
