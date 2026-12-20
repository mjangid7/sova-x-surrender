#!/usr/bin/env bash
# Starts the whole local stack in one terminal: the Supabase backend (database, login and
# server functions), the coach agent, and the Expo app. Ctrl+C stops all of it.
#
#   pnpm stack              app talks to the local backend (log in with 98000 00001, code 123456)
#   pnpm stack --offline    app keeps everything on the phone (any number, code 123456);
#                           the backend still runs, the agent is reached directly
#   pnpm stack --keep-db    leave the database running after Ctrl+C (faster next start)
#
# Ports: Expo 8081 (EXPO_PORT), agent 8787 (AGENT_PORT), server functions 54320
# (FUNCTIONS_PORT), Supabase 54321/54322.
# Logs for the background parts are in $LOG_DIR (printed at start).
# The Gemini key, if any, stays in packages/ai/.env.local. Nothing here writes secrets to git.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

OFFLINE=0
KEEP_DB=0
for arg in "$@"; do
  case "$arg" in
    --offline) OFFLINE=1 ;;
    --keep-db) KEEP_DB=1 ;;
    -h | --help) sed -n "2,/^set -euo/p" "$0" | grep "^#" | sed "s/^# \{0,1\}//"; exit 0 ;;
    *) echo "Unknown option: $arg (try --help)"; exit 1 ;;
  esac
done

EXPO_PORT="${EXPO_PORT:-8081}"
AGENT_PORT="${AGENT_PORT:-8787}"
FUNCTIONS_PORT="${FUNCTIONS_PORT:-54320}"
LOG_DIR="${TMPDIR:-/tmp}/surrender-dev"
mkdir -p "$LOG_DIR"
FUNCTIONS_ENV="$ROOT/supabase/functions/.env"
DB_CONTAINER="supabase_db_$(basename "$ROOT")"

say() { printf '\033[1;35m[stack]\033[0m %s\n' "$*"; }
die() { printf '\033[1;31m[stack]\033[0m %s\n' "$*" >&2; exit 1; }

PIDS=()
cleanup() {
  trap - EXIT INT TERM
  echo
  say "Stopping…"
  for pid in "${PIDS[@]:-}"; do
    [ -n "$pid" ] && kill "$pid" 2>/dev/null || true
  done
  # Give them a moment, then make sure nothing is left on our ports.
  sleep 1
  for pid in "${PIDS[@]:-}"; do
    [ -n "$pid" ] && kill -9 "$pid" 2>/dev/null || true
  done
  free_port "$AGENT_PORT" quiet
  free_port "$FUNCTIONS_PORT" quiet
  free_port "$EXPO_PORT" quiet
  if [ "$KEEP_DB" = 0 ]; then
    say "Stopping Supabase (your local data is kept)…"
    pnpm exec supabase stop >/dev/null 2>&1 || true
  fi
  say "All stopped."
}

# Stops whatever is listening on a port (a leftover Expo or agent from an earlier run).
free_port() {
  local port="$1" pids
  pids="$(lsof -ti "tcp:$port" -sTCP:LISTEN 2>/dev/null || true)"
  [ -z "$pids" ] && return 0
  [ "${2:-}" = quiet ] || say "Port $port is busy (pid $(echo $pids | tr '\n' ' ')), stopping it."
  kill $pids 2>/dev/null || true
  for _ in 1 2 3 4 5; do
    sleep 0.5
    lsof -ti "tcp:$port" -sTCP:LISTEN >/dev/null 2>&1 || return 0
  done
  kill -9 $pids 2>/dev/null || true
}

wait_for() {
  local url="$1" name="$2" tries="${3:-60}"
  for _ in $(seq "$tries"); do
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 "$url" || true)"
    [ "$code" != 000 ] && [ "$code" -lt 500 ] && return 0
    sleep 1
  done
  die "$name did not start. See $LOG_DIR."
}

command -v pnpm >/dev/null || die "pnpm is missing: run 'corepack enable' first."
command -v docker >/dev/null || die "Docker is missing: install Docker Desktop."
[ -d node_modules ] || { say "Installing packages…"; pnpm install; }

trap cleanup EXIT
trap 'exit 130' INT TERM

# Keep the Mac awake while the stack runs.
if command -v caffeinate >/dev/null; then
  caffeinate -dimsu -w $$ &
  PIDS+=($!)
disown $! 2>/dev/null || true # no "Terminated" lines on Ctrl+C
fi

# 1. Docker -----------------------------------------------------------------------------
if ! docker info >/dev/null 2>&1; then
  say "Starting Docker Desktop…"
  open -a Docker 2>/dev/null || die "Start Docker Desktop, then run this again."
  for _ in $(seq 90); do docker info >/dev/null 2>&1 && break; sleep 2; done
  docker info >/dev/null 2>&1 || die "Docker did not start."
fi

# 2. Supabase: database, login and APIs --------------------------------------------------
# Only the local test numbers log in (supabase/config.toml); this placeholder sends nothing.
export SUPABASE_AUTH_SMS_TWILIO_AUTH_TOKEN="${SUPABASE_AUTH_SMS_TWILIO_AUTH_TOKEN:-local-placeholder}"
say "Starting Supabase (first run downloads images, a few minutes)…"
pnpm exec supabase start -x studio,imgproxy,mailpit,realtime,storage-api,edge-runtime,logflare,vector,supavisor \
  >"$LOG_DIR/supabase.log" 2>&1 || { tail -20 "$LOG_DIR/supabase.log"; die "Supabase did not start."; }
STATUS="$(pnpm exec supabase status -o env 2>/dev/null)"
ANON_KEY="$(echo "$STATUS" | sed -n 's/^ANON_KEY="\(.*\)"$/\1/p')"
[ -n "$ANON_KEY" ] || die "Could not read the Supabase anon key."

# The server functions log in as these roles; locally they use the passwords in .env.example.
docker exec "$DB_CONTAINER" psql -U postgres -d postgres -qc \
  "alter role coach_service login password 'local-only';
   alter role mediator_service login password 'local-only';
   alter role match_service login password 'local-only';" >/dev/null

# Function settings: made once from the example, with a fresh local encryption key.
if [ ! -f "$FUNCTIONS_ENV" ]; then
  say "Creating supabase/functions/.env (gitignored) with a new local message key."
  KEY="local:$(node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64url'))")"
  sed "s|^MESSAGE_KEYS=.*|MESSAGE_KEYS=$KEY|" supabase/functions/.env.example >"$FUNCTIONS_ENV"
fi

# The backend sends this to the agent, as in production; the local agent doesn't require it.
AGENT_SECRET="$(node -e "process.stdout.write(require('crypto').randomBytes(24).toString('base64url'))")"
status_value() { echo "$STATUS" | sed -n "s/^$1=\"\(.*\)\"$/\1/p"; }

# 3. Server functions (me, us, match, jobs…) --------------------------------------------
# They run on Node with the same handlers the Deno entry points use, behind a small local
# gateway on :$FUNCTIONS_PORT that passes login and database calls through to Supabase.
free_port "$FUNCTIONS_PORT"
say "Starting the server functions on :${FUNCTIONS_PORT}…"
RUN_SECRET="$AGENT_SECRET"
(
  set -a
  # shellcheck disable=SC1090
  . "$FUNCTIONS_ENV"
  set +a
  export COACH_DB_URL="postgresql://coach_service:local-only@127.0.0.1:54322/postgres"
  export MEDIATOR_DB_URL="postgresql://mediator_service:local-only@127.0.0.1:54322/postgres"
  export MATCH_DB_URL="postgresql://match_service:local-only@127.0.0.1:54322/postgres"
  export SUPABASE_URL="http://127.0.0.1:54321"
  export SUPABASE_DB_URL="$(status_value DB_URL)"
  export SUPABASE_SERVICE_ROLE_KEY="$(status_value SERVICE_ROLE_KEY)"
  export AGENT_URL="http://127.0.0.1:$AGENT_PORT" AGENT_SECRET="$RUN_SECRET"
  export FUNCTIONS_PORT SURRENDER_ENV=""
  exec packages/ai/node_modules/.bin/tsx packages/server/dev/serve.ts
) >"$LOG_DIR/functions.log" 2>&1 &
PIDS+=($!)
disown $! 2>/dev/null || true # no "Terminated" lines on Ctrl+C

# 4. Coach agent ------------------------------------------------------------------------
free_port "$AGENT_PORT"
say "Starting the coach agent on :${AGENT_PORT}…"
# Locally the agent takes calls without a secret, so it answers both the backend and any
# app screen that still calls it directly (a phone on your Wi-Fi). Production always sets one.
AGENT_PORT="$AGENT_PORT" AGENT_SECRET="" pnpm --filter @surrender/ai agent >"$LOG_DIR/agent.log" 2>&1 &
PIDS+=($!)
disown $! 2>/dev/null || true # no "Terminated" lines on Ctrl+C
wait_for "http://127.0.0.1:$AGENT_PORT/health" "The coach agent" 60
wait_for "http://127.0.0.1:$FUNCTIONS_PORT/functions/v1/me" "The server functions" 60

# 5. The app ----------------------------------------------------------------------------
free_port "$EXPO_PORT"
LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo 127.0.0.1)"
cd apps/mobile
if [ "$OFFLINE" = 1 ]; then
  export EXPO_PUBLIC_SUPABASE_URL="" EXPO_PUBLIC_SUPABASE_ANON_KEY=""
  MODE="offline: data stays on the phone, any number, code 123456"
else
  # The phone reaches the Mac over Wi-Fi, so the backend address is the Mac's LAN address.
  export EXPO_PUBLIC_SUPABASE_URL="http://$LAN_IP:$FUNCTIONS_PORT"
  export EXPO_PUBLIC_SUPABASE_ANON_KEY="$ANON_KEY"
  export EXPO_PUBLIC_PREVIEW_FEATURES="${EXPO_PUBLIC_PREVIEW_FEATURES:-true}"
  MODE="local backend: log in with 98000 00001 (or 98000 00002), code 123456"
fi

cat <<EOF

  Backend   http://$LAN_IP:$FUNCTIONS_PORT   (Supabase on :54321, database on 127.0.0.1:54322)
  Agent     http://$LAN_IP:$AGENT_PORT/health   ($(curl -s -H "authorization: Bearer $AGENT_SECRET" "http://127.0.0.1:$AGENT_PORT/health" | sed -n 's/.*"model":"\([^"]*\)".*/\1/p'))
  App       Expo on :$EXPO_PORT, $MODE
  Logs      $LOG_DIR

  Scan the QR code with Expo Go (same Wi-Fi). Ctrl+C stops everything.

EOF

# Expo runs in the foreground so its QR code and key shortcuts work.
npx expo start -c --port "$EXPO_PORT"
