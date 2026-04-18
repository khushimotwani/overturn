#!/usr/bin/env bash
# Overturn — one-shot portable setup.
# Works on macOS (Apple Silicon + Intel) and Linux. Requires: bash, curl.
# Installs: Bun, Docker (colima on Mac), bootstraps DB + Redis, runs migrate + seed.

set -euo pipefail

say() { printf "\n▶ %s\n" "$*"; }
die() { printf "\n✗ %s\n" "$*" >&2; exit 1; }

OS="$(uname -s)"
ARCH="$(uname -m)"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cd "$REPO_DIR"

# ── 1. Bun ──
if ! command -v bun >/dev/null 2>&1; then
  say "Installing Bun..."
  curl -fsSL https://bun.sh/install | bash
  export PATH="$HOME/.bun/bin:$PATH"
fi
say "Bun: $(bun --version)"

# ── 2. OpenClaw (portal automation — prize track) ──
if ! command -v openclaw >/dev/null 2>&1; then
  say "Installing OpenClaw globally..."
  bun add -g openclaw@latest
fi

# Onboard if not yet configured
if [[ ! -f "$HOME/.openclaw/openclaw.json" ]]; then
  say "Onboarding OpenClaw + installing gateway daemon..."
  openclaw onboard --non-interactive --accept-risk --install-daemon
fi

# ── 3. Docker ──
if ! command -v docker >/dev/null 2>&1; then
  if [[ "$OS" == "Darwin" ]]; then
    say "Installing Docker via colima (macOS)..."
    if ! command -v brew >/dev/null 2>&1; then
      die "Homebrew required. Install from https://brew.sh then re-run."
    fi
    brew install colima docker docker-compose
    mkdir -p "$HOME/.docker"
    if [[ ! -f "$HOME/.docker/config.json" ]]; then
      echo '{"cliPluginsExtraDirs":["/opt/homebrew/lib/docker/cli-plugins"]}' > "$HOME/.docker/config.json"
    fi
  elif [[ "$OS" == "Linux" ]]; then
    die "Install Docker Engine: https://docs.docker.com/engine/install/"
  else
    die "Unsupported OS: $OS"
  fi
fi

# ── 3. Colima (Mac) ──
if [[ "$OS" == "Darwin" ]] && command -v colima >/dev/null 2>&1; then
  if ! colima status >/dev/null 2>&1; then
    say "Starting colima VM..."
    colima start --cpu 4 --memory 6 --disk 30
  fi
fi

# ── 4. .env ──
if [[ ! -f .env ]]; then
  say "Creating .env from .env.example — fill in K2_API_KEY before running agents."
  cp .env.example .env
fi

# ── 5. Deps ──
say "Installing Bun deps..."
bun install --frozen-lockfile 2>/dev/null || bun install

# Portal automation handled by OpenClaw gateway (step 2).

# ── 6. Bring up infra ──
say "Starting postgres + redis containers..."
docker compose up -d postgres redis

# Wait for postgres
say "Waiting for postgres..."
until docker exec overturn-postgres-1 pg_isready -U overturn >/dev/null 2>&1; do sleep 1; done

# ── 7. Migrate + seed ──
say "Running migrations..."
bun run db:migrate

say "Seeding demo data..."
bun run db:seed

# ── 8. Optional DB restore ──
if [[ -n "${RESTORE_DUMP:-}" ]]; then
  say "Restoring from $RESTORE_DUMP..."
  "$REPO_DIR/scripts/restore.sh" "$RESTORE_DUMP"
fi

say "Setup complete."
cat <<EOF

Next steps:
  1. Edit .env and set K2_API_KEY (required)
  2. Run agents:     bun run dev:all
  3. Smoke test:     curl http://localhost:3010/health

Services:
  Postgres:  localhost:5432  (overturn / overturn_dev)
  Redis:     localhost:6379

EOF
