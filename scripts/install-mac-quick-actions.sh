#!/usr/bin/env zsh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DESKTOP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

npm --prefix "$DESKTOP_DIR" run build >/dev/null
node "$DESKTOP_DIR/dist/main.js" --register-context-menu
echo "Installed FolioVault Finder Quick Actions in ~/Library/Services."
echo "Right-click any PDF in Finder -> Quick Actions -> FolioVault: <Tool>."
