import { describe, expect, it } from "vitest";
import { centerMap, maxScale, minScale, zoomAt } from "./mapView";

describe("mind map viewport", () => {
  it("centers small maps at natural size and fits the limiting dimension of large ones", () => {
    expect(centerMap(800, 600, 500, 400, true)).toEqual({ x: 150, y: 100, scale: 1 });
    expect(centerMap(800, 600, 1600, 400, true)).toEqual({ x: 0, y: 200, scale: 0.5 });
    expect(centerMap(800, 600, 800, 1200, true)).toEqual({ x: 200, y: 0, scale: 0.5 });
    expect(centerMap(800, 600, 1600, 400, false)).toEqual({ x: -400, y: 100, scale: 1 });
  });

  it("keeps the point under the cursor fixed after dragging and zooming", () => {
    const before = { x: -230, y: 65, scale: 0.75 };
    for (const requested of [0, 0.6, 1.5, 50]) {
      const after = zoomAt(before, requested, 120, 290);
      expect(after.scale).toBe(Math.max(minScale, Math.min(maxScale, requested)));
      expect((120 - after.x) / after.scale).toBeCloseTo((120 - before.x) / before.scale);
      expect((290 - after.y) / after.scale).toBeCloseTo((290 - before.y) / before.scale);
    }
  });

  it("can fit very tall trees without jumping when zooming back in", () => {
    const fit = centerMap(800, 500, 600, 10000, true);
    expect(fit.scale).toBe(0.05);
    expect(zoomAt(fit, 0.02, 400, 250)).toEqual(fit);
    expect(zoomAt(fit, 0.06, 400, 250).scale).toBe(0.06);
  });
});
