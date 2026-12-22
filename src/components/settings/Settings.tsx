import { Info, Keyboard, Puzzle, Settings as Gear, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t, tk } from "../../lib/i18n";
import { isCmd, shortcut } from "../../lib/platform";
import { useApp, type SettingsTab } from "../../store";
import { IconButton } from "../ui";
import { AboutPage, AiPage, GeneralPage } from "./Pages";
import { PluginsSection } from "./Plugins";
import { ShortcutsSection } from "./Shortcuts";

/** Gear in the top bar; ⌘, (Ctrl+, on Windows) also opens settings, as in every Mac app. */
export function SettingsButton() {
  const open = useApp((s) => s.settingsOpen);
  const setOpen = useApp((s) => s.setSettingsOpen);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isCmd(e) && e.key === ",") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);
  return (
    <IconButton title={t("设置 ({key})", { key: shortcut("⌘,") })} active={open} onClick={() => setOpen(true)}>
      <Gear />
    </IconButton>
  );
}

/** The pages, in the order of the list on the left: everyday things first, about the app last. */
const TABS: { id: SettingsTab; label: string; icon: typeof Gear }[] = [
  { id: "general", label: tk("通用"), icon: SlidersHorizontal },
  { id: "ai", label: tk("AI 功能"), icon: Sparkles },
  { id: "shortcuts", label: tk("快捷键"), icon: Keyboard },
  { id: "plugins", label: tk("插件"), icon: Puzzle },
  { id: "about", label: tk("关于"), icon: Info },
];

/**
 * Settings: a sheet with the pages listed on the left (like System Settings) and one page at a
 * time on the right, so nothing is a long scroll. Opens on the page last shown, or the one asked
 * for (检查设置 → AI 功能, 更多导入方式… → 插件).
 */
export function SettingsDialog() {
  const open = useApp((s) => s.settingsOpen);
  const ready = useApp((s) => !!s.ai);
  const tab = useApp((s) => s.settingsTab);
  const updateReady = useApp((s) => s.update.state === "available");
  const setOpen = useApp((s) => s.setSettingsOpen);
  const body = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const show = (id: SettingsTab) => useApp.setState({ settingsTab: id });

  useEffect(() => {
    if (!open) return;
    // Capture phase: Esc closes the sheet instead of also clearing the loop.
    const onKey = (e: KeyboardEvent) => {
      // Esc while a key is being picked (快捷键) cancels that instead.
      if (e.key !== "Escape" || document.querySelector("[data-key-capture], dialog[open]")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setOpen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, setOpen]);

  // Each page starts at its top.
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
    setScrolled(false);
  }, [tab, open]);

  if (!open || !ready) return null;
  const current = TABS.find((x) => x.id === tab) ?? TABS[0];
  // ↑ ↓ move between the pages while the list has the focus.
  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const i = TABS.indexOf(current) + (e.key === "ArrowDown" ? 1 : -1);
    const next = TABS[(i + TABS.length) % TABS.length];
    show(next.id);
    document.getElementById(`settings-tab-${next.id}`)?.focus();
  };
  return (
    <div
      className="fixed inset-0 z-30 flex animate-fade justify-center bg-black/25 px-6 pt-[7vh] pb-6 dark:bg-black/50"
      onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="flex h-[min(640px,100%)] w-full max-w-[800px] animate-pop-in self-start overflow-hidden rounded-[16px] bg-raised shadow-lift"
      >
        <nav className="flex w-[188px] shrink-0 flex-col border-r border-line bg-fill">
          <h2 id="settings-title" className="flex h-12 shrink-0 items-center px-5 text-[14px] font-semibold">
            {t("设置")}
          </h2>
          <div role="tablist" aria-orientation="vertical" aria-label={t("设置")} className="flex flex-col gap-0.5 px-2.5" onKeyDown={onListKey}>
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                id={`settings-tab-${id}`}
                role="tab"
                aria-selected={id === current.id}
                aria-controls="settings-page"
                tabIndex={id === current.id ? 0 : -1}
                onClick={() => show(id)}
                className={`flex h-8 items-center gap-2.5 rounded-[8px] px-2.5 text-left text-[13px] transition-[background-color,color] duration-150 ${
                  id === current.id ? "bg-press font-medium text-fg" : "text-fg/80 hover:bg-hover hover:text-fg"
                }`}
              >
                <Icon size={15} strokeWidth={1.75} className="shrink-0 opacity-75" />
                <span className="min-w-0 flex-1 truncate">{t(label)}</span>
                {id === "about" && updateReady && <span title={t("有新版本")} className="size-1.5 shrink-0 rounded-full bg-ok" />}
              </button>
            ))}
          </div>
        </nav>
        <div className="flex min-w-0 flex-1 flex-col">
          {/* A hairline once the page scrolls under it, as over the sentence list. */}
          <header className={`flex h-12 shrink-0 items-center justify-between border-b pr-2.5 pl-8 transition-colors duration-200 ${scrolled ? "border-line" : "border-transparent"}`}>
            <h3 className="text-[14px] font-semibold">{t(current.label)}</h3>
            <IconButton title={t("关闭 (Esc)")} onClick={() => setOpen(false)}>
              <X />
            </IconButton>
          </header>
          <div
            ref={body}
            onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 4)}
            id="settings-page"
            role="tabpanel"
            aria-labelledby={`settings-tab-${current.id}`}
            className="@container scrollbar-none min-h-0 flex-1 overflow-y-auto px-7 pt-1 pb-8"
          >
            {current.id === "general" && <GeneralPage />}
            {current.id === "ai" && <AiPage />}
            {current.id === "shortcuts" && <ShortcutsSection />}
            {current.id === "plugins" && <PluginsSection />}
            {current.id === "about" && <AboutPage />}
          </div>
        </div>
      </div>
    </div>
  );
}
