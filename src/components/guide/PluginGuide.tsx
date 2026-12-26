import { ArrowRight, Check, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PluginInfo } from "../../lib/api";
import { t } from "../../lib/i18n";
import { importAction, sampleReadings } from "../../lib/pluginGuide";
import { blurb } from "../../lib/starterPlugins";
import { useApp } from "../../store";
import { PluginOption } from "../settings/PluginOption";
import { Button, IconButton } from "../ui";
import { ImportDemo } from "./ImportDemo";

export function importFromGuide() {
  const app = useApp.getState();
  app.setSettingsOpen(false);
  // Start with an empty field: the clipboard may belong to a different plugin.
  void app.openImport("");
}

/** Owned by the page that opened it. A background install can't interrupt another page. */
export function usePluginGuide() {
  const [guide, setGuide] = useState<{ id: string; installed: boolean } | null>(null);
  const plugin = useApp((s) => s.plugins.find((p) => p.id === guide?.id && !p.disabled && !p.problem));
  return {
    show: (id: string, installed = false) => setGuide({ id, installed }),
    dialog: guide && plugin && !plugin.disabled && !plugin.problem && (
      <PluginGuide plugin={plugin} installed={guide.installed} close={() => setGuide(null)} />
    ),
  };
}

function PluginGuide({ plugin, installed, close }: { plugin: PluginInfo; installed: boolean; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const { name, text } = blurb(plugin);
  const setPlugins = useApp((s) => s.setPlugins);
  const importer = plugin.importers.length > 0;
  const demo = importer && (plugin.id === "youtube" || plugin.id === "podcast");
  const annotator = plugin.annotators.length > 0;
  const readings = plugin.id === "furigana" && annotator;
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="plugin-guide-name"
      onCancel={close}
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
      className="m-auto w-[min(500px,92vw)] max-w-none overflow-hidden rounded-[16px] bg-raised text-fg shadow-lift backdrop:bg-black/25 dark:backdrop:bg-black/50"
    >
      <div className="flex max-h-[86vh] animate-pop-in flex-col">
        <header className="flex shrink-0 items-start justify-between gap-3 pt-5 pr-3 pl-6">
          <div>
            <div className="flex items-center gap-1 text-[12px] font-medium text-muted">
              {installed && <Check size={14} className="text-ok" />}
              {installed ? t("已安装") : t("使用方法")}
            </div>
            <h2 id="plugin-guide-name" className="mt-1 line-clamp-2 break-words font-heading text-[23px] font-semibold">{name}</h2>
          </div>
          <IconButton title={t("关闭 (Esc)")} onClick={close}><X /></IconButton>
        </header>
        <div className="scrollbar-none min-h-0 overflow-y-auto px-6 pt-1.5 pb-4">
          <p className="mb-4 text-[13px] leading-relaxed break-words text-muted">{text}</p>
          {demo ? (
            <>
              <ImportDemo podcast={plugin.id === "podcast"} />
              <ImportHelp podcast={plugin.id === "podcast"} />
            </>
          ) : importer && (
            <p>{t("在侧栏点「＋」→「从链接导入」，粘贴链接后点「读取」。支持：{sites}。", { sites: plugin.importers.join(t("、")) })}</p>
          )}
          {readings && <ReadingPreview plugin={plugin} />}
          {plugin.summarizers.length > 0 && (
            <p className="mb-3 text-[13px] leading-relaxed">{t("打开一个有字幕的音频，点字幕右上角的「⋯」→「总结和思维导图」。总结用你为「句子解释」选的 AI 服务，做好的会存下来。")}</p>
          )}
          {plugin.settings.map((s) => (
            <PluginOption key={s.key} plugin={plugin.id} setting={s} onChange={setPlugins} onError={setError} />
          ))}
          {error && <p role="alert" className="mt-2 text-danger">{error}</p>}
          {annotator && <Marks />}
        </div>
        <footer className="flex shrink-0 justify-end gap-2 border-t border-line px-6 py-4">
          {importer ? (
            <>
              <Button onClick={close}>{installed ? t("稍后") : t("关闭")}</Button>
              <Button primary onClick={() => { close(); importFromGuide(); }}>{importAction(plugin.id)}<ArrowRight size={14} /></Button>
            </>
          ) : <Button primary onClick={close}>{t("完成")}</Button>}
        </footer>
      </div>
    </dialog>
  );
}

function Help({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group border-t border-line" onToggle={(e) => {
      if (e.currentTarget.open) e.currentTarget.scrollIntoView({ block: "nearest" });
    }}>
      <summary className="flex cursor-default list-none items-center gap-1.5 py-2.5 font-medium [&::-webkit-details-marker]:hidden">
        <ChevronRight size={14} className="text-muted transition-transform group-open:rotate-90" />{label}
      </summary>
      <div className="space-y-1.5 pb-3 pl-5 text-[12px] leading-relaxed text-muted">{children}</div>
    </details>
  );
}

function ImportHelp({ podcast }: { podcast: boolean }) {
  return (
    <>
      <Help label={t("导入选项与设置")}>
        <p>{podcast
          ? t("粘贴节目链接后，在「单集」里选择要练的一集。一次只下载这一集。")
          : t("有画面可选时，可以只要声音，或选「声音 + 画面」再选清晰度。下次会沿用你的选择。")}</p>
        <p>{t("在「字幕」里选语言或不要字幕。「存到」可以改子文件夹名，留空就存到当前文件夹。")}</p>
      </Help>
      <Help label={t("常见问题")}>
        {podcast
          ? <p>{t("读不到节目时，试试节目的 RSS 地址或单集音频直链。")}</p>
          : <p>{t("首次读取会从 GitHub 下载 yt-dlp，必要时还会下载 QuickJS。若下载失败，请检查网络连接后重试。")}</p>}
        <p>{t("没有现成的字幕，导入后可以用转写生成。")}</p>
      </Help>
    </>
  );
}

function ReadingPreview({ plugin }: { plugin: PluginInfo }) {
  const visible = useApp((s) => s.settings.annotations);
  const [today, weather] = sampleReadings(plugin.settings.find((s) => s.key === "style")?.value);
  return (
    <div className="mb-5 grid h-[112px] place-items-center rounded-xl border border-line bg-shelf font-script text-[26px]">
      <p key={today} lang="ja" className="animate-fade [&_rt]:text-[13px] [&_rt]:text-muted">
        <ruby>今日{visible && today && <rt>{today}</rt>}</ruby>はいい<ruby>天気{visible && weather && <rt>{weather}</rt>}</ruby>ですね。{/* i18n: keep */}
      </p>
    </div>
  );
}

function Marks() {
  const visible = useApp((s) => s.settings.annotations);
  const set = useApp((s) => s.setAnnotations);
  return (
    <>
      <div className="mt-3 flex items-center gap-3 text-[12px]">
        <span className="text-muted">{t("插件标注")}</span>
        <div className="tint flex h-7 rounded-lg p-0.5">
          {[true, false].map((on) => (
            <button key={String(on)} aria-pressed={visible === on} onClick={() => set(on)}
              className="rounded-md px-2.5 text-muted aria-pressed:bg-raised aria-pressed:text-fg">
              {on ? t("显示") : t("隐藏")}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-4 text-[12px] leading-relaxed text-muted">
        {t("打开带字幕的音频就能看到标注。点播放条上的倍速，在「播放设置」里也能显示或隐藏所有插件的标注。")}
      </p>
    </>
  );
}
