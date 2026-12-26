#!/usr/bin/env bash
# The Chinese half of the release notes (scripts/release-notes.sh puts it in a 「中文」 fold under the English):
# this version's CHANGELOG.md section, then the install steps. With the Windows installer's SHA-256 the steps cover
# Windows too; without it they're the Mac-only ones.
# Usage: scripts/release-notes-zh.sh <X.Y.Z> [sha256 of the dmg] [sha256 of the Windows setup .exe]
set -euo pipefail
cd "$(dirname "$0")/.."
version="${1:?usage: scripts/release-notes-zh.sh <X.Y.Z> [dmg sha256] [Windows setup sha256]}"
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
' CHANGELOG.md | sed -e '/./,$!d' | sed -e :a -e '/^\n*$/{$d;N;ba' -e '}')

if [ -z "$(printf '%s' "$section" | tr -d '[:space:]')" ]; then
  echo "CHANGELOG.md has no section for $version" >&2
  exit 1
fi

cat <<EOF
$section

完整记录见 [CHANGELOG.md](https://github.com/$repo/blob/v$version/CHANGELOG.md)。

## 安装
EOF
if [ -n "$win_sha" ]; then printf '\n### macOS（Apple Silicon）\n'; fi
cat <<EOF
1. 下载 \`Shadowing-$version-macos-arm64.dmg\`，双击打开，把 Shadowing 拖到旁边的“应用程序”文件夹。
2. 本版本仅使用项目自有证书，没有 Apple Developer ID 签名和公证。若 macOS 报告文件损坏或签名错误，请勿运行。核对下方 SHA-256，或从正式发布页重新下载。可查阅 [Apple 支持](https://support.apple.com/zh-cn/102445)。

装好以后有新版本时，应用打开时会提示，点“更新并重新打开”即可（也可以在菜单 Shadowing → 检查更新…），不用重新下载。
已经装了 0.4.0 或更新版本的，直接在应用里更新。也有 zip 版：\`Shadowing-$version-macos-arm64.zip\`。

EOF
if [ -n "$win_sha" ]; then
  cat <<EOF
只有 Apple Silicon 版，Intel Mac 没有构建。

### Windows（x64）
1. 下载 \`Shadowing-$version-windows-x64-setup.exe\`，双击运行。装在当前用户下，不需要管理员权限。
2. Windows 安装包没有代码签名。请先核对下方 SHA-256，文件不符请勿运行。

装好以后有新版本时，应用打开时会提示，点“更新并重新打开”即可（也可以在 设置 里点“检查更新”）。
要 64 位的 Windows 10 或 11；转写只能用云端服务（本机转写只在 Mac 上）。

## 插件
默认不安装插件。打开「设置 → 插件」，选择所需插件并确认安装。

- 接话对练可在「跟读」中选择角色，需要至少两句字幕。
- 音高对照在有文字的单句录音卡片里提供音高视图。
- 跨节目听辨可从侧栏查找当前文件夹中的字幕。

- 播客导入 ${podcast_version}：粘贴 Apple Podcasts、RSS 或音频文件的链接，导入一集的原始音频，节目自带字幕时一起导入。
- 总结和思维导图 $summary_version 使用「句子解释」的 AI 服务生成总结或提取最多五个实用表达，点一下回听原句。
- 口语缩略形式 $contractions_version 在字幕下列出常见日英口语的完整写法，离线可用。
- YouTube 导入 ${plugin_version}：导入视频的音频（m4a，不转码）和人工字幕，也可以连画面一起。第一次用时会从 GitHub 下载 yt-dlp（Mac 上约 51 MB，Windows 上约 18 MB）。
- 日语注音 ${furigana_version}：在日语字幕的汉字上方标出读音。

这些插件的 zip 也在本页的附件里（\`Shadowing-<名字>-plugin-<版本>-<平台>.zip\`），解压后可以在 设置 → 插件 → 从文件夹安装… 安装。部分插件会运行程序。请只安装你信任的插件，并且只下载你有权使用的内容。
EOF
else
  cat <<EOF
只有 Apple Silicon 版；Intel Mac 和 Windows 没有构建。

## 插件
默认不安装插件。打开「设置 → 插件」，选择所需插件并确认安装。

- 接话对练可在「跟读」中选择角色，需要至少两句字幕。
- 音高对照在有文字的单句录音卡片里提供音高视图。
- 跨节目听辨可从侧栏查找当前文件夹中的字幕。

- 播客导入 ${podcast_version}：粘贴 Apple Podcasts、RSS 或音频文件的链接，导入一集的原始音频，节目自带字幕时一起导入。
- 总结和思维导图 $summary_version 使用「句子解释」的 AI 服务生成总结或提取最多五个实用表达，点一下回听原句。
- 口语缩略形式 $contractions_version 在字幕下列出常见日英口语的完整写法，离线可用。
- YouTube 导入 ${plugin_version}：导入视频的音频（m4a，不转码）和人工字幕，也可以连画面一起。第一次用时会从 GitHub 下载 yt-dlp（Mac 上约 51 MB，Windows 上约 18 MB）。
- 日语注音 ${furigana_version}：在日语字幕的汉字上方标出读音。

这些插件的 zip 也在本页的附件里（\`Shadowing-<名字>-plugin-<版本>-<平台>.zip\`），解压后可以在 设置 → 插件 → 从文件夹安装… 安装。部分插件会运行程序。请只安装你信任的插件，并且只下载你有权使用的内容。
EOF
fi
if [ -n "$win_sha" ]; then
  printf '\nSHA-256（dmg）：`%s`\nSHA-256（Windows 安装包）：`%s`\n' "$sha" "$win_sha"
elif [ -n "$sha" ]; then
  printf '\nSHA-256：`%s`\n' "$sha"
fi
