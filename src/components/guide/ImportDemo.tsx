import { Check, ChevronDown, Folder, Link2, MousePointer2, Pause, Play, Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "../../lib/i18n";
import { fillNodes, IconButton, Kbd } from "../ui";

/** A guided tour of the real controls, without reading the clipboard or starting a download. */
export function ImportDemo({ podcast }: { podcast: boolean }) {
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setFrame((n) => (n + 1) % 6), 1500);
    return () => window.clearInterval(timer);
  }, [playing]);
  const step = Math.floor(frame / 2);
  const steps = [
    t("点侧栏的「＋」，选择「从链接导入」。"),
    podcast ? t("粘贴 Apple Podcasts 单集、节目或 RSS 链接，点「读取」。") : t("粘贴 YouTube 视频链接，点「读取」。"),
    podcast ? t("选好单集、字幕和存放位置，点「下载」。") : t("选择字幕、声音或画面，确认存放位置后点「下载」。"),
  ];
  const action = playing ? t("暂停演示") : t("播放演示");
  return (
    <>
      <div className="relative grid h-[158px] place-items-center rounded-xl border border-line bg-shelf px-9">
        <div key={step} aria-hidden className="w-full max-w-[316px] animate-fade-in text-[12px]">
          <Scene step={step} active={frame % 2 === 1} podcast={podcast} />
        </div>
        <IconButton className="absolute right-1 bottom-1" title={action} aria-label={action} onClick={() => setPlaying(!playing)}>
          {playing ? <Pause /> : <Play />}
        </IconButton>
      </div>
      <ol className="mt-3 space-y-0.5">
        {steps.map((text, i) => (
          <li key={text}>
            <button
              aria-current={i === step ? "step" : undefined}
              className="flex w-full items-start gap-2.5 rounded-lg py-1.5 text-left leading-5 text-muted transition-colors hover:bg-hover aria-[current=step]:text-fg"
              onClick={() => { setPlaying(false); setFrame(i === 2 ? 4 : i * 2 + 1); }}
            >
              <span className={`grid size-5 shrink-0 place-items-center rounded-full font-mono text-[11px] transition-colors ${i === step ? "bg-ink text-on-ink" : "bg-fill"}`}>
                {i + 1}
              </span>
              {text}
            </button>
          </li>
        ))}
      </ol>
      <p className="mt-2 mb-4 text-[12px] leading-relaxed text-faint">
        {fillNodes(t("也可以复制链接后，直接在 Shadowing 按 {key}。"), { key: <Kbd>⌘V</Kbd> })}
      </p>
    </>
  );
}

function Scene({ step, active, podcast }: { step: number; active: boolean; podcast: boolean }) {
  const link = podcast ? "podcasts.apple.com/…/id123" : "youtube.com/watch?v=…";
  const pointer = <MousePointer2 className="absolute -right-1 -bottom-2.5 size-5 fill-ink text-on-ink" />;
  if (step === 0) return (
    <div className="mx-auto max-w-[242px]">
      <div className="flex items-center gap-2 px-2">
        <Folder size={15} />
        <span className="mr-auto font-medium">{t("跟读素材")}</span>
        <Search size={14} className="text-muted" />
        <span className="relative rounded-md bg-press p-1"><Plus size={16} />{!active && pointer}</span>
      </div>
      <div className="mt-1 rounded-[10px] border border-line bg-raised p-1">
        <div className={`relative flex items-start gap-2 rounded-[7px] px-2 py-1.5 transition-colors ${active ? "bg-press" : ""}`}>
          <Link2 size={15} />
          <div>{t("从链接导入…")}<p className="text-[11px] text-faint">{podcast ? t("播客导入") : "YouTube"}</p></div>
          {active && <span className="absolute top-3 left-2/3">{pointer}</span>}
        </div>
        <div className="flex items-center gap-2 px-2 py-1.5 text-muted"><Folder size={14} />{t("打开其他文件夹…")}</div>
      </div>
    </div>
  );
  const row = (label: string, value: string) => (
    <div className="flex items-center gap-3">
      <span className="w-14 shrink-0 text-muted">{label}</span>
      <span className="flex min-w-0 flex-1 items-center justify-between gap-1 rounded-md bg-fill px-2 py-1">
        <span className="truncate">{value}</span><ChevronDown size={12} />
      </span>
    </div>
  );
  return (
    <div className="rounded-[10px] border border-line bg-raised px-4 py-3">
      {step === 1 ? (
        <>
          <p className="mb-3 font-medium">{t("从链接导入")}</p>
          <div className="flex items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md bg-fill px-2 py-1.5">
              <Link2 size={13} className="shrink-0 text-muted" /><span className="truncate">{link}</span>
            </div>
            <span className="relative rounded-md bg-ink px-3 py-1.5 text-on-ink">{t("读取")}{active && pointer}</span>
          </div>
        </>
      ) : (
        <div className="space-y-2">
          {podcast ? row(t("单集"), t("第 3 集 · 在咖啡店")) : row(t("内容"), t("声音 + 画面"))}
          {row(t("字幕"), t("日语"))}
          <div className="flex items-center gap-1.5">
            <Folder size={13} className="text-muted" />
            <span className="mr-auto truncate text-muted">{t("跟读素材")} / {podcast ? "Podcast" : "YouTube"}</span>
            <span className="relative inline-flex items-center gap-1 rounded-md bg-ink px-3 py-1 text-on-ink">
              {active && <Check size={13} />}{t("下载")}{!active && pointer}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
