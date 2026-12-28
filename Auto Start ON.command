#!/bin/bash
# Double-click this file to start the office in the background now and at every login. No window stays open.
cd "$(dirname "$0")" || exit 1
good() { command -v "$1" >/dev/null 2>&1 && "$1" -e 'process.exit(+process.versions.node.split(".")[0] >= 20 ? 0 : 1)' >/dev/null 2>&1; }
NODE=""
for n in node /opt/homebrew/bin/node "$HOME/.homebrew/bin/node" /usr/local/bin/node $(ls -d "$HOME"/.nvm/versions/node/v*/bin/node 2>/dev/null | sort -rV); do
  if good "$n"; then NODE="$n"; break; fi
done
if [ -z "$NODE" ]; then
  echo "Node.js 20 or newer was not found. Install it from https://nodejs.org and double-click this file again."
  open "https://nodejs.org" 2>/dev/null
  read -r -p "Press Return to close."; exit 1
fi
OFFICE_NODE="$(command -v "$NODE")" "$NODE" app.mjs --autostart on
read -r -p "Press Return to close."
