import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { syncPlugins } from "./site-sync.mjs";
import { problems } from "./check-plugin-list.mjs";
import { createHash } from "node:crypto";

it("packages three optional plans and derives the catalog from both release assets", () => {
  const dir = mkdtempSync(join(tmpdir(), "shadowing-release-"));
  const run = (...args) => execFileSync(process.platform === "win32" ? "python" : "python3",
    ["scripts/exercise-package.py", ...args], { stdio: "pipe" });
  try {
    const entries = readFileSync("scripts/release-plugins.sh", "utf8").match(/release_plugins=\(([^)]*)\)/)[1].split(/\s+/);
    const manifests = {};
    const assets = [];
    expect(entries.some((entry) => entry.includes("scenes"))).toBe(false);
    for (const entry of entries) {
      const [folder, name] = entry.split(":");
      const manifest = JSON.parse(readFileSync("plugins/" + folder + "/manifest.json", "utf8"));
      if (!manifest.contributes.exercise) continue;
      manifests[name] = { folder, manifest };
      for (const os of ["macos-arm64", "windows-x86_64"]) {
        const zip = ["Shadowing", name, "plugin", manifest.version, os].join("-") + ".zip";
        const path = join(dir, zip);
        run(folder, path);
        run(folder, path, "--verify");
        const bytes = readFileSync(path);
        const digest = "sha256:" + createHash("sha256").update(bytes).digest("hex");
        assets.push({ name: zip, size: bytes.length, digest });
      }
    }
    const list = syncPlugins({ version: 1, plugins: [] }, { tagName: "v0.34.1", assets }, manifests, "2026-12-26");
    expect(problems(list)).toEqual([]);
    expect(list.plugins.map((p) => p.id).sort()).toEqual(["shadowing-dialogue", "shadowing-phrases", "shadowing-pitch"]);
    for (const p of list.plugins) {
      expect(Object.keys(p.packages).sort()).toEqual(["darwin-arm64", "windows-x86_64"]);
      expect(p.minAppVersion).toBe("0.34.1");
    }
    const invalid = join(dir, "invalid.zip");
    writeFileSync(invalid, "bad");
    expect(() => run("pitch", invalid, "--verify")).toThrow();
    expect(() => run("scenes", invalid)).toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);
