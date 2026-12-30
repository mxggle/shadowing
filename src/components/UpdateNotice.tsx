import { ChevronRight, X } from "lucide-react";
import type { Release } from "../lib/changelog";
import { featuredReleases } from "../lib/featuredReleases.mjs";
import { readsChinese, t } from "../lib/i18n";
import { updateReleases, percent } from "../lib/update";
import { releases } from "../releases";
import { useApp } from "../store";
import type { UpdateStatus } from "../updateSlice";
import { Notes } from "./WhatsNew";
import { Button, fillNodes, IconButton } from "./ui";

/** Floating card under the top bar: a newer version, its download, the answer to 检查更新…, or what an update just brought. */
export function UpdateNotice() {
  const update = useApp((s) => s.update);
  const shown = useApp((s) => s.updateNotice) && update.state !== "idle";
  const updatedTo = useApp((s) => s.updatedTo);
  if (!shown && !updatedTo) return null;
  const { dismissUpdate, dismissUpdated } = useApp.getState();
  return (
    <div
      role="status"
      className="corner-card fixed top-[56px] right-3 z-20 w-[300px] animate-pop-in rounded-[12px] bg-raised p-4 text-[13px] shadow-lift"
    >
      {update.state !== "installing" && (
        <IconButton title={t("关闭")} className="absolute top-2 right-2" onClick={shown ? dismissUpdate : dismissUpdated}>
          <X />
        </IconButton>
      )}
      {shown ? <UpdateBody update={update} /> : updatedTo && <UpdatedBody version={updatedTo} />}
    </div>
  );
}

/** Give both releases a visible lead, with their full notes one click away. */
function ReleasePreview({ list }: { list: Release[] }) {
  return (
    <div className="mt-2 max-h-[45vh] divide-y divide-line overflow-y-auto">
      {list.map((release) => {
        const group = release.groups.find((g) => g.items.length);
        if (!group) return null;
        const text = group.items[0].text.map((run) => run.text).join("");
        return (
          <details key={release.version} className="group py-2">
            <summary className="cursor-pointer list-none text-[12px] [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-1.5 font-mono font-semibold tabular">
                <ChevronRight size={13} className="text-faint group-open:rotate-90" aria-hidden />{release.version}
                <span className="font-sans font-normal text-muted group-open:hidden">{group.title}</span>
              </span>
              <span className="mt-1 block leading-relaxed text-muted group-open:hidden">{text}</span>
            </summary>
            <Notes release={release} replay={false} />
          </details>
        );
      })}
    </div>
  );
}

/** Once after an update, with a link to the complete history and the tour. */
function UpdatedBody({ version }: { version: string }) {
  const { dismissUpdated, setNewsOpen } = useApp.getState();
  const featured = featuredReleases(releases());
  return (
    <>
      <h3 className="pr-6 font-semibold">
        {fillNodes(t("已更新到 {version}"), { version: <span className="font-mono tabular">{version}</span> })}
      </h3>
      <ReleasePreview list={featured} />
      <div className="mt-3.5 flex justify-end gap-2">
        <Button onClick={dismissUpdated}>{t("知道了")}</Button>
        <Button primary onClick={() => setNewsOpen(true)}>
          {t("看看新功能")}
        </Button>
      </div>
    </>
  );
}

function UpdateBody({ update }: { update: UpdateStatus }) {
  const { installUpdate, dismissUpdate } = useApp.getState();
  switch (update.state) {
    case "checking":
      return <p className="text-muted">{t("正在检查更新…")}</p>;
    case "latest":
      return <p className="pr-6">{t("已是最新版本。")}</p>;
    case "available": {
      // English notes come from releases since CHANGELOG.en.md (latest.json's notes_en); older ones have none.
      const notes = readsChinese() ? update.notes : update.notesEn;
      const featured = updateReleases(notes, update.version);
      return (
        <>
          <h3 className="pr-6 font-semibold">
            {fillNodes(t("新版本 {version} 可以更新"), { version: <span className="font-mono tabular">{update.version}</span> })}
          </h3>
          <p className="mt-0.5 text-[12px] text-faint">
            {fillNodes(t("当前 {current}，更新后自动重新打开，设置和字幕都保留。"), { current: <span className="font-mono tabular">{update.current}</span> })}
          </p>
          {featured.length > 0 && <ReleasePreview list={featured} />}
          <div className="mt-3.5 flex justify-end gap-2">
            <Button onClick={dismissUpdate}>{t("稍后")}</Button>
            <Button primary onClick={() => void installUpdate()}>
              {t("更新并重新打开")}
            </Button>
          </div>
        </>
      );
    }
    case "installing": {
      const p = percent(update.done, update.total);
      const finished = p === 100;
      return (
        <>
          <p>
            {finished
              ? t("正在安装，马上重新打开…")
              : p === null
                ? t("正在下载 {version}…", { version: update.version })
                : t("正在下载 {version} · {percent}%", { version: update.version, percent: p })}
          </p>
          <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-fill">
            <div className="h-full rounded-full bg-fg/70 transition-[width] duration-200" style={{ width: `${p ?? 0}%` }} />
          </div>
        </>
      );
    }
    case "failed":
      return (
        <>
          <p className="pr-6 leading-relaxed">{update.message}</p>
          {update.update && (
            <div className="mt-3 flex justify-end">
              <Button onClick={() => void installUpdate()}>{t("重试")}</Button>
            </div>
          )}
        </>
      );
    default:
      return null;
  }
}
