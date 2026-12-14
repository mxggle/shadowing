// 意见反馈 screenshots: at most three, each made small enough that three fit in one request to the
// endpoint (site/api/feedback.mjs, which Vercel caps at 4.5 MB). The same limits are checked in Rust
// (src-tauri/src/feedback.rs) and by the endpoint. Pasted, dropped or picked images are redrawn on a
// canvas: PNG when that is small enough (sharp text), else JPEG, smaller still until it fits.

export const MAX_SHOTS = 3;
/** Bytes of one image as sent (before base64). */
export const MAX_SHOT_BYTES = 900_000;
/** The longest side to start from: a Retina screenshot stays readable. */
const LONGEST = 2400;

export interface Shot {
  id: string;
  type: "image/png" | "image/jpeg";
  /** Base64, no data: prefix. */
  data: string;
}

/** How many of `incoming` still fit next to `have`. */
export const room = (have: number, incoming: number) => Math.max(0, Math.min(incoming, MAX_SHOTS - have));

/** `w`×`h` scaled down (never up) so its longest side is at most `longest`. */
export function fitWithin(w: number, h: number, longest: number): { w: number; h: number } {
  const scale = Math.min(1, longest / Math.max(w, h, 1));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/** Bytes behind a base64 string. */
export const base64Bytes = (b64: string) => Math.floor((b64.length * 3) / 4) - (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0);

/** Files that look like images, by type or (for a dropped file without one) by name. */
export const isImage = (name: string, type = "") =>
  type.startsWith("image/") || /\.(png|jpe?g|gif|webp|heic|heif|bmp|tiff?)$/i.test(name);

/** The image's pixels, or null when the WebView can't read it. Through a data: URL, which the app's
 * CSP allows for images (blob: it doesn't). */
function load(blob: Blob): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(null);
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = String(reader.result);
    };
    reader.readAsDataURL(blob);
  });
}

const encode = (canvas: HTMLCanvasElement, type: Shot["type"]) => canvas.toDataURL(type, 0.85).split(",")[1] ?? "";

/** A picked, pasted or dropped image made ready to send, or null when it can't be read. */
export async function prepare(blob: Blob): Promise<Shot | null> {
  const img = await load(blob);
  if (!img) return null;
  let size = fitWithin(img.naturalWidth, img.naturalHeight, LONGEST);
  const canvas = document.createElement("canvas");
  const draw = (white: boolean) => {
    canvas.width = size.w;
    canvas.height = size.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    // JPEG has no transparency: a white page instead of black.
    if (white) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, size.w, size.h);
    }
    ctx.drawImage(img, 0, 0, size.w, size.h);
    return true;
  };
  if (!draw(false)) return null;
  const id = Math.random().toString(36).slice(2);
  const png = encode(canvas, "image/png");
  if (png && base64Bytes(png) <= MAX_SHOT_BYTES) return { id, type: "image/png", data: png };
  for (let i = 0; i < 6; i++) {
    if (!draw(true)) return null;
    const jpeg = encode(canvas, "image/jpeg");
    if (jpeg && base64Bytes(jpeg) <= MAX_SHOT_BYTES) return { id, type: "image/jpeg", data: jpeg };
    size = fitWithin(size.w, size.h, Math.round(Math.max(size.w, size.h) * 0.75));
  }
  return null;
}
