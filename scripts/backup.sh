#!/usr/bin/env bash
# Dump full DB state (schema + data) + Redis snapshot.
# Output: backups/overturn-YYYYMMDD-HHMMSS/

set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TS="$(date +%Y%m%d-%H%M%S)"
OUT="$REPO_DIR/backups/overturn-$TS"
mkdir -p "$OUT"

echo "▶ Dumping postgres..."
docker exec overturn-postgres-1 pg_dump -U overturn -d overturn \
  --no-owner --no-acl --clean --if-exists \
  > "$OUT/db.sql"

echo "▶ Dumping redis..."
docker exec overturn-redis-1 redis-cli --rdb /data/dump.rdb SAVE >/dev/null || true
docker cp overturn-redis-1:/data/dump.rdb "$OUT/redis.rdb" 2>/dev/null || echo "  (redis snapshot skipped — transient data only)"

echo "▶ Copying .env (secrets — never commit)..."
cp "$REPO_DIR/.env" "$OUT/.env" 2>/dev/null || echo "  (no .env found)"

echo "▶ Creating archive..."
cd "$REPO_DIR/backups"
tar czf "overturn-$TS.tar.gz" "overturn-$TS"
rm -rf "overturn-$TS"

echo "✓ Backup: $REPO_DIR/backups/overturn-$TS.tar.gz"
echo "  Size: $(du -h overturn-$TS.tar.gz | cut -f1)"
