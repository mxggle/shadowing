#!/usr/bin/env bash
# Release notes for one version (the GitHub Release page): in English (its CHANGELOG.en.md section, then the install
# steps), and the same in Chinese below in a 「中文」 fold (scripts/release-notes-zh.sh). With the Windows installer's
# SHA-256 the steps cover Windows too; without it they're the Mac-only ones.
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
contractions_version=$(node -p 'require("./plugins/contractions/manifest.json").version')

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
Nothing is preselected. In Settings → Plugins, choose a plugin and confirm installation.

- Role-play adds a role picker to Shadow for transcripts with at least two lines.
- Pitch comparison adds a Pitch view to recorded sentences with text.
- Listen across tracks searches subtitles in the open folder from the sidebar.
- Podcast import $podcast_version: paste an Apple Podcasts, RSS or audio file link to import an episode's original audio, with the show's own subtitles when it has them.
- Summary and mind map $summary_version uses your Explanations AI service to summarize an episode or choose up to five useful expressions linked to their original sentences.
- Casual contractions $contractions_version shows the full forms of common Japanese and English contractions below subtitles, offline.
- YouTube import $plugin_version: imports a video's audio (m4a, not re-encoded) and human-made subtitles, optionally with the picture. The first use downloads yt-dlp from GitHub (about 51 MB on a Mac, 18 MB on Windows).
- Japanese furigana $furigana_version: shows readings above the kanji in Japanese subtitles.

The plugin zips are also attached to this release (\`Shadowing-<name>-plugin-<version>-<platform>.zip\`): unzip one and install it from Settings → Plugins → Install from folder…. Some plugins run programs on your computer, so only install plugins you trust, and only download content you have the right to use.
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
2. This release uses the project's own certificate. It has no Apple Developer ID signature or notarization. If macOS reports damage or a signature failure, do not run the app. Verify the download or download it again from the official release. See [Apple Support](https://support.apple.com/en-us/102445).

Once installed, the app tells you about new versions when it opens: click "Update and reopen" (or Shadowing → Check for Updates… in the menu), no new download needed.
If you have 0.4.0 or later, just update in the app. There's also a zip: \`Shadowing-$version-macos-arm64.zip\`.

EOF
if [ -n "$win_sha" ]; then
  cat <<EOF
Apple Silicon only; there's no build for Intel Macs.

### Windows (x64)
1. Download \`Shadowing-$version-windows-x64-setup.exe\` and run it. It installs for the current user, no admin rights needed.
2. The installer has no Windows code signature. Verify its SHA-256 below before installing. If the file differs, do not run it.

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
