#!/bin/bash
set -eu
app=$1
profile=$2
base="$(cd "$(dirname "$0")" && pwd)"
exec >>"$profile/update.log" 2>&1
trap 'rm -f "$profile/update.lock"' EXIT
editor="$app/Contents/Resources/VSCodium.app/Contents/MacOS/"
active(){ ps -axo command= | grep -F "$editor" | grep -v 'grep -F' >/dev/null; }
test -x "$base/stage/Codev.app/Contents/MacOS/Codev"
for i in {1..240}; do active || break; sleep .5; done
if active; then exit 1; fi
for pid in $(pgrep -x Codev || true); do
 if [[ "$(ps -p "$pid" -o comm=)" == "$app/Contents/MacOS/Codev" ]]; then kill -TERM "$pid"; fi
done
sleep 1
mv "$app" "$base/previous.app"
if mv "$base/stage/Codev.app" "$app" && open -n "$app" --args --restore; then
 for i in {1..50}; do if active; then exit 0; fi; sleep .5; done
fi
if [[ -d "$app" ]]; then mv "$app" "$base/failed.app"; fi
mv "$base/previous.app" "$app"
open -n "$app" --args --restore
