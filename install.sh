#!/usr/bin/env bash
#
# KidLab installer for macOS, Linux and WSL.
#
# It clones or updates the public repository, starts the right compose file, and
# prints the first-run setup token from the container log. It is idempotent: it
# never deletes the data directory or volume, and re-running it is safe.
#
#   curl -fsSL https://raw.githubusercontent.com/niels-emmer/KidLab/main/install.sh | bash
#   ./install.sh --port 3000
#   ./install.sh --proxy --proxy-network proxy-net
#
# Requirements: Docker Engine/Desktop with Compose >= 2.24 and git.

set -euo pipefail

REPO_URL="${KIDLAB_REPO_URL:-https://github.com/niels-emmer/KidLab.git}"
SETUP_LABEL="KIDLAB FIRST-RUN SETUP TOKEN:"
COMPOSE_MIN_MAJOR=2
COMPOSE_MIN_MINOR=24

DIR=""
PORT=3000
MODE="lan"
PROXY_NETWORK="proxy-net"
DATA=""
NO_START=0
CREATE_NETWORK=0
VOLUME_NAME="${KIDLAB_VOLUME:-kidlab-data}"

usage() {
  cat <<'EOF'
KidLab installer

Usage: install.sh [options]

Options:
  --dir PATH            Install directory (default: ~/kidlab)
  --port N              LAN port to publish (default: 3000)
  --lan                 Serve on the LAN directly (default)
  --proxy               Run behind an external reverse-proxy network
  --proxy-network NAME  External proxy network (default: proxy-net)
  --data PATH           Host data directory for LAN mode (default: <dir>/data)
  --create-network      Create --proxy-network if it does not exist
  --no-start            Clone and configure only; do not start containers
  --help                Show this help

LAN mode publishes http://<lan-ip>:<port> and stores data in <dir>/data.
Proxy mode publishes no host port; point Nginx Proxy Manager (or another proxy)
at http://kidlab:3000 on the external network. It writes an optional .env with
TRUST_PROXY=1, PROXY_NETWORK=<name> and the volume name, and creates the
external data volume before starting. Select an image with KIDLAB_IMAGE (for
example KIDLAB_IMAGE=kidlab:1.5.0).

A fresh install prints a first-run setup token (also visible in
`docker compose logs kidlab`). Complete setup before exposing the app publicly.
EOF
}

die() {
  printf 'KidLab install: %s\n' "$*" >&2
  exit 1
}

log() {
  printf '%s\n' "$*"
}

warn() {
  printf 'KidLab install: warning: %s\n' "$*" >&2
}

expand_home() {
  case "$1" in
    "~") printf '%s' "$HOME" ;;
    "~/"*) printf '%s' "$HOME/${1#\~/}" ;;
    *) printf '%s' "$1" ;;
  esac
}

while [ $# -gt 0 ]; do
  case "$1" in
    --dir)
      [ $# -ge 2 ] || die "--dir needs a value"
      DIR="$2"
      shift 2
      ;;
    --dir=*)
      DIR="${1#*=}"
      shift
      ;;
    --port)
      [ $# -ge 2 ] || die "--port needs a value"
      PORT="$2"
      shift 2
      ;;
    --port=*)
      PORT="${1#*=}"
      shift
      ;;
    --data)
      [ $# -ge 2 ] || die "--data needs a value"
      DATA="$2"
      shift 2
      ;;
    --data=*)
      DATA="${1#*=}"
      shift
      ;;
    --lan)
      MODE="lan"
      shift
      ;;
    --proxy)
      MODE="proxy"
      shift
      ;;
    --proxy-network)
      [ $# -ge 2 ] || die "--proxy-network needs a value"
      PROXY_NETWORK="$2"
      shift 2
      ;;
    --proxy-network=*)
      PROXY_NETWORK="${1#*=}"
      shift
      ;;
    --create-network)
      CREATE_NETWORK=1
      shift
      ;;
    --no-start)
      NO_START=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      die "unknown option: $1 (try --help)"
      ;;
  esac
done

case "$PORT" in
  ''|*[!0-9]*) die "--port must be a whole number" ;;
esac
[ "$PORT" -ge 1 ] && [ "$PORT" -le 65535 ] || die "--port must be between 1 and 65535"
[ -n "$PROXY_NETWORK" ] || die "--proxy-network cannot be empty"

DIR="$(expand_home "${DIR:-$HOME/kidlab}")"
if [ ! -d "$DIR" ]; then
  mkdir -p "$DIR"
fi
DIR="$(cd "$DIR" && pwd -P)"

if [ -z "$DATA" ]; then
  DATA="$DIR/data"
else
  DATA="$(expand_home "$DATA")"
  case "$DATA" in
    /*) ;;
    *) DATA="$(pwd)/$DATA" ;;
  esac
fi

COMPOSE_REL="docker/docker-compose.yml"
if [ "$MODE" = "proxy" ]; then
  COMPOSE_REL="docker/docker-compose.homeserver.yml"
fi

# --- Preflight --------------------------------------------------------------

command -v docker >/dev/null 2>&1 || die "Docker is not installed. Install Docker Desktop or Docker Engine first."
docker info >/dev/null 2>&1 || die "The Docker daemon is not reachable. Start Docker and try again."
docker compose version >/dev/null 2>&1 || die "Docker Compose v2 is required (docker compose). Install or enable it first."

compose_version="$(docker compose version --short 2>/dev/null || true)"
compose_version="${compose_version#v}"
compose_major="${compose_version%%.*}"
compose_rest="${compose_version#*.}"
compose_minor="${compose_rest%%.*}"
case "$compose_major" in ''|*[!0-9]*) compose_major=0 ;; esac
case "$compose_minor" in ''|*[!0-9]*) compose_minor=0 ;; esac
if [ "$compose_major" -lt "$COMPOSE_MIN_MAJOR" ] ||
  { [ "$compose_major" -eq "$COMPOSE_MIN_MAJOR" ] && [ "$compose_minor" -lt "$COMPOSE_MIN_MINOR" ]; }; then
  die "Docker Compose ${COMPOSE_MIN_MAJOR}.${COMPOSE_MIN_MINOR}+ is required for optional env files (found '${compose_version:-unknown}'). Upgrade Compose and try again."
fi

command -v git >/dev/null 2>&1 || die "git is required (the installer clones the repository). Install git and try again."

port_in_use() {
  if command -v lsof >/dev/null 2>&1; then
    lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1
    return $?
  fi
  (exec 3<>"/dev/tcp/127.0.0.1/$PORT") >/dev/null 2>&1
}

if [ "$MODE" = "lan" ] && [ "$NO_START" -eq 0 ]; then
  if port_in_use; then
    # Re-running the installer must be safe while KidLab is already serving the
    # port. Only an unrelated listener is a hard stop.
    if docker ps --filter 'name=^kidlab$' --format '{{.Ports}}' 2>/dev/null | grep -q ":$PORT->3000/tcp"; then
      log "KidLab is already running on port $PORT; updating in place."
    else
      die "port $PORT is already in use. Pick another with --port N."
    fi
  fi
fi

# --- Repository -------------------------------------------------------------

if [ -d "$DIR/.git" ]; then
  if [ -n "$(git -C "$DIR" status --porcelain 2>/dev/null || true)" ]; then
    warn "$DIR has local changes; leaving them untouched and skipping the git update."
  else
    log "Updating KidLab in $DIR..."
    git -C "$DIR" fetch --quiet origin
    git -C "$DIR" checkout --quiet main
    git -C "$DIR" pull --quiet --ff-only origin main
  fi
elif [ -n "$(ls -A "$DIR" 2>/dev/null || true)" ]; then
  die "$DIR is not empty and is not a KidLab checkout. Choose another directory with --dir."
else
  log "Cloning KidLab into $DIR..."
  git clone --quiet "$REPO_URL" "$DIR"
fi

run_compose() {
  if [ -f "$DIR/.env" ]; then
    ( cd "$DIR" && docker compose --env-file "$DIR/.env" -f "$COMPOSE_REL" "$@" )
  else
    ( cd "$DIR" && docker compose -f "$COMPOSE_REL" "$@" )
  fi
}

fetch_config() {
  if [ "$MODE" = "lan" ] && command -v curl >/dev/null 2>&1; then
    curl -fsS --max-time 3 "http://127.0.0.1:$PORT/api/config"
    return $?
  fi
  run_compose exec -T kidlab node -e \
    "fetch('http://127.0.0.1:3000/api/config').then(r=>r.text()).then(t=>process.stdout.write(t)).catch(()=>process.exit(1))" 2>/dev/null
}

wait_for_config() {
  local i=0
  local config=""
  while [ "$i" -lt 60 ]; do
    if config="$(fetch_config 2>/dev/null)" && [ -n "$config" ]; then
      printf '%s' "$config"
      return 0
    fi
    sleep 2
    i=$((i + 1))
  done
  return 1
}

json_flag_true() {
  printf '%s' "$1" | grep -Eq "\"$2\"[[:space:]]*:[[:space:]]*true"
}

read_setup_token() {
  local i=0
  local logs=""
  local line=""
  local token=""
  while [ "$i" -lt 45 ]; do
    logs="$(run_compose logs --no-color kidlab 2>/dev/null || true)"
    line="$(printf '%s\n' "$logs" | grep -F "$SETUP_LABEL" | tail -n 1 || true)"
    if [ -n "$line" ]; then
      token="${line#*$SETUP_LABEL}"
      token="$(printf '%s' "$token" | tr -d '[:space:]')"
      if [ -n "$token" ]; then
        printf '%s' "$token"
        return 0
      fi
    fi
    sleep 2
    i=$((i + 1))
  done
  return 1
}

detect_lan_ip() {
  local ip=""
  if command -v ipconfig >/dev/null 2>&1; then
    ip="$(ipconfig getifaddr en0 2>/dev/null || true)"
    [ -n "$ip" ] && { printf '%s' "$ip"; return; }
    ip="$(ipconfig getifaddr en1 2>/dev/null || true)"
    [ -n "$ip" ] && { printf '%s' "$ip"; return; }
  fi
  if command -v hostname >/dev/null 2>&1; then
    ip="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
    [ -n "$ip" ] && { printf '%s' "$ip"; return; }
  fi
  if command -v ip >/dev/null 2>&1; then
    ip="$(ip route get 1.1.1.1 2>/dev/null | awk '{for (i = 1; i <= NF; i++) if ($i == "src") { print $(i + 1); exit }}' || true)"
    [ -n "$ip" ] && { printf '%s' "$ip"; return; }
  fi
  printf '127.0.0.1'
}

set_env_value() {
  local file="$1"
  local key="$2"
  local value="$3"
  local tmp=""
  if [ ! -f "$file" ]; then
    printf '# KidLab installer configuration (optional; safe to edit).\n' > "$file"
  fi
  tmp="$(mktemp "$file.XXXXXX")"
  awk -v k="$key" -v v="$value" '
    BEGIN { found = 0 }
    $0 ~ "^[[:space:]]*" k "=" { print k "=" v; found = 1; next }
    { print }
    END { if (!found) print k "=" v }
  ' "$file" > "$tmp"
  mv "$tmp" "$file"
}

print_token_or_fallback() {
  local token=""
  if token="$(read_setup_token)"; then
    log ""
    log "KidLab first-run setup token: $token"
    log "Enter it on the setup screen. It is printed once per boot while setup is"
    log "pending, so restarting before setup issues a new token."
  else
    log ""
    log "Could not read the setup token yet. Show it with:"
    log "  cd \"$DIR\" && docker compose -f $COMPOSE_REL logs kidlab | grep 'KIDLAB FIRST-RUN SETUP TOKEN'"
  fi
}

log "Mode: $MODE"
log "Directory: $DIR"

# --- LAN mode ---------------------------------------------------------------

if [ "$MODE" = "lan" ]; then
  mkdir -p "$DATA"
  if [ "$(id -u)" -eq 0 ]; then
    chown -R 1000:1000 "$DATA" 2>/dev/null || true
  elif [ "$(uname -s)" = "Linux" ] && [ "$(id -u)" -ne 1000 ]; then
    warn "the container runs as uid 1000; if it cannot write to $DATA, run: sudo chown -R 1000:1000 \"$DATA\""
  fi

  export KIDLAB_PORT="$PORT"
  export KIDLAB_DATA="$DATA"

  if [ -f "$DIR/.env" ] && grep -Eqi '^[[:space:]]*TRUST_PROXY=(1|true|yes|on)' "$DIR/.env"; then
    warn "$DIR/.env sets TRUST_PROXY; do not trust forwarded headers when serving on the LAN directly. Remove that line or use a separate --dir."
  fi

  lan_ip="$(detect_lan_ip)"
  app_url="http://$lan_ip:$PORT"
  if [ "$lan_ip" = "127.0.0.1" ]; then
    app_url="http://localhost:$PORT"
  fi

  if [ "$NO_START" -eq 1 ]; then
    log ""
    log "Configured only (--no-start). Start it with:"
    log "  cd \"$DIR\" && KIDLAB_PORT=$PORT KIDLAB_DATA=\"$DATA\" docker compose -f $COMPOSE_REL up -d --build"
    log "Then open $app_url"
    exit 0
  fi

  log "Building and starting KidLab..."
  run_compose up -d --build

  log ""
  log "KidLab is starting at $app_url"
  log "Data directory: $DATA"

  config="$(wait_for_config || true)"
  if [ -n "$config" ] && ! json_flag_true "$config" needsSetup; then
    log ""
    log "This install is already set up. Open $app_url and sign in as the parent."
    exit 0
  fi
  if [ -z "$config" ]; then
    warn "the app did not answer /api/config yet; it may still be starting."
  fi
  print_token_or_fallback
  exit 0
fi

# --- Proxy mode -------------------------------------------------------------

if docker network inspect "$PROXY_NETWORK" >/dev/null 2>&1; then
  log "External network '$PROXY_NETWORK' found."
elif [ "$CREATE_NETWORK" -eq 1 ]; then
  log "Creating external network '$PROXY_NETWORK'..."
  docker network create "$PROXY_NETWORK" >/dev/null
else
  cat >&2 <<EOF
KidLab install: external network '$PROXY_NETWORK' does not exist.

Nginx Proxy Manager (and most reverse-proxy stacks) own this network. Create it
once, then re-run:

  docker network create $PROXY_NETWORK

Or pass --create-network to let this installer create it. Do not point this at a
proxy network you do not control.
EOF
  exit 1
fi

ENV_FILE="$DIR/.env"
set_env_value "$ENV_FILE" "TRUST_PROXY" "1"
set_env_value "$ENV_FILE" "PROXY_NETWORK" "$PROXY_NETWORK"
set_env_value "$ENV_FILE" "KIDLAB_VOLUME" "$VOLUME_NAME"
if [ -n "${KIDLAB_IMAGE:-}" ]; then
  set_env_value "$ENV_FILE" "KIDLAB_IMAGE" "$KIDLAB_IMAGE"
fi
log "Wrote proxy settings to $ENV_FILE (existing values and other keys are preserved)."

log "Ensuring external data volume '$VOLUME_NAME'..."
docker volume create "$VOLUME_NAME" >/dev/null

export PROXY_NETWORK
export KIDLAB_VOLUME="$VOLUME_NAME"
if [ -n "${KIDLAB_IMAGE:-}" ]; then
  export KIDLAB_IMAGE
fi

if [ "$NO_START" -eq 1 ]; then
  log ""
  log "Configured only (--no-start). Start it with:"
  log "  cd \"$DIR\" && docker compose --env-file .env -f $COMPOSE_REL up -d --build"
  log "Then point your reverse proxy at http://kidlab:3000"
  exit 0
fi

log "Building and starting KidLab on '$PROXY_NETWORK'..."
run_compose up -d --build

log ""
log "KidLab is starting with no host port."
log "Nginx Proxy Manager target: http://kidlab:3000"
log "Set APP_URL and COOKIE_SECURE in Grown-ups -> Settings after setup."
log "IMPORTANT: complete setup before exposing the app publicly."

config="$(wait_for_config || true)"
if [ -n "$config" ] && ! json_flag_true "$config" needsSetup; then
  log ""
  log "This install is already set up. Open it through your proxy host."
  exit 0
fi
if [ -z "$config" ]; then
  warn "the app did not answer /api/config yet; it may still be starting."
fi
print_token_or_fallback
