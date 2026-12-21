import { useEffect, useState } from "react";
import { api, type PluginInfo, type PluginSetting } from "../../lib/api";
import { t } from "../../lib/i18n";
import { readingLabel } from "../../lib/pluginGuide";
import { fieldClass } from "../ui";

/** One of the plugin's own options (manifest `settings`); its words are the plugin's. */
export function PluginOption({ plugin, setting, onChange, onError }: {
  plugin: string;
  setting: PluginSetting;
  onChange: (list: PluginInfo[]) => void;
  onError: (message: string | null) => void;
}) {
  const label = (text: string) => (plugin === "furigana" || plugin === "summary" ? readingLabel(text) : text);
  const pick = async (value: string | boolean) => {
    try {
      onChange(await api.plugins.setSetting(plugin, setting.key, value));
      onError(null);
    } catch (e) {
      onError(String(e));
    }
  };
  const choices: { value: string | boolean; label: string }[] =
    setting.kind === "toggle"
      ? [
          { value: true, label: t("开") },
          { value: false, label: t("关") },
        ]
      : setting.options;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <span className="shrink-0 text-[12px] text-muted">{label(setting.label)}</span>
      {setting.kind === "text" ? (
        <TextOption value={String(setting.value)} label={label(setting.label)} onSave={(v) => void pick(v)} />
      ) : (
        <div className="tint flex min-h-7 flex-wrap rounded-[8px] p-0.5" role="radiogroup" aria-label={label(setting.label)}>
          {choices.map((o) => (
            <button
              key={String(o.value)}
              role="radio"
              aria-checked={setting.value === o.value}
              onClick={() => void pick(o.value)}
              className={`min-h-6 rounded-[6px] px-2.5 text-[12px] font-medium transition-[background-color,color] duration-150 ${
                setting.value === o.value ? "bg-raised text-fg shadow-[inset_0_0_0_1px_var(--line)]" : "text-muted hover:text-fg"
              }`}
            >
              {label(o.label)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** A text option, saved when you leave the field or press Return. */
function TextOption({ value, label, onSave }: { value: string; label: string; onSave: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const save = () => draft !== value && onSave(draft);
  return (
    <input
      aria-label={label}
      value={draft}
      maxLength={200}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === "Enter" && save()}
      className={`${fieldClass} max-w-[240px]`}
    />
  );
}
