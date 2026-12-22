#!/usr/bin/env bash
# Signs a release build and turns it into the files a GitHub Release carries, in <out dir>:
#   Shadowing-X.Y.Z-macos-arm64.dmg / .zip, the same under fixed names (Shadowing-macos-arm64.dmg / .zip, for
#   releases/latest/download/... links), the in-app update Shadowing-X.Y.Z-macos-arm64.app.tar.gz + .sig and
#   latest.json, each plugin's folder zipped (scripts/release-plugins.sh: Shadowing-YouTube-plugin-X.Y.Z-macos-arm64.zip…,
#   each its own version; installed from 设置 → 插件 → 从文件夹安装…), and notes.md (release notes with the DMG's SHA-256; not uploaded as a file).
# With the Windows build's files (4th argument: the folder scripts/windows-files.sh downloaded them to) it adds
#   Shadowing-X.Y.Z-windows-x64-setup.exe + .sig, the same installer as Shadowing-windows-x64-setup.exe (fixed name),
#   the Windows plugin zips, latest.json's windows-x86_64 entry and the Windows steps in notes.md.
#
# Code signing: the app is signed with our own certificate ("Shadowing Code Signing", self-signed, no Apple account).
# It doesn't stop Gatekeeper's first-launch warning, but every version then has the same signature identity, so
# macOS sees an update as the same app (microphone permission). It does not help with the Keychain, which goes by
# the exact build when there is no Apple team ID; that is why API keys are not kept there (src-tauri/src/ai/key_file.rs). The certificate is a base64 .p12 in
# SHADOWING_CODESIGN_P12 with its password in SHADOWING_CODESIGN_PASSWORD; it goes into a throwaway keychain.
# With an Apple Developer ID the app is notarized instead, and opens normally after a browser download. Set all five:
#   SHADOWING_DEVELOPER_ID_P12 (base64 .p12: the "Developer ID Application" certificate, its key and Apple's
#   intermediate certificate), SHADOWING_DEVELOPER_ID_PASSWORD, and an App Store Connect API key for notarytool:
#   SHADOWING_NOTARY_KEY (the .p8's contents), SHADOWING_NOTARY_KEY_ID, SHADOWING_NOTARY_ISSUER.
#   The app gets the hardened runtime with src-tauri/Entitlements.plist, and Apple's ticket is stapled to the app
#   and the DMG. site/install.sh's REQ must accept the certificate's team first (checked by verify-release.sh).
# The update is signed with the updater key: TAURI_SIGNING_PRIVATE_KEY (the key itself) and _PASSWORD.
# SHADOWING_UNSIGNED=1 skips both (test builds without the secrets: ad-hoc signature, no update files).
#
# Used by .github/workflows/release.yml and scripts/release-local.sh.
# Usage: scripts/release-assets.sh <X.Y.Z> <tauri bundle dir, e.g. src-tauri/target/release/bundle> <out dir> [<Windows files>]
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/release-plugins.sh
version="${1:?usage: scripts/release-assets.sh <X.Y.Z> <bundle dir> <out dir> [<Windows files dir>]}"
bundle="${2:?missing bundle dir}"
out="${3:?missing out dir}"
windows="${4:-}"
repo="${GITHUB_REPOSITORY:-mxggle/shadowing}"
identity="Shadowing Code Signing"
notarized=0
mkdir -p "$out"
work=$(mktemp -d)
keychains=$(security list-keychains -d user | xargs)
cleanup() {
  # shellcheck disable=SC2086 # the saved list of keychain paths
  security list-keychains -d user -s $keychains
  if [ -f "$work/signing.keychain-db" ]; then security delete-keychain "$work/signing.keychain-db"; fi
  rm -rf "$work"
}
trap cleanup EXIT

built=$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$bundle/macos/Shadowing.app/Contents/Info.plist")
[ "$built" = "$version" ] || { echo "the built app is $built, not $version" >&2; exit 1; }
ditto "$bundle/macos/Shadowing.app" "$work/Shadowing.app"
app="$work/Shadowing.app"
lipo -archs "$app/Contents/MacOS/shadowing"

if [ "${SHADOWING_UNSIGNED:-}" = 1 ]; then
  echo "::warning::SHADOWING_UNSIGNED=1: ad-hoc signature, no in-app update files."
else
  if [ -n "${SHADOWING_DEVELOPER_ID_P12:-}" ]; then
    : "${SHADOWING_DEVELOPER_ID_PASSWORD:?}" "${SHADOWING_NOTARY_KEY:?}" "${SHADOWING_NOTARY_KEY_ID:?}" "${SHADOWING_NOTARY_ISSUER:?}"
    notarized=1
    p12="$SHADOWING_DEVELOPER_ID_P12"
    p12_password="$SHADOWING_DEVELOPER_ID_PASSWORD"
  else
    : "${SHADOWING_CODESIGN_P12:?set SHADOWING_CODESIGN_P12 and SHADOWING_CODESIGN_PASSWORD (or SHADOWING_UNSIGNED=1)}"
    p12="$SHADOWING_CODESIGN_P12"
    p12_password="$SHADOWING_CODESIGN_PASSWORD"
  fi
  : "${TAURI_SIGNING_PRIVATE_KEY:?set TAURI_SIGNING_PRIVATE_KEY and TAURI_SIGNING_PRIVATE_KEY_PASSWORD}"
  kc="$work/signing.keychain-db"
  kc_password=$(openssl rand -hex 16)
  printf '%s' "$p12" | base64 --decode > "$work/cert.p12"
  security create-keychain -p "$kc_password" "$kc"
  security unlock-keychain -p "$kc_password" "$kc"
  security import "$work/cert.p12" -k "$kc" -P "$p12_password" -T /usr/bin/codesign > /dev/null
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$kc_password" "$kc" > /dev/null
  # shellcheck disable=SC2086 # the saved list of keychain paths
  security list-keychains -d user -s "$kc" $keychains
  if [ $notarized = 1 ]; then
    identity=$(security find-identity -v -p codesigning "$kc" | awk '/"Developer ID Application: / && !n++ { print $2 }')
    [ -n "$identity" ] || { echo "no valid Developer ID Application certificate in SHADOWING_DEVELOPER_ID_P12" >&2; exit 1; }
    printf '%s\n' "$SHADOWING_NOTARY_KEY" > "$work/notary.p8"
    codesign --force --options runtime --timestamp --entitlements src-tauri/Entitlements.plist --sign "$identity" "$app"
  else
    # No hardened runtime: it is only for Apple notarization, which a self-signed certificate can't get.
    codesign --force --deep --sign "$identity" "$app"
  fi
  codesign --verify --strict "$app"
  requirement=$(codesign -d -r- "$app" 2>&1)
  echo "$requirement"
  case "$notarized:$requirement" in
    0:*'identifier "dev.shadowing.app" and certificate leaf'*) ;;
    1:*'identifier "dev.shadowing.app" and anchor apple generic'*) ;;
    *) echo "unexpected designated requirement" >&2; exit 1 ;;
  esac
fi

# notarize <file to send> <app or DMG the ticket goes on>: waits for Apple's answer (usually minutes) and staples it,
# so the first launch works offline too. Judged by the reported status: notarytool can exit 0 on a rejection.
notarize() {
  local key=(--key "$work/notary.p8" --key-id "$SHADOWING_NOTARY_KEY_ID" --issuer "$SHADOWING_NOTARY_ISSUER")
  local answer="$work/notary.json" id status
  echo "notarizing $(basename "$2")…"
  xcrun notarytool submit "$1" "${key[@]}" --wait --timeout 1h --output-format json > "$answer" || true
  id=$(plutil -extract id raw -o - "$answer" 2> /dev/null || true)
  status=$(plutil -extract status raw -o - "$answer" 2> /dev/null || true)
  if [ "$status" != Accepted ]; then
    echo "Apple didn't notarize $(basename "$2"): ${status:-no answer}" >&2
    cat "$answer" >&2
    if [ -n "$id" ]; then xcrun notarytool log "$id" "${key[@]}" >&2 || true; fi
    exit 1
  fi
  xcrun stapler staple "$2"
}
# Before anything is packed, so the zip, the DMG and the update all carry the stapled app.
if [ $notarized = 1 ]; then
  ditto -c -k --norsrc --noextattr --noacl --keepParent "$app" "$work/notarize.zip"
  notarize "$work/notarize.zip" "$app"
fi

base="Shadowing-$version-macos-arm64"
# Without extended attributes: ditto would keep each one (the build Mac's com.apple.provenance on every file) as a
# ._ file beside it. Archive Utility folds those back in, but unzip and other unzipping apps leave them inside the
# app, which breaks its code signature, and macOS then calls the app damaged, even with "Anywhere" allowed.
ditto -c -k --norsrc --noextattr --noacl --keepParent "$app" "$out/$base.zip"
mkdir "$work/unzipped"
unzip -q "$out/$base.zip" -d "$work/unzipped"
codesign --verify --deep --strict "$work/unzipped/Shadowing.app"
cp "$out/$base.zip" "$out/Shadowing-macos-arm64.zip"

# The DMG: Shadowing.app beside a link to Applications, to drag it straight in.
mkdir "$work/dmg"
ditto "$app" "$work/dmg/Shadowing.app"
ln -s /Applications "$work/dmg/Applications"
rm -f "$out/$base.dmg"
hdiutil create -quiet -volname Shadowing -srcfolder "$work/dmg" -fs APFS -format ULFO "$out/$base.dmg"
if [ $notarized = 1 ]; then
  codesign --timestamp --sign "$identity" "$out/$base.dmg"
  notarize "$out/$base.dmg" "$out/$base.dmg"
fi
hdiutil verify -quiet "$out/$base.dmg"
cp "$out/$base.dmg" "$out/Shadowing-macos-arm64.dmg"

setup="Shadowing-$version-windows-x64-setup.exe"
if [ -n "$windows" ]; then
  [ -s "$windows/$setup" ] || { echo "no $setup in $windows" >&2; exit 1; }
  cp "$windows/$setup" "$out/$setup"
  cp "$out/$setup" "$out/Shadowing-windows-x64-setup.exe"
  for entry in "${release_plugins[@]}"; do cp "$windows/$(plugin_zip "${entry%%:*}" windows-x86_64)" "$out/"; done
  if [ "${SHADOWING_UNSIGNED:-}" != 1 ]; then
    [ -s "$windows/$setup.sig" ] || { echo "no $setup.sig: the Windows build had no updater key" >&2; exit 1; }
    cp "$windows/$setup.sig" "$out/$setup.sig"
  fi
fi

if [ "${SHADOWING_UNSIGNED:-}" != 1 ]; then
  # The updater's archive: Shadowing.app at the top (the updater drops that first path component). Python's
  # tarfile, not tar: macOS tar stores file names decomposed (ご → こ + ゛), which breaks the code signature
  # of the bundled samples/ja files once the updater unpacks them.
  python3 -c 'import sys, tarfile
with tarfile.open(sys.argv[1], "w:gz") as t: t.add(sys.argv[2], arcname="Shadowing.app")' \
    "$out/$base.app.tar.gz" "$app"
  npx tauri signer sign -k "$TAURI_SIGNING_PRIVATE_KEY" -p "${TAURI_SIGNING_PRIVATE_KEY_PASSWORD:-}" "$out/$base.app.tar.gz" > /dev/null
  download="https://github.com/$repo/releases/download/v$version"
  platforms=(darwin-aarch64 "$out/$base.app.tar.gz.sig" "$download/$base.app.tar.gz")
  if [ -n "$windows" ]; then platforms+=(windows-x86_64 "$out/$setup.sig" "$download/$setup"); fi
  scripts/update-manifest.sh "$version" "${platforms[@]}" > "$out/latest.json"
fi

# The plugins (scripts/release-plugins.sh): each folder (manifest.json + bin/), zipped. The app clears the quarantine
# mark a browser download leaves when it installs a plugin, so the plugin's ad-hoc signature is enough.
for entry in "${release_plugins[@]}"; do
  folder="${entry%%:*}"
  plugin=$(scripts/build-plugin.sh "$folder" | tail -1)
  lipo -archs "$plugin/bin/shadowing-$folder"
  ditto -c -k --norsrc --noextattr --keepParent "$plugin" "$out/$(plugin_zip "$folder" macos-arm64)"
done

export SHADOWING_NOTARIZED=$notarized # the install steps in the notes
sha256() { shasum -a 256 "$1" | cut -d' ' -f1; }
if [ -n "$windows" ]; then
  scripts/release-notes.sh "$version" "$(sha256 "$out/$base.dmg")" "$(sha256 "$out/$setup")" > "$out/notes.md"
else
  scripts/release-notes.sh "$version" "$(sha256 "$out/$base.dmg")" > "$out/notes.md"
fi
ls -l "$out"
