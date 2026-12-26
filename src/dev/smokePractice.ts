// Inside the debug webview, using bundled audio, the native player and local
// subtitles only. No recording or transcription is started.
import { api } from "../lib/api";
import { debugEngine, useApp } from "../store";

interface Kit {
  check: (name: string, ok: boolean, detail?: string) => void;
  waitFor: (pred: () => boolean | Promise<boolean>, timeoutMs: number) => Promise<boolean>;
}

export async function practiceScenario({ check, waitFor }: Kit) {
  const app = useApp.getState;
  const engine = debugEngine!;
  const folder = app().folder?.root;
  const scenes = await api.sceneTracks();
  if (!scenes.length) {
    check("no scenes without an installed package", !document.querySelector('[aria-labelledby="scene-title"]') && !app().scenes.length);
    return;
  }
  const paths = scenes.map((s) => s.path);
  check("three candidate scenes", scenes.length === 3 && new Set(paths).size === 3 && scenes.every((s) => s.scene && s.kind === "audio"), paths.join(" | "));
  const coffee = scenes.find((s) => s.name.includes("Coffee"));
  const train = scenes.find((s) => s.name.includes("airport"));
  if (!coffee || !train) return check("coffee and airport scenes present", false);

  // Enter through the same scene picker and practice menu as a learner.
  const button = (root: ParentNode, label: string) =>
    Array.from(root.querySelectorAll("button")).find((b) => b.textContent?.trim().startsWith(label));
  const picker = 'dialog[aria-labelledby="scene-title"][open]';
  await waitFor(() => !!button(document, "英语情景对话") && app().scenes.length === 3, 2500);
  button(document, "英语情景对话")?.click();
  await waitFor(() => !!document.querySelector(picker), 1500);
  const scenesDialog = document.querySelector(picker);
  const choice = scenesDialog && button(scenesDialog, coffee.name);
  check("scene picker offers the coffee lesson", !!choice);
  if (!choice) return;
  choice.click();
  const loaded = await waitFor(() => !!app().error || (engine.duration > 0 && !!app().transcript), 5000);
  const lines = app().transcript?.sentences ?? [];
  const line = lines[2];
  check("coffee scene opens with six timed lines", loaded && !app().error && lines.length === 6 &&
    engine.duration >= lines[5].end - 0.1 && line.text === "For here or to go?" &&
    line.end - line.start > 1 && line.end - line.start < 3,
    app().error ?? `${engine.duration.toFixed(2)}s, ${lines.length} lines, ${line?.text}`);
  if (!loaded || app().error || lines.length !== 6) return;

  const reading = 'button[aria-label="跟读"]';
  await waitFor(() => !!document.querySelector(reading), 1500);
  document.querySelector<HTMLButtonElement>(reading)?.click();
  await waitFor(() => !!button(document, "接话对练"), 1500);
  button(document, "接话对练")?.click();
  const selector = 'dialog[aria-label="接话对练"][open]';
  await waitFor(() => !!document.querySelector(selector), 1500);
  const modal = document.querySelector(selector);
  check("role picker hides the learner’s lines", !!modal?.textContent?.includes(lines[0].text) &&
    !modal.textContent.includes(lines[1].text) && app().dialoguePath === coffee.path);
  if (!modal) return;
  button(modal, "开始")?.click();
  const waiting = await waitFor(() => !!button(modal, "录一遍"), 5500);
  check("the first reply waits for explicit recording", waiting && !app().rec &&
    !modal.textContent?.includes(lines[1].text) && !(await engine.statusNow()).playing);
  button(modal, "看台词")?.click();
  check("the learner can reveal their line", await waitFor(() => !!modal.textContent?.includes(lines[1].text), 1000));
  modal.querySelector<HTMLButtonElement>('button[title="关闭"]')?.click();
  check("closing the dialog releases the player", await waitFor(() => !app().dialoguePath && !modal.isConnected, 1500));

  app().setPlugins(await api.plugins.setEnabled("shadowing-phrases", false));
  check("disabled package hides the entry and persists", await waitFor(async () =>
    !button(document, "跨节目听辨") && !!(await api.plugins.list()).find((p) => p.id === "shadowing-phrases")?.disabled, 1800));
  app().setPlugins(await api.plugins.setEnabled("shadowing-phrases", true));
  check("listening switch restores the entry", await waitFor(() => !!button(document, "跨节目听辨"), 1500));

  // Use a nonzero start so playing from the start of the track would fail.
  if (!app().openDialogue()) return check("dialogue opens", false);
  try {
    app().playPartner(line.start, line.end);
    const started = await waitFor(async () => {
      const s = await engine.statusNow();
      return s.path === coffee.path && s.playing && s.time >= line.start + 0.05 && s.time < line.start + 0.8;
    }, 2500);
    const ended = started && await waitFor(async () => !(await engine.statusNow()).playing, 5000);
    // Wait beyond the next cue's start to catch an accidental continuation.
    await new Promise((resolve) => setTimeout(resolve, 300));
    const s = await engine.statusNow();
    check("partner plays only the selected line", ended && s.path === coffee.path && !s.playing &&
      Math.abs(s.time - line.end) < 0.05 && s.time < lines[3].start && !app().rec && !app().playingTake,
      `started=${started}, ended=${ended}, t=${s.time.toFixed(3)} expected ${line.end}`);
  } finally {
    app().stopDialogue(true);
  }
  check("dialogue releases the player", !app().dialoguePath && !app().rec && !app().playingTake);

  // Preview a different file without loading it into the main player.
  const hits = await api.phraseSearch([...paths, coffee.path], "  TO  ");
  const here = hits.find((h) => h.path === coffee.path);
  const away = hits.find((h) => h.path === train.path);
  check("phrase search finds the first matching line in each scene once", hits.length === 2 &&
    here?.index === 2 && here.text === line.text && here.start === line.start && here.end === line.end &&
    away?.index === 0 && away.text.includes("train to the airport"), JSON.stringify(hits));
  if (!away) return;
  const before = await engine.statusNow();
  try {
    const seconds = await api.phrasePreview(away);
    check("preview duration matches the airport line", Math.abs(seconds - (away.end - away.start)) < 0.1 && seconds > 3, `${seconds.toFixed(3)}s`);
    await new Promise((resolve) => setTimeout(resolve, 180));
    await api.phraseStop();
    const after = await engine.statusNow();
    check("preview leaves the coffee scene and library unchanged", after.path === coffee.path && !after.playing &&
      Math.abs(after.time - before.time) < 0.05 && app().folder?.root === folder && !app().playingTake);
    const rejected = await api.phrasePreview({ ...away, text: line.text }).then(() => false, () => true);
    check("a stale phrase cannot play a different line", rejected);
  } finally {
    await api.phraseStop();
  }
}
