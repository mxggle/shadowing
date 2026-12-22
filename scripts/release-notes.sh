#!/usr/bin/env bash
# Release notes for one version (the GitHub Release page): in English (its CHANGELOG.en.md section, then the install
# steps), and the same in Chinese below in a 「中文」 fold (scripts/release-notes-zh.sh). With the Windows installer's
# SHA-256 the steps cover Windows too; without it they're the Mac-only ones.
# SHADOWING_NOTARIZED=1 (set by scripts/release-assets.sh): the Mac app is notarized, no Terminal step.
# Usage: scripts/release-notes.sh <X.Y.Z> [sha256 of the dmg] [sha256 of the Windows setup .exe]
#        scripts/release-notes.sh --changes <X.Y.Z>     — only the CHANGELOG.md section (Chinese; latest.json's notes)
#        scripts/release-notes.sh --changes-en <X.Y.Z>  — only the CHANGELOG.en.md section (latest.json's notes_en)
set -euo pipefail
cd "$(dirname "$0")/.."
changes_only=0
changelog=CHANGELOG.en.md
case "${1:-}" in
  --changes) changes_only=1; changelog=CHANGELOG.md; shift ;;
  --changes-en) changes_only=1; shift ;;
esac
version="${1:?usage: scripts/release-notes.sh [--changes|--changes-en] <X.Y.Z> [dmg sha256] [Windows setup sha256]}"
sha="${2:-}"
win_sha="${3:-}"
repo="${GITHUB_REPOSITORY:-mxggle/shadowing}"
plugin_version=$(node -p 'require("./plugins/youtube/manifest.json").version')
furigana_version=$(node -p 'require("./plugins/furigana/manifest.json").version')
podcast_version=$(node -p 'require("./plugins/podcast/manifest.json").version')
summary_version=$(node -p 'require("./plugins/summary/manifest.json").version')

# Everything under "## [X.Y.Z] - date" up to the next version heading or the link list at the end.
section=$(awk -v v="$version" '
  index($0, "## [" v "]") == 1 { on = 1; next }
  on && (/^## \[/ || /^\[[^]]+\]: /) { exit }
  on { print }
' "$changelog" | sed -e '/./,$!d' | sed -e :a -e '/^\n*$/{$d;N;ba' -e '}')

if [ -z "$(printf '%s' "$section" | tr -d '[:space:]')" ]; then
  echo "$changelog has no section for $version" >&2
  exit 1
fi
if [ $changes_only = 1 ]; then
  printf '%s\n' "$section"
  exit 0
fi

# A function, not $(cat <<EOF …): macOS's bash 3.2 can't parse an apostrophe in a here-document inside $( ).
plugins_section() {
  cat <<EOF
## Plugins
Plugins are installed in the app: Settings → Plugins → Available, then Install. When you paste a link that no installed plugin can import (a YouTube video, a podcast), the import dialog also suggests a plugin that can: click "Install and load this link".

- Podcast import $podcast_version: paste an Apple Podcasts, RSS or audio file link to import an episode's original audio, with the show's own subtitles when it has them.
- Summary and mind map $summary_version: turns a whole episode into a summary, key points and a mind map, each linked back to its sentence, with the AI service you set up for explanations.
- YouTube import $plugin_version: imports a video's audio (m4a, not re-encoded) and human-made subtitles, optionally with the picture. The first use downloads yt-dlp from GitHub (about 51 MB on a Mac, 18 MB on Windows).
- Japanese furigana $furigana_version: shows readings above the kanji in Japanese subtitles.

The plugin zips are also attached to this release (\`Shadowing-<name>-plugin-<version>-<platform>.zip\`): unzip one and install it from Settings → Plugins → Install from folder…. Plugins are programs that run on your computer, so only install plugins you trust, and only download content you have the right to use.
EOF
}
plugins=$(plugins_section)

cat <<EOF
$section

Full history: [CHANGELOG.en.md](https://github.com/$repo/blob/v$version/CHANGELOG.en.md) (中文：[CHANGELOG.md](https://github.com/$repo/blob/v$version/CHANGELOG.md)).

## Install
EOF
if [ -n "$win_sha" ]; then printf '\n### macOS (Apple Silicon)\n'; fi
cat <<EOF
1. Download \`Shadowing-$version-macos-arm64.dmg\`, open it and drag Shadowing into the Applications folder next to it.
EOF
if [ "${SHADOWING_NOTARIZED:-0}" = 1 ]; then
  cat <<EOF
2. Open Shadowing from Applications. It is notarized by Apple; the first time, macOS asks whether to open an app downloaded from the internet: click "Open".

EOF
else
  cat <<EOF
2. This version is **not notarized by Apple**, so macOS blocks it when downloaded with a browser, sometimes saying it "is damaged". Run this line in Terminal: it downloads the app again, puts it in Applications and opens it:

   \`\`\`
   curl -fsSL https://shadowing.nihongo.day/install.sh | bash
   \`\`\`

   If you've already dragged it in, \`xattr -dr com.apple.quarantine /Applications/Shadowing.app\` is enough.

EOF
fi
cat <<EOF
Once installed, the app tells you about new versions when it opens: click "Update and reopen" (or Shadowing → Check for Updates… in the menu), no new download needed.
If you have 0.4.0 or later, just update in the app. There's also a zip: \`Shadowing-$version-macos-arm64.zip\`.

EOF
if [ -n "$win_sha" ]; then
  cat <<EOF
Apple Silicon only; there's no build for Intel Macs.

### Windows (x64)
1. Download \`Shadowing-$version-windows-x64-setup.exe\` and run it. It installs for the current user, no admin rights needed.
2. The installer is **not code-signed**, so Windows says "Windows protected your PC": click "More info", then "Run anyway".

Once installed, the app tells you about new versions when it opens: click "Update and reopen" (or Check for updates in Settings).
Needs 64-bit Windows 10 or 11. Transcription uses cloud services only (local transcription is Mac only).

$plugins
EOF
else
  cat <<EOF
Apple Silicon only; there are no builds for Intel Macs or Windows.

$plugins
EOF
fi
if [ -n "$win_sha" ]; then
  printf '\nSHA-256 (dmg): `%s`\nSHA-256 (Windows installer): `%s`\n' "$sha" "$win_sha"
elif [ -n "$sha" ]; then
  printf '\nSHA-256: `%s`\n' "$sha"
fi
printf '\n<details>\n<summary>中文</summary>\n\n'
scripts/release-notes-zh.sh "$version" "$sha" "$win_sha"
printf '\n</details>\n'
