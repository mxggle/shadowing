import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { api, type CatalogPlugin } from "../../lib/api";
import { t } from "../../lib/i18n";
import { aboutSize } from "../../lib/imports";
import { isWindows, shortcut } from "../../lib/platform";
import { blurb, starterPlugins, suggested } from "../../lib/starterPlugins";
import { useApp } from "../../store";
import { Button, TextLink } from "../ui";

/**
 * 新手引导的「插件」一步: the official plugins that suit the language learnt, the useful ones
 * already checked. 安装并继续 installs them in the background (one after another) and moves on;
 * nothing checked, the button says 跳过. Third-party plugins stay in 设置 → 插件, where
 * each one says what it will do before it's installed.
 */
export function PluginStep({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const language = useApp((s) => s.guide.language);
  const installed = useApp((s) => s.plugins);
  const starter = useApp((s) => s.starter);
  const [list, setList] = useState<CatalogPlugin[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const load = async () => {
    setError(null);
    try {
      const offered = starterPlugins(await api.plugins.catalog(false), language);
      setList(offered);
      setPicked(new Set(offered.filter((p) => suggested(p, language) && !useApp.getState().starter[p.id]).map((p) => p.id)));
    } catch (e) {
      setError(String(e));
    }
  };
  useEffect(() => {
    void load();
    // Read once per visit to the step; the language can't change while it's open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const has = (p: CatalogPlugin) => !!p.installed || installed.some((i) => i.id === p.id);
  const toInstall = (list ?? []).filter((p) => picked.has(p.id) && !has(p));
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    setPicked(next);
  };
  const go = () => {
    if (toInstall.length) void useApp.getState().installStarter(toInstall.map((p) => p.id));
    onNext();
  };

  return (
    <section className="mx-auto flex w-full max-w-[600px] flex-col">
      <h1 className="font-heading text-[26px] leading-[1.3] font-semibold tracking-[-0.01em]">{t("加几个插件")}</h1>
      <p className="mt-5 text-[13px] leading-relaxed text-muted">
        {t("插件给 Shadowing 加上更多用法：从网上的视频、播客导入音频，给句子标上读音。勾上想要的，会在后台装好。")}
      </p>

      <div className="mt-4">
        {error ? (
          <p className="flex items-baseline gap-3 text-[12px] text-muted">
            <span className="min-w-0 break-words">{error}</span>
            <TextLink className="shrink-0 text-[12px]" onClick={() => void load()}>
              {t("再试一次")}
            </TextLink>
          </p>
        ) : !list ? (
          <p className="text-[12px] text-faint">{t("读取插件列表…")}</p>
        ) : list.length === 0 ? (
          <p className="text-[12px] text-faint">{t("暂时没有适合这台电脑的插件。")}</p>
        ) : (
          <ul className="flex flex-col rounded-[14px] px-4 shadow-[inset_0_0_0_1px_var(--line-strong)]">
            {list.map((p) => (
              <Row key={p.id} plugin={p} on={picked.has(p.id)} have={has(p)} state={starter[p.id]?.state} onToggle={() => toggle(p.id)} />
            ))}
          </ul>
        )}
        {!!list?.length && (
          <p className="mt-3 text-[12px] leading-relaxed text-faint">
            {isWindows
              ? t("这些都是 Shadowing 官方插件，是运行在这台电脑上的程序。")
              : t("这些都是 Shadowing 官方插件，是运行在这台 Mac 上的程序。")}
          </p>
        )}
      </div>

      <footer className="mt-8 flex items-center gap-2 border-t border-line pt-4">
        <Button onClick={onBack}>{t("上一步")}</Button>
        <p className="min-w-0 flex-1 text-right text-[12px] text-faint">{t("以后在设置（{key}）→ 插件里随时装或删", { key: shortcut("⌘,") })}</p>
        <Button primary={toInstall.length > 0} onClick={go}>
          {toInstall.length > 0 ? t("安装并继续") : t("跳过")}
        </Button>
      </footer>
    </section>
  );
}

function Row({ plugin, on, have, state, onToggle }: {
  plugin: CatalogPlugin;
  on: boolean;
  have: boolean;
  state: "waiting" | "installing" | "done" | "failed" | undefined;
  onToggle: () => void;
}) {
  const { name, text } = blurb(plugin);
  const hosts = plugin.permissions.network;
  const facts = [aboutSize(plugin.size), hosts.length ? t("联网：{hosts}", { hosts: hosts.join(t("、")) }) : t("不联网")].filter(Boolean);
  // On its way (picked a moment ago, then back here): it can't be unpicked any more.
  const busy = state === "waiting" || state === "installing";
  const fixed = have || busy;
  return (
    <li className="border-b border-line last:border-b-0">
      <label className={`flex gap-3 py-3.5 ${fixed ? "" : "cursor-pointer"}`}>
        <input type="checkbox" checked={fixed || on} disabled={fixed} onChange={onToggle} className="mt-[3px] size-3.5 shrink-0 accent-fg" />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="text-[14px] font-medium">{name}</span>
            <span className="ml-auto shrink-0 text-[12px] text-faint">
              {have ? (
                <span className="flex items-center gap-1 text-ok">
                  <Check size={13} strokeWidth={2.5} /> {t("已安装")}
                </span>
              ) : busy ? (
                t("正在安装…")
              ) : null}
            </span>
          </span>
          <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{text}</span>
          <span className="mt-0.5 block text-[11px] text-faint">{facts.join(" · ")}</span>
          {state === "failed" && !have && <span className="mt-1 block text-[12px] text-danger">{t("上次没装上，勾上再试一次。")}</span>}
        </span>
      </label>
    </li>
  );
}
