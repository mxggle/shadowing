import { Captions, Check, ChevronRight, Play, Repeat, Sparkles, type LucideIcon } from "lucide-react";
import { featureReady } from "../../lib/aiReady";
import { t, tk } from "../../lib/i18n";
import { isWindows, shortcut } from "../../lib/platform";
import type { PluginInfo } from "../../lib/api";
import type { StarterInstall } from "../../importSlice";
import { usePluginGuide } from "./PluginGuide";
import { blurb, starterName } from "../../lib/starterPlugins";
import { useApp } from "../../store";
import { Button, TextLink } from "../ui";
import { ModelStep } from "./OnboardingSteps";
import { PluginStep } from "./PluginStep";
import { BigButton, Preview } from "./Welcome";
import { DiscoveryButton } from "../DiscoveryButton";

const LANGUAGES: [string, string][] = [
  ["ja", tk("日语")],
  ["en", tk("英语")],
  ["other", tk("其他语言")],
];

const FEATURES: [LucideIcon, string, string][] = [
  [Repeat, tk("一句一句跟读"), tk("点一句就放，再点一下就循环，随时放慢，用你自己的音频。")],
  [
    Captions,
    tk("没有字幕也能练"),
    // Windows has no transcribing on the computer itself (yet): only the cloud services.
    isWindows ? tk("AI 把音频转写成带时间的句子，用 Groq、OpenAI 等云端转写服务。") : tk("Whisper 把音频转写成带时间的句子，可以在这台 Mac 上免费运行。"),
  ],
  [Sparkles, tk("看懂每一句"), tk("AI 翻译句子、讲解生词和语法，还能校对听错的字。")],
];

const STEPS = [tk("介绍"), isWindows ? tk("转写") : tk("本机转写"), tk("插件"), tk("开始")] as const;

/**
 * First launch: what the app does and which language, then the optional
 * Whisper model for this Mac (or a cloud service), then the official plugins
 * that suit the language (installed in the background), then the sample practice or
 * the learner's own folder. A model for explanations is asked for the first time
 * 解释 is used, not here. Every choice is saved as it is made, so quitting
 * halfway loses nothing.
 */
export function Onboarding() {
  const step = useApp((s) => s.welcomeStep);
  const setStep = (welcomeStep: number) => useApp.setState({ welcomeStep });
  const next = () => setStep(Math.min(step + 1, STEPS.length - 1));

  return (
    <div data-tauri-drag-region className="scrollbar-none h-full overflow-y-auto bg-paper px-10">
      {/* my-auto centres short steps and leaves room above and below when a step is taller than the window. */}
      <div className="mx-auto flex min-h-full w-full max-w-[880px] flex-col pt-10 pb-16">
        <Steps step={step} onPick={setStep} />
        <div key={step} className="my-auto flex animate-fade-in flex-col pt-12">
          {step === 0 && <Intro onNext={next} />}
          {step === 1 && (
            <Page title={isWindows ? t("设置转写") : t("在这台 Mac 上转写")} onBack={() => setStep(0)} onNext={next} feature="transcribe">
              <ModelStep />
            </Page>
          )}
          {step === 2 && <PluginStep onBack={() => setStep(1)} onNext={next} />}
          {step === 3 && <Start onBack={() => setStep(2)} />}
        </div>
      </div>
    </div>
  );
}

function Steps({ step, onPick }: { step: number; onPick: (i: number) => void }) {
  const language = useApp((s) => s.guide.language);
  return (
    <ol className="flex items-center gap-1 self-center text-[12px]" aria-label={t("引导步骤")}>
      {STEPS.map((label, i) => (
        <li key={label} className="flex items-center gap-1">
          {i > 0 && <span className="h-px w-4 bg-line-strong" />}
          <button
            disabled={!language && i > 0}
            onClick={() => onPick(i)}
            aria-current={i === step ? "step" : undefined}
            className={`flex h-6 items-center gap-1.5 rounded-[6px] px-1.5 transition-colors disabled:pointer-events-none ${
              i === step ? "font-medium text-fg" : "text-faint hover:text-muted"
            }`}
          >
            <span
              className={`tabular grid size-[18px] place-items-center rounded-full font-mono text-[11px] transition-colors ${
                i === step ? "bg-ink text-on-ink" : i < step ? "bg-fg/15 text-fg" : "tint"
              }`}
            >
              {i < step ? <Check size={10} strokeWidth={3} /> : i + 1}
            </span>
            {t(label)}
          </button>
        </li>
      ))}
    </ol>
  );
}

function Intro({ onNext }: { onNext: () => void }) {
  const guide = useApp((s) => s.guide);
  const missing = useApp((s) => s.missingFolder);
  const { chooseFolder, saveGuide, setTranscribeLanguage } = useApp.getState();

  function pickLanguage(language: string) {
    saveGuide({ language });
    // Also the default for transcribing (until one is picked there).
    if (!useApp.getState().settings.transcribeLanguage && language !== "other") setTranscribeLanguage(language);
  }

  return (
    <div className="grid w-full items-center gap-14 min-[880px]:grid-cols-[1fr_360px]">
      <div className="flex flex-col items-start">
        <p className="text-[13px] font-semibold tracking-[0.01em] text-muted">Shadowing</p>
        <h1 className="mt-3 font-heading text-[34px] leading-[1.25] font-semibold tracking-[-0.015em] text-balance">
          {t("反复听、放慢，")}
          <br />
          {t("一句一句跟读。")}
        </h1>
        {missing && (
          <p className="mt-4 rounded-[8px] bg-danger-soft px-3 py-1.5 text-[12px] break-all text-danger">{t("上次的文件夹无法打开：{folder}", { folder: missing })}</p>
        )}
        <ul className="mt-7 flex flex-col gap-3.5">
          {FEATURES.map(([Icon, title, text]) => (
            <li key={title} className="flex gap-3">
              <Icon size={17} strokeWidth={1.8} className="mt-0.5 shrink-0 text-muted" />
              <div>
                <p className="text-[14px] font-medium">{t(title)}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{t(text)}</p>
              </div>
            </li>
          ))}
        </ul>

        <h2 className="mt-8 text-[13px] font-medium text-muted">{t("你在学哪种语言？")}</h2>
        <div role="radiogroup" aria-label={t("学习语言")} className="tint mt-2.5 flex gap-1 rounded-[11px] p-1">
          {LANGUAGES.map(([code, label]) => {
            const on = guide.language === code;
            return (
              <button
                key={code}
                role="radio"
                aria-checked={on}
                onClick={() => pickLanguage(code)}
                className={`h-8 rounded-[8px] px-4 text-[13px] transition-[background-color,color,box-shadow] duration-150 ${
                  on ? "bg-raised font-medium text-fg shadow-[0_0_0_1px_var(--line)]" : "text-muted hover:text-fg"
                }`}
              >
                {t(label)}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <BigButton disabled={!guide.language} onClick={onNext}>
            {t("下一步")}
          </BigButton>
          <div className="pb-1"><DiscoveryButton /></div>
        </div>
        <TextLink className="mt-6" onClick={() => void chooseFolder()}>
          {t("跳过引导，直接打开我的音频文件夹")}
        </TextLink>
      </div>
      <Preview language={guide.language === "en" ? "en" : "ja"} />
    </div>
  );
}

/** A setup step: title, body, and back / next (next says 跳过 until the feature works). */
function Page({ title, feature, onBack, onNext, children }: {
  title: string;
  feature: "transcribe";
  onBack: () => void;
  onNext: () => void;
  children: React.ReactNode;
}) {
  const ready = useApp((s) => featureReady(feature, s.ai, s.local));
  const downloading = useApp((s) => s.download?.state === "running");
  const go = ready || downloading;
  return (
    <section className="mx-auto flex w-full max-w-[600px] flex-col">
      <h1 className="font-heading text-[26px] leading-[1.3] font-semibold tracking-[-0.01em]">{title}</h1>
      <div className="mt-5">{children}</div>
      <footer className="mt-8 flex items-center gap-2 border-t border-line pt-4">
        <Button onClick={onBack}>{t("上一步")}</Button>
        <p className="min-w-0 flex-1 text-right text-[12px] text-faint">
          {downloading ? t("模型会在后台继续下载") : go ? "" : t("可以先跳过，之后在设置（{key}）里补上", { key: shortcut("⌘,") })}
        </p>
        <Button primary={go} onClick={onNext}>
          {go ? t("下一步") : t("跳过")}
        </Button>
      </footer>
    </section>
  );
}

function Start({ onBack }: { onBack: () => void }) {
  const transcribe = useApp((s) => (featureReady("transcribe", s.ai, s.local) ? "ok" : s.download?.state === "running" ? "pending" : "off"));
  // Opening the sample can fail (say, a broken install); nothing else on this screen would show it.
  const error = useApp((s) => s.error);
  const starter = useApp((s) => s.starter);
  const installed = useApp((s) => s.plugins);
  const plugins = pluginStatus(starter, installed);
  const ready = installed.filter((p) => !p.disabled && !p.problem && starter[p.id]?.state === "done");
  const guide = usePluginGuide();
  const { startPractice, chooseFolder } = useApp.getState();

  return (
    <section className="mx-auto flex w-full max-w-[600px] flex-col items-start">
      <h1 className="font-heading text-[26px] leading-[1.3] font-semibold tracking-[-0.01em]">{t("准备好了")}</h1>
      <ul className="mt-5 flex flex-col gap-2 text-[13px]">
        <Status state={transcribe} label={t("转写")} text={{ ok: t("可以用了"), pending: t("模型正在后台下载，下载完就能用"), off: t("还没有设置") }} />
        {plugins && <Status state={plugins.state} label={t("插件")} text={{ ok: plugins.text, pending: plugins.text, off: plugins.text }} />}
      </ul>
      {transcribe === "off" && (
        <p className="mt-3 text-[12px] text-faint">{t("没设置也能练：播放、循环和导入字幕都不需要 AI。随时可以在设置（{key}）里补上。", { key: shortcut("⌘,") })}</p>
      )}
      {ready.length > 0 && (
        <ul className="mt-5 w-full divide-y divide-line rounded-xl border border-line">
          {ready.map((p) => {
            const { name, text } = blurb(p);
            return (
              <li key={p.id}>
                <button onClick={() => guide.show(p.id)} className="flex w-full items-center gap-4 rounded-xl px-4 py-3 text-left hover:bg-hover">
                  <span className="flex-1">
                    <span className="font-medium">{name}</span>
                    <span className="mt-0.5 block text-[12px] text-muted">{text}</span>
                  </span>
                  <span className="flex items-center gap-1 text-[12px] text-muted">{t("使用方法")}<ChevronRight size={13} /></span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {guide.dialog}
      <BigButton onClick={() => void startPractice()}>
        <Play size={15} fill="currentColor" strokeWidth={0} /> {t("用示例练一下")}
      </BigButton>
      <p className="mt-2.5 text-[12px] text-faint">{t("约 1 分钟：播放、放慢、循环一句、每句停一下、跟读。")}</p>
      {error && <p className="mt-3 rounded-[8px] bg-danger-soft px-3 py-1.5 text-[12px] break-all text-danger">{error}</p>}
      <div className="mt-4 self-start"><DiscoveryButton /></div>
      <div className="mt-5 flex items-center gap-5">
        <TextLink onClick={() => void chooseFolder()}>{t("直接打开我的音频文件夹")}</TextLink>
        <TextLink onClick={onBack}>{t("上一步")}</TextLink>
      </div>
    </section>
  );
}

/** 插件 on 准备好了: the plugins the guide is installing (null when none was picked). */
function pluginStatus(starter: Record<string, StarterInstall>, installed: PluginInfo[]) {
  const ids = Object.keys(starter);
  if (!ids.length) return null;
  const name = (id: string) => starterName(id, installed.find((p) => p.id === id)?.name ?? id);
  const left = ids.filter((id) => ["waiting", "installing"].includes(starter[id].state)).length;
  const failed = ids.filter((id) => starter[id].state === "failed");
  if (left) return { state: "pending" as const, text: t("正在后台安装（还剩 {n} 个）", { n: left }) };
  if (failed.length) return { state: "off" as const, text: t("有 {n} 个没装上，可以在设置 → 插件里再装", { n: failed.length }) };
  return { state: "ok" as const, text: t("已安装：{names}", { names: ids.map(name).join(t("、")) }) };
}

function Status({ state, label, text }: { state: "ok" | "pending" | "off"; label: string; text: Record<"ok" | "pending" | "off", string> }) {
  return (
    <li className="flex items-center gap-2.5">
      <span className="grid size-4 place-items-center">
        {state === "ok" ? (
          <Check size={15} strokeWidth={2.5} className="text-ok" />
        ) : (
          <span className={`size-2 rounded-full ${state === "pending" ? "bg-faint" : "bg-track"}`} />
        )}
      </span>
      <span className="w-16 font-medium [&:lang(en)]:w-24">{label}</span>
      <span className="text-muted">{text[state]}</span>
    </li>
  );
}
