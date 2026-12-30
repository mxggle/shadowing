import { AlertCircle, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { CatalogPlugin, Resolved } from "../lib/api";
import { t } from "../lib/i18n";
import { aboutSize, choiceLabel, downloadLine, languageName, percent, pickHeight, pickSubtitle, progressText, type Download } from "../lib/imports";
import { isWindows } from "../lib/platform";
import { formatTime } from "../lib/time";
import { useApp } from "../store";
import { Button, fieldClass, fillNodes, IconButton, Kbd, Select, TextLink } from "./ui";

function Bar({ done, total }: { done: number; total: number }) {
  const p = percent(done, total);
  return (
    <div className="h-1 overflow-hidden rounded-full bg-track">
      <div
        className={`h-full rounded-full bg-played transition-[width] duration-300 ${p === null ? "w-1/3 animate-pulse" : ""}`}
        style={p === null ? undefined : { width: `${Math.max(2, p)}%` }}
      />
    </div>
  );
}

/**
 * A link downloading, waiting its turn or failed, in the folder group it lands
 * in. Once in the folder it gives way to the track itself.
 */
export function DownloadRow({ download: d }: { download: Download }) {
  const drop = useApp((s) => s.dropDownload);
  const retry = useApp((s) => s.retryDownload);
  const failed = d.state === "failed";
  return (
    <div title={d.url} className="group/dl mx-2.5 my-px flex w-[calc(100%-1.25rem)] items-start gap-2 rounded-[8px] px-2.5 py-1.5 text-[13px]">
      <DownloadMark download={d} />
      <div className="min-w-0 flex-1">
        <p className={`truncate leading-[18px] ${d.state === "downloading" ? "text-fg" : "text-fg/80"}`}>{d.title}</p>
        <p className={`text-[11px] leading-4 ${failed ? "text-danger" : "tabular text-faint"}`}>{downloadLine(d)}</p>
        {failed && (
          <span className="mt-0.5 flex gap-3">
            <TextLink className="text-[11px]" onClick={() => retry(d.id)}>
              {t("再试一次")}
            </TextLink>
            <TextLink className="text-[11px]" onClick={() => drop(d.id)}>
              {t("不要了")}
            </TextLink>
          </span>
        )}
      </div>
      {!failed && d.state !== "finishing" && (
        <button
          title={d.state === "downloading" ? t("取消下载") : t("不下载了")}
          onClick={() => drop(d.id)}
          className="-mr-1 grid size-[18px] shrink-0 place-items-center rounded-[5px] text-faint opacity-0 transition-opacity duration-150 group-hover/dl:opacity-100 hover:bg-hover hover:text-fg focus-visible:opacity-100"
        >
          <X size={12} strokeWidth={2.2} />
        </button>
      )}
    </div>
  );
}

/** A ring that fills as the download goes (spinning while the size isn't known); dashed while waiting. */
function DownloadMark({ download: d }: { download: Download }) {
  if (d.state === "failed") return <AlertCircle size={16} strokeWidth={2} className="mt-px shrink-0 text-danger" aria-hidden />;
  const r = 6.5;
  const around = 2 * Math.PI * r;
  const p = d.state === "finishing" ? 100 : percent(d.done, d.total);
  const spinning = d.state === "downloading" && p === null;
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden className={`mt-px shrink-0 ${spinning ? "animate-spin" : ""}`}>
      <circle cx="8" cy="8" r={r} fill="none" stroke="var(--track)" strokeWidth="2" strokeDasharray={d.state === "queued" ? "2.5 2.5" : undefined} />
      {d.state !== "queued" && (
        <circle
          cx="8"
          cy="8"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={`${((spinning ? 25 : (p ?? 0)) / 100) * around} ${around}`}
          transform="rotate(-90 8 8)"
          className="text-fg transition-[stroke-dasharray] duration-300"
        />
      )}
    </svg>
  );
}

/** 从链接导入: paste a link, see what it is, choose subtitles and where it goes, download. */
export function ImportDialog() {
  const link = useApp((s) => s.linkImport);
  const close = useApp((s) => s.closeImport);

  useEffect(() => {
    if (!link) return;
    // Capture phase: Esc closes the sheet instead of also clearing the loop.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [link, close]);

  if (!link) return null;
  const preparingTools = link.resolving && !link.resolved &&
    (link.justInstalled === "youtube" || /yt-dlp|QuickJS/.test(link.progress?.message ?? ""));
  return (
    <div
      className="fixed inset-0 z-30 flex animate-fade justify-center bg-black/25 px-6 pt-[7vh] pb-6 dark:bg-black/50"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-title"
        className="flex max-h-full w-full max-w-[500px] animate-pop-in flex-col self-start overflow-hidden rounded-[16px] bg-raised shadow-lift"
      >
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-line pr-2.5 pl-6">
          <h2 id="import-title" className="text-[14px] font-semibold">
            {t("从链接导入")}
          </h2>
          <IconButton title={t("关闭 (Esc)")} onClick={close}>
            <X />
          </IconButton>
        </header>
        <div className="scrollbar-none overflow-y-auto px-6 pt-5 pb-6">
          <UrlField key={"url:" + link.pasted} url={link.pasted} busy={link.resolving || link.installing} />
          {(preparingTools || (link.justInstalled && link.resolved)) && !link.error && (
            <p className="mt-3 text-[12px] leading-relaxed text-muted" role="status">
              {preparingTools
                ? t("首次读取会下载必要的工具，可能需要一点时间。")
                : link.resolved?.choices?.length
                  ? t("在「单集」里选择一集，再确认字幕和存放位置。")
                  : t("插件已安装。确认字幕和存放位置后，点「下载」。")}
            </p>
          )}
          {link.resolving && !link.resolved && (
            <div className="mt-4 flex flex-col gap-1.5">
              <Bar done={link.progress?.done ?? 0} total={link.progress?.total ?? 0} />
              <p className="tabular font-mono text-[11px] text-muted">
                {link.progress ? progressText(link.progress.message, link.progress.done, link.progress.total) : t("读取中…")}
              </p>
            </div>
          )}
          {link.suggestion ? (
            <Suggestion plugin={link.suggestion} installing={link.installing} error={link.error} />
          ) : (
            link.error && <Problem message={link.error} />
          )}
          {link.resolved && <Confirm key={link.resolved.chosen ?? link.url} resolved={link.resolved} />}
          {!link.url && !link.resolving && (
            <p className="mt-3 text-[12px] leading-relaxed text-muted">
              {fillNodes(t("在别处复制了链接后，也可以在应用里直接按 {key}。"), { key: <Kbd>⌘V</Kbd> })}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function UrlField({ url, busy }: { url: string; busy: boolean }) {
  const [text, setText] = useState(url);
  const resolve = useApp((s) => s.resolveImport);
  const go = () => text.trim() && text.trim() !== url && void resolve(text);
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      <input
        className={fieldClass}
        value={text}
        autoFocus={!url}
        placeholder={t("粘贴音视频直链、YouTube 视频或播客链接")}
        spellCheck={false}
        onChange={(e) => setText(e.target.value)}
      />
      <Button type="submit" disabled={busy || !text.trim() || text.trim() === url}>
        {t("读取")}
      </Button>
    </form>
  );
}

function Problem({ message }: { message: string }) {
  const openSettings = () => useApp.getState().showPlugins();
  // Rust's message when no plugin takes the link says where to install one.
  const toPlugins = /设置 → 插件|設定 → 外掛|Settings → Plugins|設定 → プラグイン|설정 → 플러그인/.test(message); // i18n: keep (Rust's text in any language)
  return (
    <div className="mt-4 flex flex-col items-start gap-1.5">
      <p className="text-[13px] leading-relaxed text-danger">{message}</p>
      {toPlugins && (
        <TextLink className="text-[12px]" onClick={openSettings}>
          {t("打开设置")}
        </TextLink>
      )}
    </div>
  );
}

/**
 * No installed plugin takes the link, but one in the plugin list does: what it is
 * and will do, and one button that installs it and reads the link.
 */
function Suggestion({ plugin, installing, error }: { plugin: CatalogPlugin; installing: boolean; error: string | null }) {
  const install = useApp((s) => s.installSuggested);
  const { runs, network } = plugin.permissions;
  return (
    <div role="group" aria-label={t("安装插件")} className="mt-4 rounded-[10px] bg-fill px-4 py-3.5">
      <h3 className="text-[13px] font-medium">
        {plugin.update
          ? t("更新插件「{name}」就能导入这个链接", { name: plugin.name })
          : t("装上插件「{name}」就能导入这个链接", { name: plugin.name })}
      </h3>
      <div className="mt-1.5 flex flex-col gap-1 text-[12px] leading-relaxed text-muted">
        <p>{plugin.description}</p>
        {runs && <p>{t("它会：{runs}", { runs })}</p>}
        {plugin.permissions.ai && <p>{t("用 AI：字幕由应用交给你为「句子解释」选的服务。")}</p>}
        {network.length > 0 && <p>{t("联网：{hosts}", { hosts: network.join(t("、")) })}</p>}
        <p>
          {[plugin.official ? t("Shadowing 官方插件") : t("作者：{author}", { author: plugin.author }), plugin.version, aboutSize(plugin.size)]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {!plugin.official && (
          <p className="text-fg">
            {isWindows ? t("插件是运行在这台电脑上的程序，可以读写你的文件。只安装你信任的插件。") : t("插件是运行在这台 Mac 上的程序，可以读写你的文件。只安装你信任的插件。")}
          </p>
        )}
        {error && <p className="text-danger">{error}</p>}
      </div>
      <div className="mt-3 flex justify-end">
        <Button primary disabled={installing} onClick={() => void install()}>
          {installing ? t("正在安装…") : plugin.update ? t("更新并读取这个链接") : t("安装并读取这个链接")}
        </Button>
      </div>
    </div>
  );
}

function Confirm({ resolved }: { resolved: Resolved }) {
  const folder = useApp((s) => s.folder);
  const learning = useApp((s) => s.guide.language);
  const library = useApp((s) => s.linkImport?.library);
  const start = useApp((s) => s.startImport);
  const chooseFolder = useApp((s) => s.chooseFolder);
  // RSS often declares the language of the explanation instead of the speech.
  const [subtitles, setSubtitles] = useState(() =>
    pickSubtitle(resolved.subtitles, library?.feed ? library.language : resolved.language, library?.language ?? learning) ?? "");
  const [sub, setSub] = useState(resolved.folder ?? resolved.via);
  const reading = useApp((s) => !!s.linkImport?.resolving);
  // The episode being read shows as picked while it loads.
  const picked = useApp((s) => s.linkImport?.url);
  const pickChoice = useApp((s) => s.pickChoice);
  const choices = resolved.choices ?? [];
  const videos = resolved.videos ?? [];
  // 0: only the sound; else the picture too, at most this tall (as last time).
  const [video, setVideo] = useState(() => pickHeight(videos, useApp.getState().settings.importVideo));
  const direct = !resolved.plugin;
  const meta = [resolved.uploader, resolved.duration ? formatTime(resolved.duration) : null, direct ? t("音视频直链") : resolved.via].filter(Boolean);


  return (
    <div className="mt-5">
      <h3 className="font-script text-[16px] leading-snug">{resolved.title}</h3>
      <p className="mt-1 text-[12px] text-muted">
        {meta.map((m, i) => (
          <span key={i} className={i === 1 ? "tabular font-mono" : undefined}>
            {i > 0 && " · "}
            {m}
          </span>
        ))}
      </p>

      <div className="mt-5 flex flex-col gap-3 text-[13px]">
        {choices.length > 1 && (
          <label className="flex items-center gap-3">
            <span className="w-12 shrink-0 text-muted">{t("单集")}</span>
            <Select value={(choices.some((c) => c.url === picked) ? picked : resolved.chosen) ?? ""} disabled={reading} onChange={(e) => void pickChoice(e.target.value)}>
              {choices.map((c) => (
                <option key={c.url} value={c.url}>
                  {choiceLabel(c)}
                </option>
              ))}
            </Select>
          </label>
        )}
        <label className="flex items-center gap-3">
          <span className="w-12 shrink-0 text-muted">{t("字幕")}</span>
          {resolved.subtitles.length > 0 ? (
            <Select value={subtitles} onChange={(e) => setSubtitles(e.target.value)}>
              <option value="">{t("不要字幕")}</option>
              {resolved.subtitles.map((s) => (
                <option key={s.lang} value={s.lang}>
                  {languageName(s.lang, s.name)}
                </option>
              ))}
            </Select>
          ) : (
            <span className="text-[12px] leading-relaxed text-muted">{t("没有现成的字幕，导入后可以用转写生成。")}</span>
          )}
        </label>
        {videos.length > 0 && (
          <div className="flex items-center gap-3">
            <span className="w-12 shrink-0 text-muted">{t("内容")}</span>
            <div className="tint flex rounded-[10px] p-[3px]" role="radiogroup" aria-label={t("内容")}>
              {[
                { on: video === 0, label: t("只要声音"), pick: () => setVideo(0) },
                { on: video > 0, label: t("声音 + 画面"), pick: () => setVideo(video || pickHeight(videos, 720)) },
              ].map((c) => (
                <button
                  key={c.label}
                  type="button"
                  role="radio"
                  aria-checked={c.on}
                  onClick={c.pick}
                  className={`h-[26px] rounded-[7px] px-3 text-[12px] transition-[background-color,color,box-shadow] duration-150 ${
                    c.on ? "bg-raised font-medium text-fg shadow-[0_0_0_1px_var(--line)]" : "text-muted hover:text-fg"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            {video === 0 && <span className="text-[12px] text-faint">{aboutSize(resolved.audioSize)}</span>}
          </div>
        )}
        {video > 0 && (
          <label className="flex items-center gap-3">
            <span className="w-12 shrink-0 text-muted">{t("清晰度")}</span>
            <Select value={video} onChange={(e) => setVideo(Number(e.target.value))}>
              {videos.map((v) => (
                <option key={v.height} value={v.height}>
                  {[`${v.height}p`, aboutSize(v.size)].filter(Boolean).join(" · ")}
                </option>
              ))}
            </Select>
          </label>
        )}
        {folder && (
          <label className="flex items-center gap-3">
            <span className="w-12 shrink-0 text-muted">{t("存到")}</span>
            <span className="max-w-[40%] shrink-0 truncate text-[12px] text-faint" title={folder.root}>
              {folder.name} /
            </span>
            <input className={fieldClass} value={sub} placeholder={t("直接放在文件夹里")} spellCheck={false} onChange={(e) => setSub(e.target.value)} />
          </label>
        )}
      </div>

      <p className="mt-4 text-[11px] leading-relaxed text-faint">
        {direct ? t("下载原始文件，不转码。只下载你有权使用的内容。") : video > 0
          ? t("下载 mp4 画面（H.264）和原始的 m4a 音轨，合成一个视频，不转码。字幕断句不好时，可以移除后改用转写。只下载你有权使用的内容。")
          : videos.length > 0
            ? t("下载原始的 m4a 音轨，不转码。字幕断句不好时，可以移除后改用转写。只下载你有权使用的内容。")
            : t("下载原始的音频，不转码。字幕断句不好时，可以移除后改用转写。只下载你有权使用的内容。")}
      </p>
      <div className="mt-4 flex justify-end gap-2">
        {!folder && <p className="mr-auto self-center text-[12px] text-muted">{t("请选择一个文件夹来保存下载的内容。")}</p>}
        <Button onClick={() => useApp.getState().closeImport()}>{t("取消")}</Button>
        {folder ? (
          <Button primary disabled={reading} onClick={() => start(subtitles || null, sub, video || null)}>
            {reading ? t("读取中…") : t("下载")}
          </Button>
        ) : (
          <Button primary onClick={() => void chooseFolder()}>
            {t("先打开一个文件夹")}
          </Button>
        )}
      </div>
    </div>
  );
}
