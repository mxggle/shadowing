// 请开发者喝杯咖啡: its copy, the WeChat code and which way the sheet opens. The Buy Me a Coffee
// link itself is fixed in Rust (src-tauri/src/support.rs); the webview only asks to open it.
// Never opens on its own and never sits over practice: a quiet button in the top bar and a card at
// the bottom of the welcome screen, 学习记录, settings (版本) and 新功能. Thankful, not commercial,
// and never the developer's name (the QR picture is cropped to the code alone).
import { tk, type Lang } from "./i18n";

/**
 * Served from public/. A replacement gets a new file name, so a cached copy is never shown
 * in place of the new code.
 */
export const WECHAT_QR = "/support/wechat-coffee-2026-12-13b.jpg";

/** Chinese keys; t() gives the interface language where they're shown. */
export const SUPPORT = {
  title: tk("请开发者喝杯咖啡"),
  description: tk(
    "Shadowing 免费、没有广告，由开发者业余时间一个人维护。如果它帮你听懂了更多、说得更顺了，可以请开发者喝杯咖啡。不请也完全没关系，你常回来跟读就是最大的鼓励。",
  ),
  cardSubtitle: tk("免费、无广告，由独立开发者业余维护。"),
  buyMeACoffee: tk("通过 Buy Me a Coffee 支持"),
  wechatAction: tk("微信扫码"),
  wechatLabel: tk("或使用微信扫码"),
  qrAlt: tk("请开发者喝咖啡的微信赞赏码"),
  scanHint: tk("打开手机微信的「扫一扫」，对着屏幕扫这个码。"),
  done: tk("好的"),
} as const;

/**
 * Whether the sheet shows the WeChat code straight away, under Buy Me a Coffee. Simplified Chinese
 * only (in mainland China WeChat may be all there is); in other languages it's one click away.
 */
export const wechatFirst = (lang: Lang) => lang === "zh";
