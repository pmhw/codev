#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
root="$HOME/Library/Application Support/Codev"
ext="$root/extensions/codev.codex-chat-0.5.7"
[[ -f "$ext/cli.js" ]] || { echo '请先打开一次 Codev 0.5.7 并完全退出。'; exit 1; }
arch=x64
if [[ "$(sysctl -n hw.optional.arm64 2>/dev/null || true)" == 1 ]]; then arch=arm64; fi
backup=$(mktemp -d "$root/codex-backup.XXXXXX")
bash mac-runtime.sh "$arch" "$backup/new"
"$backup/new/bin/codex" --version
if [[ -e "$root/runtime" ]]; then mv "$root/runtime" "$backup/old"; fi
mv "$backup/new" "$root/runtime"
cp "$ext/cli.js" "$backup/chat-cli.js"
cp cli.js "$ext/cli.js"
assistant="$root/extensions/codev.codev-assistant-0.1.0"
if [[ -f "$assistant/cli.js" ]]; then
 cp "$assistant/cli.js" "$backup/assistant-cli.js"
 cp cli.js "$assistant/cli.js"
fi
echo "已安装 Codev 专用 Codex，原文件备份在 $backup"
if ! "$root/runtime/bin/codex" login status; then "$root/runtime/bin/codex" login; fi
echo "请重新打开 Codev。"
