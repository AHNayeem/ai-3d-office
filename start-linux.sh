#!/usr/bin/env bash
# Starts the office on Linux: double-click this file, or run it in a terminal.
#   ./start-linux.sh           start the office
#   ./start-linux.sh on        keep it running in the background with pm2, also after a restart of the computer
#   ./start-linux.sh public    the same, and open it at the public IP address of this server, with a login page (demo login at first)
#   ./start-linux.sh login     your own email and password for it, instead of the demo login
#   ./start-linux.sh private   close the public address again
#   ./start-linux.sh off       stop the office (the saved data stays)
#   ./start-linux.sh status    is it running?
#   ./start-linux.sh icon      put an icon in the application menu and on the desktop
# Add --yes to answer every question with yes.
set -u
SELF="$(readlink -f "${BASH_SOURCE[0]}")"; DIR="$(dirname "$SELF")"; cd "$DIR" || exit 1
CMD=start; YES=
for a in "$@"; do case "$a" in --yes|-y) YES=1 ;; start|on|public|login|private|off|status|icon) CMD="$a" ;; *) sed -n '2,11s/^# \{0,1\}//p' "$SELF"; exit 2 ;; esac; done
NAME=ai-3d-office; export PORT="${PORT:-4820}"
SCREEN="${DISPLAY:-}${WAYLAND_DISPLAY:-}"

# A double-click may start this file without a window. Then it opens one, so that the messages can be read.
if [ ! -t 0 ] && [ ! -t 1 ] && [ -n "$SCREEN" ] && [ -z "${OFFICE_WINDOW:-}" ]; then
  export OFFICE_WINDOW=1
  for t in "gnome-terminal --" "konsole -e" "xfce4-terminal -x" "mate-terminal -x" "kgx --" "x-terminal-emulator -e" "xterm -e"; do
    command -v "${t%% *}" >/dev/null 2>&1 && exec $t "$SELF" "$@"
  done
fi
[ -t 0 ] && ASK=1 || ASK=
finish() { [ -n "${OFFICE_WINDOW:-}" ] && [ -n "$ASK" ] && read -r -p "Press Enter to close."; exit "$1"; }
stop() { echo; echo "  $1"; echo; finish 1; }
yes() { [ -n "$YES" ] && return 0; [ -n "$ASK" ] || return 1; local r; read -r -p "  $1 [Y/n] " r; case "$r" in [Nn]*) return 1 ;; esac; }
root() { if [ "$(id -u)" = 0 ]; then "$@"; else sudo "$@"; fi; }
get() { if command -v curl >/dev/null 2>&1; then curl -fsSL "$1" -o "$2"; elif command -v wget >/dev/null 2>&1; then wget -qO "$2" "$1"; else stop "curl or wget is needed to download Node.js."; fi; }

# ---------- Node.js 20 or newer: the one on this computer, or one of its own in .node ----------
good() { command -v "$1" >/dev/null 2>&1 && "$1" -e 'process.exit(+process.versions.node.split(".")[0] >= 20 ? 0 : 1)' >/dev/null 2>&1; }
find_node() {
  NODE=""; local n
  for n in node /usr/local/bin/node /usr/bin/node "$DIR/.node/bin/node" $(ls -d "$HOME"/.nvm/versions/node/v*/bin/node 2>/dev/null | sort -rV); do
    if good "$n"; then NODE="$(readlink -f "$(command -v "$n")")"; return 0; fi
  done; return 1
}
fetch_node() {
  local arch base name tmp
  case "$(uname -m)" in x86_64|amd64) arch=x64 ;; aarch64|arm64) arch=arm64 ;; *) stop "Install Node.js 20 or newer from https://nodejs.org and run this file again." ;; esac
  echo "  Node.js 20 or newer was not found on this computer."
  yes "Download it from nodejs.org into this folder? Nothing else on the computer changes." || stop "Install Node.js 20 or newer from https://nodejs.org and run this file again."
  base=https://nodejs.org/dist/latest-v22.x; tmp="$(mktemp -d)" || exit 1
  get "$base/SHASUMS256.txt" "$tmp/sums" || stop "nodejs.org could not be reached. Check the internet connection."
  name="$(awk -v e="-linux-$arch.tar.gz" 'substr($2, length($2) - length(e) + 1) == e { print $2; exit }' "$tmp/sums")"
  [ -n "$name" ] || stop "No Node.js was found for this computer."
  echo "  Downloading $name ..."; get "$base/$name" "$tmp/$name" || stop "The download did not finish. Run this file again."
  (cd "$tmp" && awk -v n="$name" '$2 == n' sums | sha256sum -c --status) || { rm -rf "$tmp"; stop "The download was damaged. Run this file again."; }
  rm -rf "$DIR/.node"; mkdir -p "$DIR/.node" && tar -xzf "$tmp/$name" -C "$DIR/.node" --strip-components=1 || stop "Node.js could not be unpacked."
  rm -rf "$tmp"; find_node || stop "The downloaded Node.js does not run on this computer. Install it from https://nodejs.org."
}
need_node() { find_node || fetch_node; }

# ---------- where the office runs, and how to open it ----------
address() {
  local p; for p in $(seq "$PORT" $((PORT + 9))); do
    "$NODE" -e 'fetch(`http://127.0.0.1:${process.argv[1]}/health`, { signal: AbortSignal.timeout(2000) }).then(r => r.json()).then(h => process.exit(h.app === "ascent-office" ? 0 : 1), () => process.exit(1))' "$p" 2>/dev/null && { echo "$p"; return 0; }
  done; return 1
}
# The port of the public address, when it is open.
public_port() {
  "$NODE" -e 'const { port } = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); fetch(`http://127.0.0.1:${port}/login`, { signal: AbortSignal.timeout(2000) }).then(r => { if (r.ok) console.log(port); process.exit(r.ok ? 0 : 1); }, () => process.exit(1))' "${OFFICE_DATA:-$DIR/data}/login.json" 2>/dev/null
}
how_to_open() {
  local host; host="$(hostname -I 2>/dev/null | awk '{ print $1 }')"
  echo; echo "  Office and dashboard:  http://localhost:$1"
  local open; if open="$(public_port)"; then
    host="$(hostname -I 2>/dev/null | tr ' ' '\n' | grep -vE '^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.|.*:|$)' | head -1)"
    echo; echo "  From any computer or phone:  http://${host:-YOUR-PUBLIC-IP}:$open"
    echo; echo "  If it does not open there, allow TCP port $open in the firewall of your hosting provider."
    echo "  This address has no https, so the login travels unprotected. README.md shows the safer way with a domain."
    return
  fi
  [ -n "$SCREEN" ] && return
  echo; echo "  This is a server without a screen. To open the office on your own computer,"
  echo "  run this there, leave it running, and open http://localhost:$1 :"; echo
  echo "    ssh -N -L $1:127.0.0.1:$1 $(id -un)@${host:-your-server}"; echo
  echo "  The page has no login of its own, so do not open port $1 in the firewall."
  echo "  To open it at the public IP address, with a login page:  ./start-linux.sh public"
}

# ---------- in the background, by pm2 ----------
find_pm2() {
  export PATH="$(dirname "$NODE"):$PATH"   # pm2 is a Node.js program and has to find the right one
  PM2="$(command -v pm2)"
}
need_pm2() {
  find_pm2 && return
  command -v npm >/dev/null 2>&1 || stop "pm2 is missing, and npm to install it too. Install npm, then run this again."
  echo "  pm2 was not found on this computer."
  yes "Install it with npm (npm install -g pm2)?" || stop "Install pm2 with: npm install -g pm2   Then run this again."
  if [ -w "$(npm prefix -g)/lib" ]; then npm install -g pm2 --no-fund --no-audit --loglevel=error; else root env "PATH=$PATH" npm install -g pm2 --no-fund --no-audit --loglevel=error; fi || stop "pm2 could not be installed."
  hash -r; PM2="$(command -v pm2 || echo "$(npm prefix -g)/bin/pm2")"; [ -x "$PM2" ] || stop "pm2 was installed but not found."
}
# After a restart of the computer pm2 starts what is in its saved list. Load that list first, so that other apps in it are kept.
load_list() {
  local home="${PM2_HOME:-$HOME/.pm2}"
  [ -s "$home/dump.pm2" ] && ! kill -0 "$(cat "$home/pm2.pid" 2>/dev/null)" 2>/dev/null && "$PM2" resurrect >/dev/null 2>&1
  return 0
}
turn_on() {
  [ "$(id -u)" = 0 ] && [ -n "${SUDO_USER:-}" ] && stop "Run this without sudo. It asks for the password itself when it needs it."
  need_node; need_pm2; load_list; local p i me; me="$(id -un)"
  if ! "$PM2" describe "$NAME" >/dev/null 2>&1 && p="$(address)"; then stop "The office is already running outside pm2 (port $p). Stop it there first, then run this again."; fi
  "$PM2" startOrRestart ecosystem.config.cjs --update-env >/dev/null || stop "pm2 did not start the office. See: pm2 logs $NAME"
  for i in $(seq 20); do p="$(address)" && break; sleep 1; done
  [ -n "${p:-}" ] || stop "The office did not answer. See: pm2 logs $NAME"
  "$PM2" save >/dev/null || stop "The office runs, but pm2 could not save its list."
  echo; echo "  The office runs in the background with pm2, under the name $NAME."
  if [ -f "/etc/systemd/system/pm2-$me.service" ]; then echo "  It also starts again after a restart of the computer."
  else
    echo "  To start again after a restart of the computer, pm2 becomes a service. sudo may ask for your password."
    if root env "PATH=$PATH" "$PM2" startup -u "$me" --hp "$HOME" >/dev/null 2>&1; then echo "  Done."
    else echo "  That did not work. Run  pm2 startup  and then the command that it shows."; fi
  fi
  how_to_open "$p"
  echo; echo "  Messages:  pm2 logs $NAME"; echo "  Turn off:  ./start-linux.sh off"; echo
}
# At the public IP address, behind the login page. $1: demo, or own for an own email and password.
turn_public() {
  [ "$(id -u)" = 0 ] && [ -n "${SUDO_USER:-}" ] && stop "Run this without sudo. It asks for the password itself when it needs it."
  need_node; local mail= a= b port out show=; local file="${OFFICE_DATA:-$DIR/data}/login.json"
  if [ "$1" = own ]; then
    [ -n "$ASK" ] || stop "Run this in a terminal, it asks for the email and the password."
    while :; do read -r -p "  Your email: " mail; case "$mail" in *?@?*.?*) break ;; esac; echo "  That is not a complete email address."; done
    echo "  Choose a password with at least 10 characters. Press Enter to get a safe one made."
    while :; do
      read -r -s -p "  Password: " a; echo; [ -z "$a" ] && break
      [ ${#a} -ge 10 ] || { echo "  That is too short."; continue; }
      read -r -s -p "  Once more: " b; echo; [ "$a" = "$b" ] && break; echo "  The two are not the same."
    done
    [ -n "$a" ] || { a="$("$NODE" -e 'console.log(require("crypto").randomBytes(12).toString("base64url"))')"; show="$a"; }
    port="$(printf '%s\n%s\n' "$mail" "$a" | "$NODE" app.mjs --login own)" || stop "The login could not be saved."
  elif [ -f "$file" ] && [ -z "${PUBLIC_PORT:-}" ] && ! grep -q '"demo": true' "$file"; then
    port="$("$NODE" -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).port)' "$file")"   # keeps the own login
  else
    [ -f "$file" ] && ! grep -q '"demo": true' "$file" && stop "To change the port and keep your own login: PUBLIC_PORT=${PUBLIC_PORT:-} ./start-linux.sh login"
    out="$("$NODE" app.mjs --login demo)" || stop "The login could not be saved."
    read -r mail show port <<< "$out"
  fi
  (turn_on) || exit 1
  public_port >/dev/null || stop "The public address did not open. Port $port may be in use. Try another one: PUBLIC_PORT=4881 ./start-linux.sh $CMD"
  if command -v ufw >/dev/null 2>&1 && root ufw status 2>/dev/null | grep -q "^Status: active"; then
    if yes "The firewall ufw is on. Allow port $port in it?"; then root ufw allow "$port/tcp" >/dev/null && echo "  Port $port is allowed in ufw."; else echo "  Later:  sudo ufw allow $port/tcp"; fi
  fi
  [ -n "$mail" ] && echo "  Email:     $mail"
  [ -n "$show" ] && echo "  Password:  $show"
  if [ "$1" = demo ] && [ -n "$show" ]; then
    echo; echo "  This is the demo login, and everybody can know it. Before you enter anything real, set your own:"
    echo; echo "    ./start-linux.sh login"
  elif [ -n "$show" ]; then echo "  Write the password down, it is not shown again."; fi
  echo
}
turn_private() {
  need_node; "$NODE" app.mjs --login off; find_pm2 && "$PM2" describe "$NAME" >/dev/null 2>&1 && turn_on
}
turn_off() {
  need_node; find_pm2 || { echo "  pm2 is not installed, so the office does not run in the background."; return; }
  load_list
  "$PM2" describe "$NAME" >/dev/null 2>&1 || { echo "  The office is not in pm2."; return; }
  "$PM2" delete "$NAME" >/dev/null && "$PM2" save --force >/dev/null
  echo "  The office is stopped and no longer starts by itself. The saved data stays in data/."
}

icon() {
  local text d n=0; text="[Desktop Entry]
Type=Application
Name=AI 3D Office
Comment=Start the office
Exec=\"$(printf '%s' "$SELF" | sed 's/[\\"`$]/\\&/g; s/\\/\\\\/g; s/%/%%/g')\"
Icon=applications-office
Terminal=true
Categories=Office;"
  for d in "${XDG_DATA_HOME:-$HOME/.local/share}/applications" "$(xdg-user-dir DESKTOP 2>/dev/null || echo "$HOME/Desktop")"; do
    case "$d" in */applications) mkdir -p "$d" ;; "$HOME"|"$HOME/") continue ;; esac
    [ -d "$d" ] || continue; printf '%s\n' "$text" > "$d/$NAME.desktop" && chmod +x "$d/$NAME.desktop" && n=1
    command -v gio >/dev/null 2>&1 && gio set "$d/$NAME.desktop" metadata::trusted true >/dev/null 2>&1
  done
  [ $n = 1 ] && echo "  The icon \"AI 3D Office\" is ready. If the desktop asks, right-click it and choose Allow Launching."
}

case "$CMD" in
  on) turn_on ;;
  public) turn_public demo ;;
  login) turn_public own ;;
  private) turn_private ;;
  off) turn_off ;;
  icon) icon ;;
  status) need_node; if p="$(address)"; then echo "  The office is running."; how_to_open "$p"; echo; else echo "  The office is not running."; exit 3; fi ;;
  start)
    need_node
    if p="$(address)"; then
      echo "  The office is already running."; how_to_open "$p"; echo; [ -n "$SCREEN" ] && command -v xdg-open >/dev/null 2>&1 && xdg-open "http://localhost:$p" >/dev/null 2>&1; finish 0
    fi
    # On a server the office would stop with the SSH window, so it offers to stay.
    if [ -z "$SCREEN" ] && [ -n "$ASK" ] && yes "Keep the office running when this window is closed and after a restart?"; then turn_on; exit 0; fi
    [ -n "$SCREEN" ] || { export OFFICE_NO_BROWSER=1; how_to_open "$PORT"; }
    "$NODE" app.mjs; c=$?; [ $c = 0 ] || { echo "  The office stopped with an error."; finish 1; } ;;
esac
