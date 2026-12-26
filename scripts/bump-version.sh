#!/usr/bin/env bash
# Set the version being built after renaming the unreleased CHANGELOG entry.
# The website keeps showing the last published version until site-after-release.sh runs.
# Usage: scripts/bump-version.sh <X.Y.Z>
set -euo pipefail
cd "$(dirname "$0")/.."
new="${1:?usage: scripts/bump-version.sh <X.Y.Z>}"
[[ "$new" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "not a version: $new" >&2; exit 1; }
old=$(node -p "require('./package.json').version")

NEW="$new" node -e '
  const fs = require("fs");
  const edit = (file, f) => fs.writeFileSync(file, f(fs.readFileSync(file, "utf8")));
  const json = (file, f) => edit(file, (s) => JSON.stringify(f(JSON.parse(s)), null, 2) + "\n");
  const v = process.env.NEW;
  json("package.json", (p) => ({ ...p, version: v }));
  json("package-lock.json", (p) => { p.version = v; p.packages[""].version = v; return p; });
  edit("src-tauri/tauri.conf.json", (s) => s.replace(/"version": "[^"]*"/, `"version": "${v}"`));
  edit("src-tauri/Cargo.toml", (s) => s.replace(/^version = "[^"]*"/m, `version = "${v}"`));
  edit("src-tauri/Cargo.lock", (s) => s.replace(/(name = "shadowing"\nversion = )"[^"]*"/, `$1"${v}"`));
'
echo "$old → $(scripts/check-version.sh)"
