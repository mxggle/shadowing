// The settings pages that are mostly rows: 通用, AI 功能 and 关于 (快捷键 and 插件 have their own files).
import { getVersion } from "@tauri-apps/api/app";
import { AlertTriangle, ChevronDown, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { featureReady, setupKey } from "../../lib/aiReady";
import { api, type Appearance, type Feature } from "../../lib/api";
import { t, tk } from "../../lib/i18n";
import { isWindows } from "../../lib/platform";
import { useApp } from "../../store";
import { Button, Select, TextLink } from "../ui";
import { ActionRow, Group, Intro, Row } from "./parts";
import { ProviderSetup } from "./ProviderSetup";
import { RecordingsRow } from "./Recordings";
import { LanguageSelect } from "../LanguageSelect";
import { SupportCard } from "../SupportEntry";

/** 通用: language, appearance, where recordings live, and the guided tours. */
export function GeneralPage() {
  const appearance = useApp((s) => s.settings.appearance);
  return (
    <>
      <Group>
        <Row title={t("界面语言")}>
          <LanguageSelect className="w-[180px] shrink-0" />
        </Row>
        <Row title={t("外观")}>
          <Select
            aria-label={t("外观")}
            className="w-[180px] shrink-0"
            value={appearance}
            onChange={(e) => useApp.getState().setAppearance(e.target.value as Appearance)}
          >
            <option value="system">{t("跟随系统")}</option>
            <option value="light">{t("浅色")}</option>
            <option value="dark">{t("深色")}</option>
          </Select>
        </Row>
      </Group>
      <Group title={t("录音")}>
        <RecordingsRow />
      </Group>
      <Group title={t("入门")}>
        <ActionRow
          title={t("示例练习")}
          description={t("用一段约 30 秒的示例音频，练一遍播放、放慢、循环和跟读。")}
          action={t("开始")}
          onClick={() => void useApp.getState().startPractice()}
        />
        <ActionRow
          title={t("AI 设置向导")}
          description={t("一步步设置转写和句子解释，最后用示例音频试一次。")}
          action={t("打开")}
          onClick={() => useApp.getState().setWizardOpen(true)}
        />
      </Group>
    </>
  );
}

const FEATURES: { feature: Feature; title: string; description: string }[] = [
  { feature: "transcribe", title: tk("转写"), description: tk("把没有字幕的音频变成带时间的句子，就能点句循环。") },
  { feature: "chat", title: tk("句子解释"), description: tk("用于解释句子（翻译、生词、语法）和 AI 校对字幕（找出可能听错的字）。") },
];

/** AI 功能: one box per feature saying what it uses now; the service, key and model open below it. */
export function AiPage() {
  return (
    <>
      <Intro>
        {isWindows
          ? t("不设置也能正常播放、循环和使用字幕。API Key 保存在 Windows 凭据管理器里，只在这台电脑上使用。")
          : t("不设置也能正常播放、循环和使用字幕。API Key 只保存在这台 Mac 上，放在应用自己的文件夹里。")}{" "}
        <TextLink className="text-[12px]" onClick={() => useApp.getState().setWizardOpen(true)}>
          {t("不知道选哪个？用设置向导")}
        </TextLink>
      </Intro>
      <div className="mt-5 flex flex-col gap-3">
        {FEATURES.map((f) => (
          <FeatureBox key={f.feature} {...f} />
        ))}
      </div>
    </>
  );
}

/**
 * A feature, closed to one line (what it does, which service and model it uses). It starts open
 * only when a service is picked but not finished, since that is the one thing to do here.
 */
function FeatureBox({ feature, title, description }: { feature: Feature; title: string; description: string }) {
  const ai = useApp((s) => s.ai)!;
  const local = useApp((s) => s.local);
  const choice = ai.config[feature];
  const preset = ai.presets.find((p) => p.id === choice.provider);
  const ready = featureReady(feature, ai, local);
  const trouble = useApp((s) => s.aiTrouble[feature]?.setup) === setupKey(feature, ai.config);
  const [open, setOpen] = useState(() => !!preset && !ready);
  const status = !preset ? t("不使用") : ready ? `${preset.name} · ${choice.model}` : t("{name}，还没设置好", { name: preset.name });
  return (
    <section className="rounded-[12px] shadow-[inset_0_0_0_1px_var(--line)]">
      <button
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex w-full items-center gap-4 px-4 py-3 text-left ${open ? "rounded-t-[12px]" : "rounded-[12px]"} transition-[background-color] duration-150 hover:bg-hover`}
      >
        <div className="min-w-0 flex-1">
          <h4 className="text-[13px] font-medium">{t(title)}</h4>
          <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{t(description)}</p>
        </div>
        <span className={`flex max-w-[45%] shrink-0 items-center gap-1.5 text-[12px] ${preset && (!ready || trouble) ? "text-warn" : "text-muted"}`}>
          {ready && (trouble ? <AlertTriangle size={13} aria-label={t("上次检查没有通过")} className="shrink-0" /> : <span className="size-1.5 shrink-0 rounded-full bg-ok" />)}
          <span className="truncate">{status}</span>
          <ChevronDown size={14} className={`shrink-0 text-faint transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      {open && (
        <div className="animate-fade-in border-t border-line px-4 pt-1 pb-4">
          <ProviderSetup feature={feature} />
        </div>
      )}
    </section>
  );
}

/** 关于: this version and updates, what's new, and writing to the developer. */
export function AboutPage() {
  return (
    <>
      <Group>
        <UpdateRow />
        <ActionRow
          title={t("新功能")}
          description={t("每个版本加了什么、改了什么。")}
          action={t("查看")}
          onClick={() => useApp.getState().setNewsOpen(true)}
        />
      </Group>
      <Group>
        <ActionRow
          title={t("意见反馈")}
          description={t("遇到问题、想要什么功能，直接写给开发者。")}
          action={t("写反馈")}
          onClick={() => useApp.getState().setFeedbackOpen(true)}
        />
        <Row title={t("作者：{author}", { author: "@szyproto" })}>
          <Button onClick={() => void api.support.openAuthorX().catch(() => {})}>
            X
            <ExternalLink size={12} strokeWidth={1.75} className="text-muted" />
          </Button>
        </Row>
      </Group>
      <SupportCard className="mt-6" />
    </>
  );
}

/** This version, and 检查更新 (also in the app menu); the answer shows here and in the floating notice. */
function UpdateRow() {
  const update = useApp((s) => s.update);
  const [version, setVersion] = useState("");
  useEffect(() => void getVersion().then(setVersion), []);
  const status =
    update.state === "checking"
      ? t("正在检查…")
      : update.state === "latest"
        ? t("已是最新版本")
        : update.state === "available" || update.state === "installing"
          ? t("新版本 {version} 可以更新", { version: update.version })
          : update.state === "failed"
            ? update.message
            : t("打开应用时会自动检查。");
  return (
    <Row
      title={
        <>
          Shadowing <span className="font-mono tabular">{version}</span>
        </>
      }
      description={status}
    >
      {update.state === "available" ? (
        <Button primary onClick={() => void useApp.getState().installUpdate()}>
          {t("更新并重新打开")}
        </Button>
      ) : (
        <Button disabled={update.state === "checking" || update.state === "installing"} onClick={() => void useApp.getState().checkUpdate(true)}>
          {t("检查更新")}
        </Button>
      )}
    </Row>
  );
}
