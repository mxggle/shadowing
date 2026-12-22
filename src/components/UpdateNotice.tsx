import { X } from "lucide-react";
import { highlightsSince } from "../lib/changelog";
import { readsChinese, t } from "../lib/i18n";
import { noteLines, percent } from "../lib/update";
import { releases } from "../releases";
import { useApp } from "../store";
import type { UpdateStatus } from "../updateSlice";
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

/** One point of the notes, two lines at most. The dot is drawn: WebKit shows no list marker beside clamped text. */
function Point({ children }: { children: string }) {
  return (
    <li className="flex gap-2.5">
      <span aria-hidden className="mt-[8px] size-1 shrink-0 rounded-full bg-faint" />
      <span className="line-clamp-2 min-w-0">{children}</span>
    </li>
  );
}

/** Once, after an update: what it (and any version skipped on the way) brought, and 新功能 for the whole story. */
function UpdatedBody({ version }: { version: string }) {
  const { dismissUpdated, setNewsOpen } = useApp.getState();
  const points = highlightsSince(releases(), useApp.getState().guide.seenVersion, version);
  return (
    <>
      <h3 className="pr-6 font-semibold">
        {fillNodes(t("已更新到 {version}"), { version: <span className="font-mono tabular">{version}</span> })}
      </h3>
      {points.length > 0 && (
        <ul className="mt-2.5 flex flex-col gap-1 text-[12px] leading-relaxed text-muted">
          {points.slice(0, 4).map((line, i) => (
            <Point key={i}>{line}</Point>
          ))}
          {points.length > 4 && <li className="pl-3.5 text-faint">{t("……")}</li>}
        </ul>
      )}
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
      const { lines, more } = noteLines(readsChinese() ? update.notes : update.notesEn);
      return (
        <>
          <h3 className="pr-6 font-semibold">
            {fillNodes(t("新版本 {version} 可以更新"), { version: <span className="font-mono tabular">{update.version}</span> })}
          </h3>
          <p className="mt-0.5 text-[12px] text-faint">
            {fillNodes(t("当前 {current}，更新后自动重新打开，设置和字幕都保留。"), { current: <span className="font-mono tabular">{update.current}</span> })}
          </p>
          {lines.length > 0 && (
            <ul className="mt-2.5 flex flex-col gap-1 text-[12px] leading-relaxed text-muted">
              {lines.map((line, i) => (
                <Point key={i}>{line}</Point>
              ))}
              {more && <li className="pl-3.5 text-faint">{t("……")}</li>}
            </ul>
          )}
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
