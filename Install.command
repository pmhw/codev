#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
arch=$(uname -m)
case "$arch" in
 arm64) hash=ade8f5e0ebf47e5ea9e2478844f150c68e43def192b6f8be05d0329d25ec0917 ;;
 x86_64) arch=x64; hash=6f11e188a16decf417623a94593370ee87fc40445d09c0ff49e30af57a5087f5 ;;
 *) exit 1 ;;
esac
dest="$HOME/Applications/Codev.app"
if [[ -e "$dest" ]]; then echo "Codev.app 已存在，请先移走旧版本。"; exit 1; fi
xcode-select -p >/dev/null || { echo "请先运行 xcode-select --install"; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
app="$tmp/Codev.app/Contents"
mkdir -p "$app/MacOS" "$app/Resources" "$HOME/Applications"
xcrun clang -fobjc-arc -framework Cocoa -framework Carbon src/Codev.m -o "$app/MacOS/Codev"
cat > "$app/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>Codev</string>
<key>CFBundleName</key><string>Codev</string>
<key>CFBundleIdentifier</key><string>local.codev.launcher</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>1</string>
<key>LSUIElement</key><true/>
</dict></plist>
PLIST
echo "下载并校验 VSCodium ($arch)"
curl -fL --retry 3 "https://github.com/VSCodium/vscodium/releases/download/1.143.17232/VSCodium-darwin-$arch-1.143.17232.zip" -o "$tmp/editor.zip"
echo "$hash  $tmp/editor.zip" | shasum -a 256 -c -
ditto -x -k "$tmp/editor.zip" "$app/Resources"
test -f "$app/Resources/VSCodium.app/Contents/Info.plist"
profile="$HOME/Library/Application Support/Codev"
ext="$profile/extensions/codev.codev-assistant-0.1.0"
mkdir -p "$profile/data/User" "$ext"
cp -n settings.json "$profile/data/User/settings.json" || test -f "$profile/data/User/settings.json"
cp assistant/main.js assistant/package.json "$ext/"
mv "$tmp/Codev.app" "$dest"
open "$dest"
