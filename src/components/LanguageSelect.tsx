import { Globe } from "lucide-react";
import { t, tk, type Lang, type LangSetting } from "../lib/i18n";
import { useApp } from "../store";
import { Select } from "./ui";

/** Each language by its own name, whatever the interface speaks. */
const LANGUAGES: { value: Lang; label: string }[] = [
  { value: "zh", label: "简体中文" }, // i18n: keep
  { value: "zh-Hant", label: "繁體中文" }, // i18n: keep
  { value: "en", label: "English" },
  { value: "ja", label: "日本語" }, // i18n: keep
  { value: "ko", label: "한국어" }, // i18n: keep
];
const FOLLOW = tk("跟随系统");

const pick = (e: React.ChangeEvent<HTMLSelectElement>) => void useApp.getState().setUiLanguage(e.target.value as LangSetting);

/** 设置 → 通用: a language, or the system's. */
export function LanguageSelect({ className }: { className?: string }) {
  const chosen = useApp((s) => s.settings.uiLanguage);
  return (
    <Select aria-label={t("界面语言")} className={className} value={chosen} onChange={pick}>
      <option value="">{t(FOLLOW)}</option>
      <Languages />
    </Select>
  );
}

/**
 * In the corner of the welcome screens, where settings can't be opened yet. It shows the language
 * in use by its own name (not 跟随系统), so it can be found by someone who can't read the rest.
 */
export function WelcomeLanguage() {
  const lang = useApp((s) => s.lang);
  return (
    <div className="absolute top-3 right-4 z-10 flex items-center gap-1.5 text-muted">
      <Globe size={14} strokeWidth={1.9} aria-hidden />
      <Select small aria-label={t("界面语言")} className="w-[112px]" value={lang} onChange={pick}>
        <Languages />
      </Select>
    </div>
  );
}

function Languages() {
  return LANGUAGES.map((l) => (
    <option key={l.value} value={l.value}>
      {l.label}
    </option>
  ));
}
