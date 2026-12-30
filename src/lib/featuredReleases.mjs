// Shared with the Node release script. Keep the feature release visible through
// successive patches. Fall back to the previous entry for partial histories.
export function featuredReleases([latest, ...older]) {
  if (!latest) return [];
  const previous = older.find((r) => r.version.endsWith(".0")) ?? older[0];
  return previous ? [latest, previous] : [latest];
}

// Preserve the Markdown, including dates, section headings and nested lists.
// Ignore drafts, later releases (when rebuilding an older tag) and footer links.
export function updateNotes(markdown, version) {
  const sections = markdown.split(/^\[[^\]]+\]: /m, 1)[0].split(/(?=^## \[)/m)
    .map((text) => ({ version: /^## \[(\d+\.\d+\.\d+)\]/.exec(text)?.[1], text: text.trim() }))
    .filter((r) => r.version);
  const start = sections.findIndex((r) => r.version === version);
  if (start < 0) throw new Error(`Missing release ${version}`);
  const selected = featuredReleases(sections.slice(start));
  for (const r of selected) {
    if (!/^[-*] /m.test(r.text)) throw new Error(`Empty release ${r.version}`);
  }
  return selected.map((r) => r.text).join("\n\n");
}
