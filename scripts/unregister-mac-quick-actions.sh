#!/usr/bin/env zsh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DESKTOP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

npm --prefix "$DESKTOP_DIR" run build >/dev/null
node "$DESKTOP_DIR/dist/main.js" --unregister-context-menu
echo "Removed FolioVault Finder Quick Actions from ~/Library/Services."
