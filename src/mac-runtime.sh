#!/bin/bash
set -euo pipefail
arch="$1"
dest="$2"
case "$arch" in
 arm64) triple=aarch64-apple-darwin; hash='q28a5045JXJ76XC+YkT/YdBg3Ua9VkycXxhK2YEO41FeTWoFA/Vypsd2xpfp6//+k8oQp9c+Enhkb0IesB0yQg==';;
 x64) triple=x86_64-apple-darwin; hash='mJ/DMpC5UqlqcO44b0x50dNb674Ml4UZA44b5CmqqCm+PFcHUdQLkwprXF/moj+6H0MFapPKN4DX6eF3kE65sA==';;
 *) exit 1;;
esac
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl -fL --retry 3 --connect-timeout 20 "https://registry.npmjs.org/@openai/codex/-/codex-0.178.0-darwin-$arch.tgz" -o "$tmp/cli.tgz"
actual=$(openssl dgst -sha512 -binary "$tmp/cli.tgz" | /usr/bin/base64 | tr -d '\n')
[[ "$actual" == "$hash" ]] || { echo 'Codex SHA512 mismatch'; exit 1; }
tar -xzf "$tmp/cli.tgz" -C "$tmp"
mkdir -p "$dest"
cp -R "$tmp/package/vendor/$triple/bin" "$tmp/package/vendor/$triple/codex-path" "$tmp/package/package.json" "$dest/"
test -x "$dest/bin/codex"
cp "$(dirname "$0")/codex-license.txt" "$dest/LICENSE"
