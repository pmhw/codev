#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
arch="$1"
case "$arch" in
 arm64) hash=ade8f5e0ebf47e5ea9e2478844f150c68e43def192b6f8be05d0329d25ec0917 ;;
 x64) hash=6f11e188a16decf417623a94593370ee87fc40445d09c0ff49e30af57a5087f5 ;;
 *) exit 1 ;;
esac
tmp=$(mktemp -d)
app="$tmp/Codev.app/Contents"
res="$app/Resources"
mkdir -p "$app/MacOS" "$res/languages"
bash src/mac-runtime.sh "$arch" "$res/CodevCLI"
if [[ "$arch" == "$(uname -m)" || "$arch:$(uname -m)" == x64:x86_64 ]]; then "$res/CodevCLI/bin/codex" --version; fi
clang -arch arm64 -arch x86_64 -mmacosx-version-min=13.0 -fobjc-arc -framework Cocoa -framework Carbon src/Codev.m -o "$app/MacOS/Codev"
npm ci --prefix codex-chat --ignore-scripts --no-audit --no-fund
cp -R src/Codev.icns assistant codex-chat settings.json bootstrap.cjs README.md "$res/"
node --test tests/mac-cli.test.cjs
mkdir -p "$tmp/Test User/Applications/Codex.app/Contents/Resources"
ln -s /usr/bin/true "$tmp/Test User/Applications/Codex.app/Contents/Resources/codex"
node - "$res" "$tmp/Test User" <<'NODE'
const [res,home]=process.argv.slice(2)
for(const ext of ['assistant','codex-chat']){
 const cli=require(res+'/'+ext+'/cli.js').resolveMac(home,{PATH:'/usr/bin:/bin'},'',{
  ...require('fs'),statSync(p){if(!p.startsWith(home+'/'))throw Error('outside fixture');return require('fs').statSync(p)}
 })
 require('child_process').execFileSync(cli,[],{cwd:home})
}
NODE
tar -xzf languages.tar.gz -C "$res/languages"
cat > "$app/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>Codev</string>
<key>CFBundleName</key><string>Codev</string>
<key>CFBundleIconFile</key><string>Codev.icns</string>
<key>CFBundleIdentifier</key><string>io.github.pmhw.codev</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>19</string>
<key>CFBundleShortVersionString</key><string>0.5.16</string>
<key>CFBundleDocumentTypes</key>
<array><dict>
<key>CFBundleTypeName</key><string>Codev Document</string>
<key>CFBundleTypeRole</key><string>Editor</string>
<key>LSHandlerRank</key><string>Alternate</string>
<key>LSItemContentTypes</key><array>
<string>public.text</string><string>public.plain-text</string><string>public.source-code</string>
<string>public.json</string><string>public.xml</string><string>public.html</string>
<string>net.daringfireball.markdown</string><string>public.yaml</string>
</array></dict></array>
<key>LSUIElement</key><true/>
</dict></plist>
PLIST
plutil -lint "$app/Info.plist"
curl -fsSL --retry 3 "https://github.com/VSCodium/vscodium/releases/download/1.143.17232/VSCodium-darwin-$arch-1.143.17232.zip" -o "$tmp/editor.zip"
echo "$hash  $tmp/editor.zip" | shasum -a 256 -c -
ditto -x -k "$tmp/editor.zip" "$res"
editor="$res/VSCodium.app/Contents"
exe="$editor/MacOS/$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$editor/Info.plist")"
test -x "$exe"
node src/brand.cjs "$editor/Resources/app"
codesign --force --sign - "$res/VSCodium.app"
if [[ "$arch" == "$(uname -m)" ]]; then
 ELECTRON_RUN_AS_NODE=1 "$exe" "$res/bootstrap.cjs" "$tmp/test"
 test -f "$tmp/test/.codev-0.5.16"
fi
codesign --force --sign - "$tmp/Codev.app"
codesign --verify "$tmp/Codev.app"
ditto -c -k --keepParent "$tmp/Codev.app" "Codev-0.5.16-macOS-$arch.zip"
