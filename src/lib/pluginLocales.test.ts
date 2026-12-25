// The official plugins say everything in every interface language: each text in a manifest that
// people see has an entry in its `locales` (src-tauri/src/plugins/locales.rs), and so does what
// the plugin list on the website shows.
import { describe, expect, it } from "vitest";
import { LANGS } from "./i18n";
import list from "../../site/plugins.json";

interface Manifest {
  name: string;
  description: string;
  permissions: { runs: string };
  contributes: {
    importers?: { title: string }[];
    annotators?: { title: string }[];
    summarizers?: { title: string }[];
    settings?: { label: string; options?: { label: string }[] }[];
  };
  locales: Record<string, Record<string, string>>;
}
const MANIFESTS = import.meta.glob<Manifest>("../../plugins/*/manifest.json", { import: "default", eager: true });
const OTHERS = LANGS.filter((l) => l !== "zh");
const chinese = (texts: string[]) => [...new Set(texts)].filter((s) => /[㐀-鿿]/.test(s)).sort();

describe("the official plugins in every language", () => {
  for (const [path, m] of Object.entries(MANIFESTS)) {
    it(path.split("/").at(-2)!, () => {
      const c = m.contributes;
      const titles = [...(c.importers ?? []), ...(c.annotators ?? []), ...(c.summarizers ?? [])].map((x) => x.title);
      const options = (c.settings ?? []).flatMap((s) => [s.label, ...(s.options ?? []).map((o) => o.label)]);
      const texts = chinese([m.name, m.description, m.permissions.runs, ...titles, ...options]);
      for (const lang of OTHERS) expect(Object.keys(m.locales[lang] ?? {}).sort(), lang).toEqual(texts);
    });
  }

  it("the plugin list", () => {
    for (const p of list.plugins.filter((p) => p.official)) {
      const locales: Record<string, Record<string, string>> = p.locales as object as Record<string, Record<string, string>>;
      const texts = chinese([p.name, p.description, p.permissions.runs, ...(p.imports ?? [])]);
      for (const lang of OTHERS) expect(Object.keys(locales[lang] ?? {}).sort(), `${p.id} ${lang}`).toEqual(texts);
    }
  });
});
