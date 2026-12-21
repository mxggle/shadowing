import { useState } from "react";
import { api, type CatalogPlugin, type PluginInfo } from "../../lib/api";
import { t } from "../../lib/i18n";
import { aboutSize } from "../../lib/imports";
import { isWindows } from "../../lib/platform";
import { Button, TextLink } from "../ui";
import { Group } from "./parts";

/** 可以安装: the plugins in the list on the website not installed yet. */
export function Listed({ plugins, error, onRetry, onChange }: {
  plugins: CatalogPlugin[] | null;
  error: string | null;
  onRetry: () => void;
  onChange: (list: PluginInfo[], id: string) => void;
}) {
  if (error) {
    return (
      <p className="mt-6 flex items-baseline gap-3 px-1 text-[12px] text-muted">
        {error}
        <TextLink className="text-[12px]" onClick={onRetry}>
          {t("再试一次")}
        </TextLink>
      </p>
    );
  }
  if (!plugins) return <p className="mt-6 px-1 text-[12px] text-faint">{t("读取插件列表…")}</p>;
  if (plugins.length === 0) return null;
  return (
    <Group title={t("可以安装")}>
      {plugins.map((p) => (
        <ListedRow key={p.id} plugin={p} onChange={onChange} />
      ))}
    </Group>
  );
}

/** A plugin from the list: what it is; 安装 first shows what it will do, then installs. */
function ListedRow({ plugin, onChange }: { plugin: CatalogPlugin; onChange: (list: PluginInfo[], id: string) => void }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { runs, network } = plugin.permissions;
  const install = async () => {
    setBusy(true);
    try {
      onChange(await api.plugins.installListed(plugin.id), plugin.id);
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };
  const facts = [
    plugin.imports.length > 0 ? t("可以导入：{kinds}", { kinds: plugin.imports.join(t("、")) }) : null,
    plugin.official ? t("Shadowing 官方插件") : t("作者：{author}", { author: plugin.author }),
    aboutSize(plugin.size),
  ].filter(Boolean);
  return (
    <div className="py-3">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h4 className="flex items-baseline gap-2 text-[13px] font-medium">
            <span className="truncate">{plugin.name}</span>
            <span className="tabular font-mono text-[11px] font-normal text-faint">{plugin.version}</span>
          </h4>
          <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{plugin.description}</p>
          <p className="mt-0.5 text-[11px] text-faint">{facts.join(" · ")}</p>
        </div>
        {!confirm && <Button onClick={() => setConfirm(true)}>{t("安装")}</Button>}
      </div>
      {confirm && (
        <div className="mt-2 rounded-[10px] bg-fill px-4 py-3">
          <div className="flex flex-col gap-1 text-[12px] leading-relaxed text-muted">
            {runs && <p>{t("它会：{runs}", { runs })}</p>}
            {plugin.permissions.ai && <p>{t("用 AI：字幕由应用交给你为「句子解释」选的服务。")}</p>}
            {network.length > 0 ? <p>{t("联网：{hosts}", { hosts: network.join(t("、")) })}</p> : <p>{t("不联网。")}</p>}
            <p className="text-fg">
              {isWindows ? t("插件是运行在这台电脑上的程序，可以读写你的文件。只安装你信任的插件。") : t("插件是运行在这台 Mac 上的程序，可以读写你的文件。只安装你信任的插件。")}
            </p>
            {error && <p className="text-danger">{error}</p>}
          </div>
          <div className="mt-2.5 flex justify-end gap-2">
            <Button disabled={busy} onClick={() => setConfirm(false)}>
              {t("取消")}
            </Button>
            <Button primary disabled={busy} onClick={() => void install()}>
              {busy ? t("正在安装…") : t("安装")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
