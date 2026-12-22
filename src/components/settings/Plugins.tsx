import { useEffect, useState } from "react";
import { api, type CatalogPlugin, type PluginInfo, type PluginOffer } from "../../lib/api";
import { t } from "../../lib/i18n";
import { isWindows } from "../../lib/platform";
import { useApp } from "../../store";
import { addedPlugin, importAction } from "../../lib/pluginGuide";
import { blurb } from "../../lib/starterPlugins";
import { importFromGuide, usePluginGuide } from "../guide/PluginGuide";
import { PluginOption } from "./PluginOption";
import { Button, TextLink } from "../ui";
import { formatBytes } from "./LocalModels";
import { Listed } from "./PluginList";
import { Group, Intro } from "./parts";

/**
 * 插件: what's installed (with updates from the plugin list), the plugins in the
 * list to install with one click, and installing from a folder (for people writing one).
 */
export function PluginsSection() {
  const guide = usePluginGuide();
  const plugins = useApp((s) => s.plugins);
  const setPlugins = useApp((s) => s.setPlugins);
  const [listed, setListed] = useState<CatalogPlugin[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const loadList = async (fresh: boolean) => {
    try {
      setListed(await api.plugins.catalog(fresh));
      setListError(null);
    } catch (e) {
      setListError(String(e));
    }
  };
  useEffect(() => {
    void loadList(false);
  }, []);
  // Installed, updated or removed: the list says again what is installed.
  const changed = (list: PluginInfo[]) => {
    setPlugins(list);
    void loadList(false);
  };
  const installed = (list: PluginInfo[], requested?: string) => {
    const id = addedPlugin(plugins, list, requested);
    changed(list);
    if (id) guide.show(id, true);
  };
  const [offer, setOffer] = useState<PluginOffer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pick = async () => {
    try {
      setOffer(await api.plugins.pick());
      setError(null);
    } catch (e) {
      setOffer(null);
      setError(String(e));
    }
  };
  const install = async () => {
    try {
      const list = await api.plugins.install();
      if (offer?.replacing) changed(list);
      else installed(list);
      setError(null);
    } catch (e) {
      setError(String(e));
    }
    setOffer(null);
  };

  return (
    <>
      <Intro>
        {isWindows
          ? t("插件给应用加上额外的功能，例如粘贴 YouTube 或播客链接导入音频。插件是运行在这台电脑上的程序，只安装你信任的插件。")
          : t("插件给应用加上额外的功能，例如粘贴 YouTube 或播客链接导入音频。插件是运行在这台 Mac 上的程序，只安装你信任的插件。")}
      </Intro>
      {plugins.length > 0 && (
        <Group title={t("已安装")}>
          {plugins.map((p) => (
            <PluginRow key={p.id} plugin={p} onGuide={() => guide.show(p.id)} update={listed?.find((l) => l.id === p.id && l.update)} onChange={changed} />
          ))}
        </Group>
      )}
      <Listed plugins={listed?.filter((l) => !l.installed) ?? null} error={listError} onRetry={() => void loadList(true)} onChange={installed} />
      {guide.dialog}
      {offer ? (
        <Offer offer={offer} onInstall={() => void install()} onCancel={() => setOffer(null)} />
      ) : (
        <div className="mt-4 flex items-center gap-3 px-1">
          <TextLink className="text-[12px]" onClick={() => void pick()}>
            {t("从文件夹安装…")}
          </TextLink>
          {error && <p className="min-w-0 flex-1 text-[12px] leading-relaxed text-danger">{error}</p>}
        </div>
      )}
    </>
  );
}

/** What a picked plugin is and says it does, before anything is copied in. */
function Offer({ offer, onInstall, onCancel }: { offer: PluginOffer; onInstall: () => void; onCancel: () => void }) {
  const { runs, network } = offer.permissions;
  return (
    <div role="group" aria-label={t("安装插件")} className="mt-4 rounded-[10px] bg-fill px-4 py-3.5">
      <h4 className="flex items-baseline gap-2 text-[13px] font-medium">
        {t("安装插件「{name}」？", { name: offer.name })}
        <span className="tabular font-mono text-[11px] font-normal text-faint">{offer.version}</span>
      </h4>
      <div className="mt-1.5 flex flex-col gap-1 text-[12px] leading-relaxed text-muted">
        {offer.author && <p>{t("作者：{author}", { author: offer.author })}</p>}
        {offer.description && <p>{offer.description}</p>}
        {runs && <p>{t("它会：{runs}", { runs })}</p>}
        {offer.permissions.ai && <p>{t("用 AI：字幕由应用交给你为「句子解释」选的服务。")}</p>}
        {network.length > 0 && <p>{t("联网：{hosts}", { hosts: network.join(t("、")) })}</p>}
        {offer.replacing && <p>{t("会替换已安装的 {name}。", { name: offer.replacing })}</p>}
        <p className="text-fg">
          {isWindows ? t("插件是运行在这台电脑上的程序，可以读写你的文件。只安装你信任的插件。") : t("插件是运行在这台 Mac 上的程序，可以读写你的文件。只安装你信任的插件。")}
        </p>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button onClick={onCancel}>{t("取消")}</Button>
        <Button primary onClick={onInstall}>
          {t("安装")}
        </Button>
      </div>
    </div>
  );
}

function PluginRow({ plugin, update, onChange, onGuide }: { plugin: PluginInfo; onGuide: () => void; update?: CatalogPlugin; onChange: (list: PluginInfo[]) => void }) {
  const setPlugins = useApp((s) => s.setPlugins);
  const [confirm, setConfirm] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const upgrade = async () => {
    if (!update) return;
    setUpdating(true);
    try {
      onChange(await api.plugins.installListed(update.id));
      setError(null);
    } catch (e) {
      setError(String(e));
    }
    setUpdating(false);
  };
  const remove = async () => {
    try {
      onChange(await api.plugins.remove(plugin.id));
    } catch (e) {
      setError(String(e));
      setConfirm(false);
    }
  };
  const { name, text } = blurb(plugin);
  const detail = plugin.problem ?? error ?? text;
  return (
    // Buttons stay by the name: with its options and links under it, a plugin can be tall.
    <div className="flex items-start gap-4 py-3">
      <div className="min-w-0 flex-1">
        <h4 className="flex items-baseline gap-2 text-[13px] font-medium">
          <span className="truncate">{name}</span>
          {plugin.version && <span className="tabular font-mono text-[11px] font-normal text-faint">{plugin.version}</span>}
        </h4>
        <p className={`mt-0.5 text-[12px] leading-relaxed ${plugin.problem || error ? "text-danger" : "text-muted"}`}>{detail}</p>
        <p className="mt-0.5 text-[11px] text-faint">
          {plugin.importers.length > 0 && <>{t("可以导入：{kinds}", { kinds: plugin.importers.join(t("、")) })} · </>}
          {plugin.annotators.length > 0 && <>{t("标注句子：{kinds}", { kinds: plugin.annotators.join(t("、")) })} · </>}
          {plugin.summarizers.length > 0 && <>{t("总结：{kinds}", { kinds: plugin.summarizers.join(t("、")) })} · </>}
          {t("占用")} <span className="tabular">{plugin.bytes < 1e6 ? t("不到 1 MB") : formatBytes(plugin.bytes)}</span>
        </p>
        {plugin.settings.map((s) => (
          <PluginOption key={s.key} plugin={plugin.id} setting={s} onChange={setPlugins} onError={setError} />
        ))}
        {!plugin.problem && (
          <div className="mt-2 flex items-center gap-4">
            <TextLink onClick={onGuide}>{t("使用方法")}</TextLink>
            {plugin.importers.length > 0 && <TextLink onClick={importFromGuide}>{importAction(plugin.id)}</TextLink>}
          </div>
        )}
      </div>
      {update && !confirm && (
        <Button primary disabled={updating} onClick={() => void upgrade()}>
          {updating ? t("正在更新…") : t("更新到 {version}", { version: update.version })}
        </Button>
      )}
      {confirm ? (
        <Button primary onClick={() => void remove()}>
          {t("确定删除")}
        </Button>
      ) : (
        <Button disabled={updating} onClick={() => setConfirm(true)}>
          {t("删除")}
        </Button>
      )}
    </div>
  );
}
