import { LibraryBig } from "lucide-react";
import { t } from "../lib/i18n";
import { useApp } from "../store";

export function DiscoveryButton() {
  const open = useApp((s) => s.setDiscoveryOpen);
  const recording = useApp((s) => !!(s.rec || s.live));
  return (
    <button
      className="flex h-9 w-full items-center gap-2 rounded-[8px] bg-fill px-3 text-left text-[13px] font-medium text-fg hover:bg-press disabled:opacity-40"
      aria-haspopup="dialog" disabled={recording} onClick={() => open(true)}
    >
      <LibraryBig size={16} strokeWidth={1.75} />{t("素材库")}
    </button>
  );
}
