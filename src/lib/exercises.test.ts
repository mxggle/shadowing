import { describe, expect, it } from "vitest";
import type { PluginInfo } from "./api";
import { exercise } from "./exercises";
import phrases from "../../plugins/phrases/exercise.json";
import manifest from "../../plugins/phrases/manifest.json";
import { annotationKey } from "./annotations";
import { linkSites } from "./imports";

describe("only installed and enabled payloads can contribute", () => {
  it("does not infer installation from a known id or a legacy preference", () => {
    for (const disabledPracticePlugins of [undefined, [], ["pitch"], ["dialogue", "pitch", "phrases", "scenes"]]) {
      const old = { disabledPracticePlugins, takePitch: true, plugins: [] as PluginInfo[] };
      for (const kind of ["dialogue", "pitch", "phrases", "scenes"] as const)
        expect(exercise(old.plugins, kind)).toBeUndefined();
    }
    expect(exercise([manifest as unknown as PluginInfo], "phrases")).toBeUndefined();
  });

  it("uses the plan regardless of author or id, and excludes disabled or broken plugins", () => {
    const p = { ...manifest, id: "community", exercise: phrases, annotators: ["A"], importers: ["Site"], settings: [] } as unknown as PluginInfo;
    expect(exercise([p], "phrases")).toEqual(phrases);
    expect(exercise([p], "pitch")).toBeUndefined();
    for (const blocked of [{ ...p, disabled: true }, { ...p, problem: "broken" }]) {
      expect(exercise([blocked], "phrases")).toBeUndefined();
      expect(linkSites([blocked])).toEqual([]);
      expect(annotationKey([blocked])).toBe("");
    }
  });
});
