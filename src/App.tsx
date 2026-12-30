import { lazy, Suspense, useEffect, useLayoutEffect } from "react";
import { AnkiHelpDialog } from "./components/AnkiHelp";
import { FeedbackDialog } from "./components/Feedback";
import { AiWizard } from "./components/guide/AiWizard";
import { AskCard } from "./components/guide/AskCard";
import { Hint } from "./components/guide/Hint";
import { ImportDialog } from "./components/ImportLink";
import { Welcome } from "./components/guide/Welcome";
import { Library, ShelfToggle } from "./components/Library";
import { PlayerBar } from "./components/PlayerBar";
import { PracticeDialog } from "./components/Practice";
import { PracticeButton } from "./components/PracticeGoal";
import { SettingsButton, SettingsDialog } from "./components/settings/Settings";
import { ShortcutHelp } from "./components/ShortcutHelp";
import { Stage } from "./components/Stage";
import { SupportButton, SupportSheetHost } from "./components/SupportEntry";
import { TrackTitle } from "./components/TrackTitle";
import { UpdateNotice } from "./components/UpdateNotice";
import { WhatsNewDialog } from "./components/WhatsNew";
import { fillNodes } from "./components/ui";
import { useMediaKeys } from "./hooks/useMediaKeys";
import { useAnnotations } from "./hooks/useAnnotations";
import { useTranslations } from "./hooks/useTranslations";
import { usePracticePing } from "./hooks/usePracticePing";
import { useShortcuts } from "./hooks/useShortcuts";
import { api, isTauri } from "./lib/api";
import { t } from "./lib/i18n";
import { isWindows } from "./lib/platform";
import { useApp } from "./store";

/** The top bar's left edge once the sidebar is closed: room for the Mac's window buttons; Windows has its own title bar above. */
const BAR_START_CLOSED = isWindows ? "pl-3" : "pl-[84px]";

const Discovery = lazy(() => import("./components/Discovery"));
let booted = false; // StrictMode runs effects twice in dev

/** Everything is drawn again in the new language when it changes (text is looked up while drawing). */
export default function App() {
  const lang = useApp((s) => s.lang);
  const appearance = useApp((s) => s.settings.appearance);
  useLayoutEffect(() => {
    document.documentElement.dataset.appearance = appearance;
  }, [appearance]);
  const discovery = useApp((s) => s.discoveryOpen);
  return (
    <>
      <Shell key={lang} />
      {discovery && <Suspense fallback={null}><Discovery key={lang} /></Suspense>}
    </>
  );
}

function Shell() {
  const ready = useApp((s) => s.ready);
  const folder = useApp((s) => s.folder);
  const practicing = useApp((s) => s.practicing || !!s.current?.scene);
  const shelfOpen = useApp((s) => s.shelfOpen);
  useShortcuts();
  useMediaKeys();
  usePracticePing();
  useAnnotations();
  useTranslations();

  useEffect(() => {
    if (!isTauri() || booted) return;
    booted = true;
    void useApp
      .getState()
      .init()
      .then(api.smokeMode)
      .then(async (smoke) => {
        if (smoke) (await import("./dev/smoke")).runSmoke();
        else useApp.getState().watchUpdates();
      });
  }, []);

  if (!isTauri()) {
    return <Centered>{fillNodes(t("请用 {command} 在桌面应用中打开。"), { command: <code>npm run app</code> })}</Centered>;
  }
  if (!ready) return null;
  if (!folder && !practicing) {
    return (
      <>
        <Welcome />
        <SettingsDialog />
        <AiWizard />
        <ImportDialog />
        <WhatsNewDialog />
        <FeedbackDialog />
        <SupportSheetHost />
        <UpdateNotice />
      </>
    );
  }

  return (
    <div
      className="flex h-full"
      // Buttons don't take focus on click, so Space/arrows stay global shortcuts.
      onMouseDown={(e) => (e.target as HTMLElement).closest("button") && e.preventDefault()}
    >
      {/* Width animates between 0 and the sidebar width; the sidebar keeps its size and is clipped. */}
      <div
        inert={!shelfOpen}
        className={`shrink-0 overflow-hidden transition-[width] duration-200 ease-snappy ${shelfOpen ? "w-[248px]" : "w-0"}`}
      >
        <div className="h-full w-[248px]">
          <Library />
        </div>
      </div>
      <main className="flex min-w-0 flex-1 flex-col">
        <div
          data-tauri-drag-region
          className={`flex h-[52px] shrink-0 items-center gap-0.5 pr-3 transition-[padding] duration-200 ease-snappy ${
            shelfOpen ? "pl-6" : BAR_START_CLOSED
          }`}
        >
          {!shelfOpen && (
            <>
              <ShelfToggle />
              <span className="w-2" />
            </>
          )}
          <TrackTitle />
          <SupportButton />
          <PracticeButton />
          <ShortcutHelp />
          <SettingsButton />
        </div>
        <Stage />
        <Hint />
        <PlayerBar />
      </main>
      <SettingsDialog />
      <PracticeDialog />
      <AiWizard />
      <ImportDialog />
      <WhatsNewDialog />
      <FeedbackDialog />
      <AnkiHelpDialog />
      <SupportSheetHost />
      <UpdateNotice />
      <AskCard />
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div data-tauri-drag-region className="flex h-full items-center justify-center p-8">
      {children}
    </div>
  );
}
