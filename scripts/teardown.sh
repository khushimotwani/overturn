#!/usr/bin/env bash
# Stop containers. Use --purge to also delete volumes (destructive).

set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_DIR"

if [[ "${1:-}" == "--purge" ]]; then
  echo "▶ Stopping + removing volumes (DESTRUCTIVE)..."
  docker compose down -v
  echo "✓ Teardown complete. All data wiped."
else
  echo "▶ Stopping containers (data preserved in volumes)..."
  docker compose down
  echo "✓ Containers stopped. Volumes preserved. Run setup.sh to restart."
fi
