#!/bin/bash
# Install Roots on this Mac: build, replace /Applications/Roots.app in place, check it, and leave no other copy.
#   npm run install-app            build, then install
#   npm run install-app -- --no-build   install the build already in dist/
# Rules: exactly one Roots.app on this Mac (in /Applications). No backup .app copies anywhere: the source is in git
# and the dmg in dist/ can reinstall the last build. A running Roots is asked to quit (it locks and saves); it is never
# killed. If it does not quit, nothing is replaced.
set -euo pipefail
cd "$(dirname "$0")"

APP="/Applications/Roots.app"
NEW="dist/Roots-darwin-arm64/Roots.app"
ID="app.familynetworth.tracker"

if [ "${1:-}" != "--no-build" ]; then npm run build; fi
[ -d "$NEW" ] || { echo "No build at $NEW. Run: npm run build"; exit 1; }
codesign -v "$NEW"

# 1. Ask a running Roots to quit (any copy, wherever it was started from).
was_running=0
if pgrep -xq Roots; then
  was_running=1
  echo "Roots is open: asking it to quit…"
  osascript -e "tell application id \"$ID\" to quit" >/dev/null 2>&1 || true
  for _ in $(seq 1 40); do pgrep -xq Roots || break; sleep 0.5; done
  if pgrep -xq Roots; then echo "Roots did not quit. Quit it (⌘Q) and run this again. Nothing was changed."; exit 1; fi
fi

# 2. Replace the installed app in place.
rm -rf "$APP"
ditto "$NEW" "$APP"
codesign -v "$APP"

# 3. Check the installed app carries today's UI.
node -e "
const asar=require('@electron/asar'), fs=require('fs');
const a=asar.extractFile('$APP/Contents/Resources/app.asar','www/index.html');
const b=fs.readFileSync('../www/index.html');
if(!a.equals(b)){console.error('Installed www/index.html differs from the source'); process.exit(1)}
console.log('installed UI matches the source');"

# 4. Leave no other Roots.app on this Mac: drop the unpacked build (the dmg stays) and any stray copies.
rm -rf "dist/Roots-darwin-arm64"
touch dist/.metadata_never_index
while IFS= read -r p; do
  [ -z "$p" ] && continue
  [ "$p" = "$APP" ] && continue
  case "$p" in
    "$HOME"/GitHub/*|"$HOME"/Downloads/*|"$HOME"/Desktop/*) echo "removing stray copy: $p"; rm -rf "$p" ;;
    *) echo "another Roots copy exists (left alone): $p" ;;
  esac
done < <(mdfind "kMDItemCFBundleIdentifier == '$ID'" 2>/dev/null)

echo "Installed: $APP ($(defaults read "$APP/Contents/Info.plist" CFBundleShortVersionString))"
if [ "$was_running" = 1 ]; then open "$APP"; echo "Reopened Roots."; fi
