#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
#  LivingRoom AI — one-command runner with a project-local "virtual environment"
#
#    bash run.sh            set everything up (first time) and start the app
#    bash run.sh start      production build + server (faster pages)
#    bash run.sh share      start + a temporary public link others can open
#    bash run.sh test       run the test suite
#    bash run.sh e2e        run the iteration-4 acceptance tests in a real browser (bash run.sh e2e 1 for iteration 1)
#    bash run.sh record-demo  record the iteration-4 demo video with the AI from .env.local (output in demo-output/)
#    bash run.sh record-demo step   same, but the browser is shown and each step waits for Enter
#    bash run.sh setup      only prepare the environment, don't start
#    bash run.sh reset-data delete local data and accounts (start completely fresh)
#    bash run.sh clean      remove the environment (.venv + node_modules)
#
#  Everything lives inside this folder:
#    .venv/node         a private copy of Node.js (nothing installed system-wide)
#    .venv/npm-cache    npm's download cache
#    node_modules/      project dependencies
#    .data/             your accounts and worlds (local mode)
#
#  Manual use, like a Python venv:
#    source .venv/bin/activate   →  node / npm / npx now use the private Node
#    deactivate                  →  back to normal
#
#  Options (environment variables):
#    PORT=3001 bash run.sh             use another port
#    NO_BROWSER=1 bash run.sh          don't open the browser automatically
#    NODE_MIRROR=https://…/node        custom Node.js download mirror
#    NPM_REGISTRY=https://…            custom npm registry
#    SHARE_OPEN=1 bash run.sh share    share without an invite code (anyone with the link can sign up)
#    ITERATION=2 bash run.sh           show the features of a given course iteration (1-4)
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

NODE_VERSION="22.22.2"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VENV="$ROOT/.venv"
NODE_HOME="$VENV/node"
PORT="${PORT:-3000}"
CMD="${1:-dev}"

cd "$ROOT"

# ── pretty output ────────────────────────────────────────────────────────────
if [ -t 1 ]; then B=$'\033[1m'; D=$'\033[2m'; G=$'\033[32m'; Y=$'\033[33m'; R=$'\033[31m'; N=$'\033[0m'; else B=; D=; G=; Y=; R=; N=; fi
say()  { printf '%s\n' "${B}🛋  $*${N}"; }
info() { printf '%s\n' "${D}   $*${N}"; }
ok()   { printf '%s\n' "${G}   ✓ $*${N}"; }
warn() { printf '%s\n' "${Y}   ! $*${N}"; }
die()  { printf '%s\n' "${R}   ✗ $*${N}" >&2; exit 1; }

# ── platform ─────────────────────────────────────────────────────────────────
detect_platform() {
  local os arch
  case "$(uname -s)" in
    Darwin) os="darwin" ;;
    Linux) os="linux" ;;
    MINGW* | MSYS* | CYGWIN*) os="win" ;;
    *) die "Unsupported system: $(uname -s). Please install Node.js ${NODE_VERSION%%.*}+ manually and run: npm install && npm run dev" ;;
  esac
  case "$(uname -m)" in
    x86_64 | amd64) arch="x64" ;;
    arm64 | aarch64) arch="arm64" ;;
    *) die "Unsupported CPU: $(uname -m)" ;;
  esac
  OS="$os"
  ARCH="$arch"
  if [ "$OS" = "win" ]; then
    PKG="node-v${NODE_VERSION}-win-${ARCH}"
    EXT="zip"
    NODE_BIN="$NODE_HOME"
  else
    PKG="node-v${NODE_VERSION}-${OS}-${ARCH}"
    EXT="tar.gz"
    NODE_BIN="$NODE_HOME/bin"
  fi
}

download() { # url dest
  if command -v curl >/dev/null 2>&1; then
    curl -fL --retry 2 --connect-timeout 15 --progress-bar -o "$2" "$1"
  elif command -v wget >/dev/null 2>&1; then
    wget -q --show-progress -O "$2" "$1"
  else
    die "Please install curl or wget first."
  fi
}

sha256_of() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then shasum -a 256 "$1" | awk '{print $1}'
  else echo ""; fi
}

# ── 1. private Node.js ───────────────────────────────────────────────────────
ensure_node() {
  if [ -x "$NODE_BIN/node" ] || [ -x "$NODE_BIN/node.exe" ]; then
    local v
    v="$("$NODE_BIN/node" -v 2>/dev/null || true)"
    if [ "$v" = "v${NODE_VERSION}" ]; then
      ok "Node.js $v (private, in .venv)"
      return
    fi
    warn "Found Node.js $v in .venv, expected v${NODE_VERSION} — reinstalling"
    rm -rf "$NODE_HOME"
  fi

  say "Setting up a private Node.js v${NODE_VERSION} for this project…"
  mkdir -p "$VENV"
  local tmp mirrors mirror file got=""
  tmp="$(mktemp -d)"
  mirrors=()
  [ -n "${NODE_MIRROR:-}" ] && mirrors+=("${NODE_MIRROR%/}")
  mirrors+=("https://nodejs.org/dist" "https://npmmirror.com/mirrors/node")

  for mirror in "${mirrors[@]}"; do
    file="$tmp/$PKG.$EXT"
    info "Downloading from $mirror …"
    if download "$mirror/v${NODE_VERSION}/$PKG.$EXT" "$file" 2>/dev/null; then
      # Verify the download against the official checksum list when possible.
      if download "$mirror/v${NODE_VERSION}/SHASUMS256.txt" "$tmp/SHASUMS256.txt" 2>/dev/null; then
        local want have
        want="$(grep " $PKG.$EXT\$" "$tmp/SHASUMS256.txt" | awk '{print $1}')"
        have="$(sha256_of "$file")"
        if [ -n "$want" ] && [ -n "$have" ] && [ "$want" != "$have" ]; then
          warn "Checksum mismatch from $mirror — trying the next source"
          continue
        fi
        [ -n "$want" ] && [ -n "$have" ] && ok "Checksum verified"
      fi
      got="$file"
      break
    fi
    warn "Couldn't download from $mirror"
  done
  [ -n "$got" ] || die "Could not download Node.js. Check your internet connection, or set NODE_MIRROR to a reachable mirror."

  info "Unpacking…"
  if [ "$EXT" = "zip" ]; then
    unzip -q "$got" -d "$tmp"
  else
    tar -xzf "$got" -C "$tmp"
  fi
  rm -rf "$NODE_HOME"
  mv "$tmp/$PKG" "$NODE_HOME"
  rm -rf "$tmp"
  ok "Node.js $("$NODE_BIN/node" -v) installed in .venv/node"
}

# ── 2. activate script (like Python's venv) ──────────────────────────────────
write_activate() {
  mkdir -p "$VENV/bin"
  cat >"$VENV/bin/activate" <<EOF
# source .venv/bin/activate   — use this project's private Node.js
if [ -n "\${_LIVINGROOM_OLD_PATH:-}" ]; then return 0 2>/dev/null || exit 0; fi
export _LIVINGROOM_OLD_PATH="\$PATH"
export _LIVINGROOM_OLD_PS1="\${PS1:-}"
export PATH="$NODE_BIN:$ROOT/node_modules/.bin:\$PATH"
export npm_config_cache="$VENV/npm-cache"
export NEXT_TELEMETRY_DISABLED=1
export PS1="(livingroom) \${PS1:-\$ }"
deactivate() {
  export PATH="\$_LIVINGROOM_OLD_PATH"
  export PS1="\$_LIVINGROOM_OLD_PS1"
  unset _LIVINGROOM_OLD_PATH _LIVINGROOM_OLD_PS1 npm_config_cache NEXT_TELEMETRY_DISABLED
  unset -f deactivate
}
EOF
}

activate() {
  export PATH="$NODE_BIN:$ROOT/node_modules/.bin:$PATH"
  export npm_config_cache="$VENV/npm-cache"
  export npm_config_update_notifier=false
  export npm_config_fund=false
  export npm_config_audit=false
  export NEXT_TELEMETRY_DISABLED=1
}

# ── 3. dependencies (only reinstalled when package-lock.json changes) ────────
ensure_deps() {
  local hash stamp="$VENV/.deps-hash"
  hash="$(sha256_of package-lock.json)$(node -v)"
  if [ -d node_modules ] && [ -f "$stamp" ] && [ "$(cat "$stamp")" = "$hash" ]; then
    ok "Dependencies up to date"
    return
  fi
  say "Installing dependencies (first time takes a minute or two)…"
  local registry_args=()
  [ -n "${NPM_REGISTRY:-}" ] && registry_args=(--registry "$NPM_REGISTRY")
  # (the ${a[@]+…} form keeps macOS's bash 3.2 happy when the array is empty)
  if ! npm ci --loglevel=error ${registry_args[@]+"${registry_args[@]}"}; then
    warn "Install failed — retrying with a mirror registry (registry.npmmirror.com)"
    npm ci --loglevel=error --registry https://registry.npmmirror.com
  fi
  echo "$hash" >"$stamp"
  ok "Dependencies installed"
}

# ── 4. config ────────────────────────────────────────────────────────────────
ensure_env() {
  if [ ! -f .env.local ]; then
    cp .env.example .env.local
    ok "Created .env.local (edit it to add an OpenAI key or Supabase — optional)"
  fi
  if ! grep -Eq '^NEXT_PUBLIC_LIVINGROOM_ITERATION=' .env.local 2>/dev/null; then
    printf '\n# Course iteration (1-4), see lib/features.ts\nNEXT_PUBLIC_LIVINGROOM_ITERATION=4\n' >>.env.local
  fi
  if [ -n "${ITERATION:-}" ]; then export NEXT_PUBLIC_LIVINGROOM_ITERATION="$ITERATION"; fi
  info "Iteration: ${NEXT_PUBLIC_LIVINGROOM_ITERATION:-$(grep -E '^NEXT_PUBLIC_LIVINGROOM_ITERATION=' .env.local | tail -1 | cut -d= -f2)} (change NEXT_PUBLIC_LIVINGROOM_ITERATION in .env.local, or run: ITERATION=2 bash run.sh)"
  if grep -Eq '^OPENAI_API_KEY=.+' .env.local 2>/dev/null || grep -Eq '^AI_PROVIDER=ollama' .env.local 2>/dev/null; then
    info "AI: using the provider configured in .env.local"
  else
    info "AI: offline demo replies (add OPENAI_API_KEY to .env.local for real characters)"
  fi
  if grep -Eq '^NEXT_PUBLIC_SUPABASE_URL=.+' .env.local 2>/dev/null; then
    info "Data: Supabase (accounts + Postgres)"
  else
    info "Data: stored on this computer in .data/ — sign up on the first visit (built-in accounts)"
  fi
}

port_in_use() {
  (echo >"/dev/tcp/127.0.0.1/$1") >/dev/null 2>&1
}

pick_port() {
  local p="$PORT"
  while port_in_use "$p"; do p=$((p + 1)); done
  [ "$p" != "$PORT" ] && warn "Port $PORT is busy — using $p"
  PORT="$p"
}

open_browser_when_ready() {
  [ "${NO_BROWSER:-}" = "1" ] && return
  local url="http://localhost:$PORT"
  (
    for _ in $(seq 1 120); do
      if (echo >"/dev/tcp/127.0.0.1/$PORT") >/dev/null 2>&1; then
        sleep 1
        if command -v open >/dev/null 2>&1; then open "$url"
        elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$url" >/dev/null 2>&1
        elif command -v start >/dev/null 2>&1; then start "$url"
        fi
        exit 0
      fi
      sleep 1
    done
  ) &
}

# ── sharing: temporary public link via Cloudflare Quick Tunnel (free, no account) ──
ensure_cloudflared() {
  local bin="$VENV/bin/cloudflared" base="https://github.com/cloudflare/cloudflared/releases/latest/download" arch_cf
  [ "$OS" = "win" ] && bin="$VENV/bin/cloudflared.exe"
  if [ -x "$bin" ]; then CLOUDFLARED="$bin"; ok "Sharing tool ready"; return; fi
  say "Downloading the sharing tool (cloudflared)…"
  mkdir -p "$VENV/bin"
  arch_cf="amd64"; [ "$ARCH" = "arm64" ] && arch_cf="arm64"
  case "$OS" in
    linux) download "$base/cloudflared-linux-$arch_cf" "$bin" ;;
    darwin)
      download "$base/cloudflared-darwin-$arch_cf.tgz" "$VENV/cloudflared.tgz"
      tar -xzf "$VENV/cloudflared.tgz" -C "$VENV/bin" && rm -f "$VENV/cloudflared.tgz" ;;
    win) download "$base/cloudflared-windows-$arch_cf.exe" "$bin" ;;
  esac
  chmod +x "$bin" 2>/dev/null || true
  [ -x "$bin" ] || die "Couldn't set up cloudflared. You can install it yourself: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
  CLOUDFLARED="$bin"
  ok "Sharing tool installed in .venv/bin"
}

share() {
  setup_all
  ensure_cloudflared

  # Protect your API key: invite-only sign-up + a daily reply cap per person (unless you set your own).
  if [ -z "${LIVINGROOM_INVITE_CODE:-}" ] && ! grep -Eq '^LIVINGROOM_INVITE_CODE=.+' .env.local 2>/dev/null && [ "${SHARE_OPEN:-}" != "1" ]; then
    LIVINGROOM_INVITE_CODE="cozy-$(( (RANDOM % 9000) + 1000 ))"
    export LIVINGROOM_INVITE_CODE
  fi
  if [ -z "${AI_DAILY_REPLY_LIMIT:-}" ] && ! grep -Eq '^AI_DAILY_REPLY_LIMIT=.+' .env.local 2>/dev/null; then
    export AI_DAILY_REPLY_LIMIT=150
  fi

  say "Building for production…"
  npm run build
  pick_port

  local logs="$VENV/logs"
  mkdir -p "$logs"
  : >"$logs/tunnel.log"
  npx next start -p "$PORT" >"$logs/server.log" 2>&1 &
  SHARE_SERVER_PID=$!
  "$CLOUDFLARED" tunnel --no-autoupdate --url "http://localhost:$PORT" >"$logs/tunnel.log" 2>&1 &
  SHARE_TUNNEL_PID=$!
  trap 'kill "$SHARE_SERVER_PID" "$SHARE_TUNNEL_PID" 2>/dev/null; echo; ok "Stopped sharing."; exit 0' INT TERM
  trap 'kill "$SHARE_SERVER_PID" "$SHARE_TUNNEL_PID" 2>/dev/null' EXIT

  info "Opening a public link (takes a few seconds)…"
  local url=""
  for _ in $(seq 1 60); do
    url="$(grep -Eo 'https://[a-z0-9-]+\.trycloudflare\.com' "$logs/tunnel.log" | head -1 || true)"
    [ -n "$url" ] && break
    kill -0 "$SHARE_TUNNEL_PID" 2>/dev/null || break
    sleep 1
  done
  if [ -z "$url" ]; then
    warn "Couldn't create the public link. Details: .venv/logs/tunnel.log"
    warn "The app still works on this computer at http://localhost:$PORT"
  else
    echo
    say "LivingRoom AI is shared!"
    echo
    printf '%s\n' "   ${B}Link:${N}         ${G}$url${N}"
    if [ -n "${LIVINGROOM_INVITE_CODE:-}" ]; then
      printf '%s\n' "   ${B}Invite code:${N}  ${G}$LIVINGROOM_INVITE_CODE${N}   (needed to create an account)"
    else
      printf '%s\n' "   ${Y}No invite code — anyone with the link can sign up.${N}"
    fi
    [ -n "${AI_DAILY_REPLY_LIMIT:-}" ] && info "Each person can get up to $AI_DAILY_REPLY_LIMIT AI replies per day."
    echo
    info "Send the link (and code) to your friends. It works while this window stays open."
    info "The link changes every time you run share. Press Ctrl+C to stop sharing."
    echo
  fi
  wait "$SHARE_SERVER_PID"
}

banner() {
  echo
  say "LivingRoom AI is starting → ${G}http://localhost:$PORT${N}"
  info "Press Ctrl+C to stop."
  echo
}

setup_all() {
  detect_platform
  ensure_node
  write_activate
  activate
  ensure_deps
  ensure_env
}

# Acceptance tests (iteration 4 by default, or the iteration given as an argument): builds the app, starts it on a spare port with
# throwaway data and the offline demo AI, then drives it with Playwright.
e2e() {
  setup_all
  local pwdir="$VENV/e2e"
  export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$VENV/browsers}"
  if [ ! -d "$pwdir/node_modules/playwright" ]; then
    say "Installing Playwright for the browser tests (one time)…"
    mkdir -p "$pwdir"
    npm install --prefix "$pwdir" --no-save --no-audit --no-fund playwright@1.56.0 >/dev/null
  fi
  if [ -z "${PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:-}" ]; then
    "$pwdir/node_modules/.bin/playwright" install chromium >/dev/null
  fi
  ok "Playwright ready"

  local it="${1:-4}"
  [ -f "e2e/iteration$it.acceptance.cjs" ] || die "No acceptance tests for iteration $it"
  local tmp; tmp="$(mktemp -d)"
  say "Building iteration $it…"
  NEXT_PUBLIC_LIVINGROOM_ITERATION=$it npm run build >"$tmp/build.log" 2>&1 || { tail -30 "$tmp/build.log"; die "Build failed"; }
  PORT=3999; pick_port
  say "Starting a test server on port $PORT (throwaway data, demo AI)…"
  NEXT_PUBLIC_LIVINGROOM_ITERATION=$it AI_PROVIDER=demo LIVINGROOM_DATA_FILE="$tmp/livingroom.json" LIVINGROOM_INVITE_CODE= AI_DAILY_REPLY_LIMIT=0 \
    npx next start -p "$PORT" >"$tmp/server.log" 2>&1 &
  local server=$!
  trap 'kill $server 2>/dev/null || true; rm -rf "$tmp"' EXIT
  local i=0
  until curl -s -o /dev/null "http://localhost:$PORT/"; do
    i=$((i + 1)); [ $i -gt 60 ] && { tail -20 "$tmp/server.log"; die "Test server didn't start"; }
    sleep 1
  done
  local code=0
  PW="$pwdir/node_modules/playwright" BASE_URL="http://localhost:$PORT" node "e2e/iteration$it.acceptance.cjs" || code=$?
  exit $code
}

# Demo recording: same throwaway server as e2e, but with the AI settings from .env.local.
record_demo() {
  setup_all
  local pwdir="$VENV/e2e"
  export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$VENV/browsers}"
  if [ ! -d "$pwdir/node_modules/playwright" ] || [ ! -d "$pwdir/node_modules/ffmpeg-static" ] || [ ! -d "$pwdir/node_modules/docx" ]; then
    say "Installing the recording tools (one time)…"
    mkdir -p "$pwdir"
    npm install --prefix "$pwdir" --no-save --no-audit --no-fund playwright@1.56.0 ffmpeg-static@5 docx@9 >/dev/null
  fi
  "$pwdir/node_modules/.bin/playwright" install chromium >/dev/null
  ok "Recording tools ready"
  local tmp; tmp="$(mktemp -d)"
  say "Building iteration 4…"
  NEXT_PUBLIC_LIVINGROOM_ITERATION=4 npm run build >"$tmp/build.log" 2>&1 || { tail -30 "$tmp/build.log"; die "Build failed"; }
  PORT=3998; pick_port
  say "Starting a recording server on port $PORT (throwaway data, AI from .env.local)…"
  NEXT_PUBLIC_LIVINGROOM_ITERATION=4 LIVINGROOM_DATA_FILE="$tmp/livingroom.json" LIVINGROOM_INVITE_CODE= AI_DAILY_REPLY_LIMIT=0 \
    npx next start -p "$PORT" >"$tmp/server.log" 2>&1 &
  local server=$!
  trap 'kill $server 2>/dev/null || true; rm -rf "$tmp"' EXIT
  local i=0
  until curl -s -o /dev/null "http://localhost:$PORT/"; do
    i=$((i + 1)); [ $i -gt 60 ] && { tail -20 "$tmp/server.log"; die "Recording server didn't start"; }
    sleep 1
  done
  if [ "${1:-}" = "step" ]; then say "Step mode: a browser window opens; press Enter in this terminal for each step."; else say "Recording (about 4–5 minutes; leave it running)…"; fi
  local ff; ff="$(node -e "console.log(require('$pwdir/node_modules/ffmpeg-static'))")"
  PW="$pwdir/node_modules/playwright" DOCX="$pwdir/node_modules/docx" FFMPEG="$ff" BASE_URL="http://localhost:$PORT" OUT="$ROOT/demo-output" STEP="${1:-}" \
    node scripts/record-demo.cjs
}

# ── commands ─────────────────────────────────────────────────────────────────
case "$CMD" in
  dev | "")
    setup_all
    pick_port
    banner
    open_browser_when_ready
    exec npx next dev -p "$PORT"
    ;;
  start | prod)
    setup_all
    say "Building for production…"
    npm run build
    pick_port
    banner
    open_browser_when_ready
    exec npx next start -p "$PORT"
    ;;
  share)
    share
    ;;
  test)
    setup_all
    exec npm test
    ;;
  record-demo)
    record_demo "${2:-}"
    ;;
  e2e)
    e2e "${2:-4}"
    ;;
  setup)
    setup_all
    echo
    ok "Ready. Start with:  bash run.sh     (or: source .venv/bin/activate && npm run dev)"
    ;;
  reset-data)
    rm -rf .data
    ok "Local data and accounts removed — sign up again to start fresh."
    ;;
  clean)
    rm -rf .venv node_modules .next
    ok "Removed .venv, node_modules and .next (your .data and .env.local are kept)."
    ;;
  help | -h | --help)
    sed -n '2,31p' "$0" | sed 's/^# \{0,1\}//'
    ;;
  *)
    die "Unknown command: $CMD   (try: bash run.sh help)"
    ;;
esac
