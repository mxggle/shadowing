import type { Entry } from "../../lib/i18n";
import { isWindows } from "../../lib/platform";

/** The app shell, settings and things shared across screens. */
export const app: Record<string, Entry> = {
  设置: "Settings",
  "设置 ({key})": "Settings ({key})",
  "关闭 (Esc)": "Close (Esc)",
  界面语言: "Language",
  外观: "Appearance",
  浅色: "Light",
  深色: "Dark",
  跟随系统: () => (isWindows ? "Same as Windows" : "Same as Mac"),

  // Words that differ between the Mac and Windows (src/lib/wording.ts).
  "这台 Mac": "this Mac",
  这台电脑: "this PC",
};
