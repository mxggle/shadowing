// The interface text in the Rust code: every `tr!("中文", "English", …)`, `i18n::pick("中文", "English")`
// and `Text::new("中文", "English")` (service and model names and notes, ai/providers.rs),
// as { zh, en, file } (an `os("Mac", "Windows")` argument gives both, a `const` is looked up in its file).
// The other languages' Rust text is in src-tauri/i18n/<lang>.json, keyed by the Chinese; src/lib/i18nRust.test.ts
// checks every string here has an entry, and scripts/i18n-hant.mjs fills in the Traditional Chinese.

/** Reads a Rust string literal at `i` ("…" or r#"…"#); null when there is none. */
function literal(src, i) {
  const raw = /^r(#*)"/.exec(src.slice(i, i + 10));
  if (raw) {
    const close = `"${raw[1]}`;
    const start = i + raw[0].length;
    const end = src.indexOf(close, start);
    return { value: src.slice(start, end), end: end + close.length };
  }
  if (src[i] !== '"') return null;
  let out = "";
  let j = i + 1;
  while (src[j] !== '"') {
    if (src[j] === "\\") {
      const c = src[j + 1];
      if (c === "n") out += "\n";
      else if (c === "t") out += "\t";
      else if (c === "\n") {
        // A line continuation: the break and the next line's indent are left out.
        j += 2;
        while (/\s/.test(src[j])) j++;
        continue;
      } else if (c === "u") {
        const m = /^\\u\{([0-9a-fA-F]+)\}/.exec(src.slice(j));
        out += String.fromCodePoint(parseInt(m[1], 16));
        j += m[0].length;
        continue;
      } else out += c;
      j += 2;
    } else out += src[j++];
  }
  return { value: out, end: j + 1 };
}

const skip = (src, i) => {
  for (;;) {
    while (/\s|,/.test(src[i] ?? "")) i++;
    if (src.startsWith("//", i)) i = src.indexOf("\n", i);
    else return i;
  }
};

/** One argument: its text(s) (two for `os(…)`), or null when it's something else. */
function argument(src, i, consts) {
  i = skip(src, i);
  const lit = literal(src, i);
  if (lit) return { values: [lit.value], end: lit.end };
  const os = /^(?:crate::i18n::|i18n::)?os\(/.exec(src.slice(i, i + 20));
  if (os) {
    const mac = argument(src, i + os[0].length, consts);
    const win = mac && argument(src, mac.end, consts);
    if (!win) return null;
    return { values: [...mac.values, ...win.values], end: src.indexOf(")", win.end) + 1 };
  }
  const name = /^[A-Z_][A-Z0-9_]*/.exec(src.slice(i));
  if (name && consts.has(name[0])) return { values: [consts.get(name[0])], end: i + name[0].length };
  return null;
}

/** The `const NAME: &str = "…";` in a file. */
function constants(src) {
  const out = new Map();
  for (const m of src.matchAll(/const ([A-Z_][A-Z0-9_]*): &str = /g)) {
    const lit = literal(src, m.index + m[0].length);
    if (lit) out.set(m[1], lit.value);
  }
  return out;
}

/** The strings in one file's source. */
export function rustStrings(src, file = "") {
  const consts = constants(src);
  const out = [];
  for (const m of src.matchAll(/(?<![\w:])(?:tr!|(?:crate::)?(?:i18n::)?pick|Text::new)\(/g)) {
    if (src.slice(Math.max(0, m.index - 3), m.index) === "fn ") continue;
    // A bare pick( is ours only where the file imports it (bilingual.rs has a pick of its own).
    if (m[0] === "pick(" && !/use crate::i18n::(\{[^}]*\b)?pick\b/.test(src)) continue;
    const zh = argument(src, m.index + m[0].length, consts);
    const en = zh && argument(src, zh.end, consts);
    if (!zh || !en) continue;
    zh.values.forEach((value, k) => out.push({ zh: value, en: en.values[k] ?? en.values[0], file }));
  }
  return out;
}

/** Slots in a Rust format string: names, or #0, #1… for `{}`; `{{` and `}}` are text. */
export function rustSlots(template) {
  const out = [];
  let n = 0;
  for (const m of template.replace(/\{\{|\}\}/g, "").matchAll(/\{([^{}]*)\}/g)) {
    const name = m[1].split(":")[0];
    out.push(name === "" ? `#${n++}` : name);
  }
  return out.sort();
}
