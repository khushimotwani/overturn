#!/usr/bin/env bash
# Restore DB + Redis from backup archive created by backup.sh.
# Usage: ./scripts/restore.sh backups/overturn-YYYYMMDD-HHMMSS.tar.gz

set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ARCHIVE="${1:-}"

if [[ -z "$ARCHIVE" ]]; then
  echo "Usage: $0 <archive.tar.gz>"
  exit 1
fi

if [[ ! -f "$ARCHIVE" ]]; then
  echo "✗ Archive not found: $ARCHIVE"
  exit 1
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "▶ Extracting archive..."
tar xzf "$ARCHIVE" -C "$TMP"
DUMP_DIR="$(find "$TMP" -maxdepth 1 -type d -name 'overturn-*' | head -1)"

if [[ ! -d "$DUMP_DIR" ]]; then
  echo "✗ No dump directory inside archive"
  exit 1
fi

# Ensure containers up
if ! docker ps --format '{{.Names}}' | grep -q overturn-postgres-1; then
  echo "▶ Starting containers..."
  cd "$REPO_DIR"
  docker compose up -d postgres redis
  until docker exec overturn-postgres-1 pg_isready -U overturn >/dev/null 2>&1; do sleep 1; done
fi

echo "▶ Restoring postgres..."
cat "$DUMP_DIR/db.sql" | docker exec -i overturn-postgres-1 psql -U overturn -d overturn

if [[ -f "$DUMP_DIR/redis.rdb" ]]; then
  echo "▶ Restoring redis..."
  docker cp "$DUMP_DIR/redis.rdb" overturn-redis-1:/data/dump.rdb
  docker restart overturn-redis-1
fi

if [[ -f "$DUMP_DIR/.env" && ! -f "$REPO_DIR/.env" ]]; then
  echo "▶ Copying .env..."
  cp "$DUMP_DIR/.env" "$REPO_DIR/.env"
fi

echo "✓ Restore complete."
