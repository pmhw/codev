#!/bin/bash
set -eu
cd "$(dirname "$0")"
root="$HOME/Library/Application Support/Codev"
ext="$root/extensions"
chat="$ext/codev.codex-chat-0.5.6"
assistant="$ext/codev.codev-assistant-0.1.0"
if [ ! -f "$chat/server.js" ] || [ ! -f "$chat/cli.js" ]; then
 echo "未找到 Codev 0.5.6，请先安装并运行一次，再完全退出 Codev。"
 exit 1
fi
backup=$(mktemp -d "$root/cli-backup.XXXXXX")
cp "$chat/cli.js" "$chat/server.js" "$backup/"
if [ -f "$assistant/cli.js" ]; then
 cp "$assistant/cli.js" "$backup/assistant-cli.js"
 cp cli.js "$assistant/cli.js"
fi
cp cli.js server.js "$chat/"
echo "已修复 Codev 0.5.6 的 Codex 路径检测，备份位于 $backup"
echo "请确认 Mac 已安装 Codex 并登录，然后重新打开 Codev。"
