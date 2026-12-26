// The browser mock's 音高对照: a made-up rise and fall over the original's
// voiced stretches (from its loudness outline), yours following it with a slip
// here and there, so the card has something to draw.
import type { Take } from "../lib/api";
import type { TakePitch } from "../lib/pitch";

export function mockPitch(take: Take): TakePitch {
  const hop = 0.01;
  const [o0, o1] = take.original;
  const n = Math.max(1, Math.round((o1 - o0) / hop));
  const peak = (k: number) => take.peaks.original[Math.round((o0 + k * hop) * 50)] ?? 0;
  const original = Array.from({ length: n }, (_, k) => (peak(k) > 40 ? Math.round(4 * Math.sin(k / 23) * 10) / 10 : null));
  const stretch = (take.mine[1] - take.mine[0]) / (o1 - o0);
  const mine = original.map((v, k) => (v === null ? null : Math.round((Math.sin(k / 41) > 0.85 ? -v : v * 0.9 + 0.3) * 10) / 10));
  return { hop, original, mine, at: original.map((_, k) => Math.round(k * hop * stretch * 100) / 100), hz: [210, 120] };
}
