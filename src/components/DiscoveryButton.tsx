import { LibraryBig } from "lucide-react";
import { useEffect } from "react";
import { t } from "../lib/i18n";
import { useApp } from "../store";
import { LibraryCoach } from "./guide/LibraryCoach";

export function DiscoveryButton() {
  const open = useApp((s) => s.setDiscoveryOpen);
  const recording = useApp((s) => !!(s.rec || s.live));
  const tour = useApp((s) => s.libraryTour);
  const available = useApp((s) => !s.updateNotice && !s.practicing && !s.drill && !s.discoveryOpen && !s.linkImport &&
    !s.settingsOpen && !s.wizardOpen && !s.statsOpen && !s.newsOpen && !s.feedbackOpen &&
    (s.shelfOpen || (!s.folder && !s.current?.scene)));
  const quiet = useApp((s) => !s.updatedTo && !s.playing && !s.playingTake && !s.playingReading && !s.paceGap);
  useEffect(() => {
    if (tour === "pending" && available && quiet && !recording) useApp.getState().startLibraryTour();
  }, [tour, available, quiet, recording]);
  const show = tour === "library" && available && !recording;
  const enter = () => {
    // Opening the marked button while the update notice is up goes directly to step two.
    if (tour === "pending") useApp.getState().startLibraryTour();
    open(true);
  };
  return (
    <LibraryCoach step="library" show={show} onNext={enter}>
      <button
        className="flex h-9 w-full items-center gap-2 rounded-[8px] bg-fill px-3 text-left text-[13px] font-medium text-fg hover:bg-press disabled:opacity-40"
        aria-haspopup="dialog" disabled={recording} onClick={enter}
      >
        <LibraryBig size={16} strokeWidth={1.75} />{t("素材库")}
        {(show || tour === "pending") && <span className="ml-auto rounded-full bg-ink px-2 py-0.5 text-[11px] text-on-ink">{t("新功能")}</span>}
      </button>
    </LibraryCoach>
  );
}
