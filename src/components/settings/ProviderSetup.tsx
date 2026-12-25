import { Cloud, Laptop, LoaderCircle, RotateCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, type AiConfig, type Feature, type Preset } from "../../lib/api";
import { t } from "../../lib/i18n";
import { isWindows } from "../../lib/platform";
import { useApp } from "../../store";
import { serviceReady, setupKey } from "../../lib/aiReady";
import { Button } from "../ui";
import { Label, ModelPicker, TestResult, UrlField } from "./fields";
import { KeyField } from "./KeyField";
import { ChatGPTAccount } from "./ChatGPTAccount";
import { LocalModels } from "./LocalModels";
import { OpenRouterSignIn } from "./OpenRouterSignIn";

const save = (config: AiConfig) => useApp.getState().setAiConfig(config);

/**
 * Pick a service for one feature, then fill in what it needs and check it answers.
 * The setup wizard narrows the list (`only`) and hides "不使用".
 */
export function ProviderSetup({ feature, only, allowNone = true }: {
  feature: Feature;
  only?: (p: Preset) => boolean;
  allowNone?: boolean;
}) {
  const ai = useApp((s) => s.ai)!;
  const choice = ai.config[feature];
  const presets = ai.presets.filter((p) => p.features.includes(feature) && (!only || only(p)));
  const preset = presets.find((p) => p.id === choice.provider) ?? null;
  // Which local servers (Ollama, LM Studio) are running, so the choice is obvious.
  const [running, setRunning] = useState<Record<string, number>>({});
  useEffect(() => {
    if (feature !== "chat") return;
    void api.ai.detectLocal().then((list) => setRunning(Object.fromEntries(list.map((r) => [r.id, r.models]))));
  }, [feature]);

  async function pick(id: string | null) {
    if (id === choice.provider) return;
    // The model follows once the service has said which ones it has (Details).
    save(await api.ai.choose(feature, id, ""));
  }

  return (
    <div className="mt-3">
      <div role="radiogroup" aria-label={t("服务")} className="flex flex-wrap gap-1.5">
        {allowNone && (
          <Chip selected={!preset} onClick={() => void pick(null)}>
            {t("不使用")}
          </Chip>
        )}
        {presets.map((p) => (
          <Chip key={p.id} selected={p.id === preset?.id} onClick={() => void pick(p.id)}>
            {p.name}
            {p.local && p.api !== "builtin" && <Tag>{t("本机")}</Tag>}
            {p.api === "responses" && <Tag>{t("预览")}</Tag>}
            {running[p.id] !== undefined && (
              <span title={t("正在运行，有 {n} 个模型", { n: running[p.id] })} className="size-1.5 rounded-full bg-ok shadow-[0_0_0_2px_color-mix(in_oklab,var(--ok)_20%,transparent)]" />
            )}
          </Chip>
        ))}
      </div>
      {preset?.api === "builtin" && <LocalModels />}
      {preset && preset.api !== "builtin" && <Details key={preset.id} feature={feature} preset={preset} config={ai.config} />}
    </div>
  );
}

function Chip({ selected, children, onClick }: { selected: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`flex h-8 items-center gap-1.5 rounded-[8px] px-3 text-[13px] ${
        selected ? "btn-ink font-medium" : "text-fg/85 shadow-[inset_0_0_0_1px_var(--line-strong)] transition-[background-color,color,scale] duration-150 ease-snappy hover:bg-hover hover:text-fg active:scale-[0.96]"
      }`}
    >
      {children}
    </button>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="rounded-[4px] px-1 text-[11px] leading-4 opacity-70 shadow-[inset_0_0_0_1px_currentColor]">{children}</span>;
}

type TestState =
  | { kind: "idle" }
  | { kind: "running" }
  | { kind: "ok" | "warn" | "error"; text: string; sample?: string | null; reply?: string | null };

function Details({ feature, preset, config }: { feature: Feature; preset: Preset; config: AiConfig }) {
  const { model, auto } = config[feature];
  const baseUrl = config.baseUrls[preset.id] ?? preset.baseUrl;
  const hint = config.keyHints[preset.id];
  const ready = serviceReady(preset, config);
  const [models, setModels] = useState<string[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [test, setTest] = useState<TestState>({ kind: "idle" });
  const [recommended, setRecommended] = useState<string | null>(null);
  const missing = !!model && !!models?.length && !models.includes(model);
  const setup = setupKey(feature, config);

  const chooseModel = useCallback(
    async (m: string, byApp = false) => {
      if (m !== model) save(await api.ai.choose(feature, preset.id, m, byApp));
      setTest({ kind: "idle" });
    },
    [feature, preset.id, model],
  );

  const fetchModels = useCallback(async () => {
    setLoading(true);
    try {
      const { models: list, recommended: best } = await api.ai.models(preset.id, feature);
      setModels(list);
      setRecommended(best);
      setListError(null);
      // Fill in a model so it just works, and replace one we filled in that the service has dropped.
      // A local server's installed models are all fair choices.
      const pick = best ?? (preset.local ? list[0] : undefined);
      if (pick && (!model || (auto && !list.includes(model)))) void chooseModel(pick, true);
    } catch (e) {
      setModels(null);
      setListError(String(e));
    } finally {
      setLoading(false);
    }
  }, [preset, feature, model, auto, chooseModel]);

  // Fetch the list as soon as the service is reachable in principle (and again when key or address change).
  useEffect(() => {
    setTest({ kind: "idle" });
    // The old list belongs to the old key or address.
    setModels(null);
    if (ready) void fetchModels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, hint, baseUrl]);

  useEffect(() => {
    if (!models) return;
    const { aiTrouble, setAiTrouble } = useApp.getState();
    const known = aiTrouble[feature];
    // A failed test stands until the next test; what the list said goes with the list.
    if (missing && known?.setup !== setup) setAiTrouble(feature, { setup, from: "list" });
    else if (!missing && known?.from === "list") setAiTrouble(feature, null);
  }, [models, missing, feature, setup]);

  async function runTest() {
    if (!model) return setTest({ kind: "warn", text: t("请先选择一个模型") });
    setTest({ kind: "running" });
    try {
      const r = await api.ai.test(feature);
      // A real answer counts even when the service doesn't list the model.
      useApp.getState().setAiTrouble(feature, r.modelFound || r.reply ? null : { setup, from: "test" });
      if (!r.modelFound) setTest({ kind: "warn", text: t("连接成功，但没有找到模型“{model}”，请确认名称", { model }) });
      else
        setTest({
          kind: "ok",
          text: r.reply
            ? t("连接成功，{model} 用了 {seconds} 秒回答", { model, seconds: (r.millis / 1000).toFixed(1) })
            : t("连接成功，可以使用 {model}", { model }),
          sample: r.sample,
          reply: r.reply,
        });
    } catch (e) {
      useApp.getState().setAiTrouble(feature, { setup, from: "test" });
      setTest({ kind: "error", text: String(e) });
    }
  }

  const sends = preset.baseUrl
    ? feature === "transcribe"
      ? t("转写时音频会上传到 {name}", { name: preset.name })
      : t("要解释的句子会发送到 {name}", { name: preset.name })
    : feature === "transcribe"
      ? t("转写时音频会上传到你填写的地址")
      : t("要解释的句子会发送到你填写的地址");
  return (
    <div className="mt-4 grid animate-fade-in grid-cols-[64px_1fr] items-start gap-x-3 gap-y-3 border-t border-line pt-4">
      <p className="col-span-2 flex flex-col gap-1 text-[12px] text-muted">
        <span>{preset.note}</span>
        <span className="flex items-center gap-1.5 text-faint">
          {preset.local ? <Laptop size={13} /> : <Cloud size={13} />}
          {preset.local ? (isWindows ? t("在这台电脑上运行，内容不会离开本机") : t("在这台 Mac 上运行，内容不会离开本机")) : sends}
        </span>
      </p>

      {(preset.local || !preset.baseUrl) && (
        <>
          <Label>{t("地址")}</Label>
          <UrlField preset={preset} value={baseUrl} onSaved={save} />
        </>
      )}

      {preset.key === "account" && (
        <>
          <Label>{t("账号")}</Label>
          <ChatGPTAccount email={hint} onSaved={save} />
        </>
      )}

      {(preset.key === "required" || preset.key === "optional") && (
        <>
          <Label>API Key</Label>
          <div className="flex min-w-0 flex-col gap-2">
            {preset.id === "openrouter" && !hint && <OpenRouterSignIn onSaved={save} />}
            <KeyField preset={preset} hint={hint} onSaved={save} />
          </div>
        </>
      )}

      <Label>{t("模型")}</Label>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex gap-2">
          <ModelPicker value={model} models={models} recommended={recommended} waiting={!ready ? "setup" : loading && !models ? "list" : null} onChange={(m) => void chooseModel(m)} />
          <Button title={t("重新获取模型列表")} disabled={!ready || loading} onClick={() => void fetchModels()} className="w-8 px-0">
            <RotateCw size={14} className={loading ? "animate-spin" : ""} />
          </Button>
        </div>
        {missing && (
          <p className="text-[12px] text-warn">{t("{name} 的模型列表里没有“{model}”，可能已经停用，请换一个", { name: preset.name, model })}</p>
        )}
        {listError && <p className="text-[12px] break-words text-danger">{listError}</p>}
      </div>

      <span />
      <div className="flex min-w-0 items-start gap-3">
        <Button disabled={!ready || test.kind === "running"} onClick={() => void runTest()}>
          {test.kind === "running" && <LoaderCircle size={14} className="animate-spin" />}
          {t("测试连接")}
        </Button>
        {(test.kind === "ok" || test.kind === "warn" || test.kind === "error") && <TestResult kind={test.kind} text={test.text} />}
      </div>
      {test.kind === "ok" && test.reply && (
        <figure className="tint col-span-2 animate-fade-in rounded-[10px] px-3 py-2.5 text-[12px] leading-relaxed">
          <figcaption className="text-faint">{t("示例：{sample}", { sample: test.sample ?? "" })}</figcaption>
          <p className="mt-1 whitespace-pre-wrap">{test.reply}</p>
        </figure>
      )}
    </div>
  );
}
