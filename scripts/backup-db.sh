#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/pharmora}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

PG_USER="${POSTGRES_USER:-pharmora}"
PG_DB="${POSTGRES_DB:-pharmora}"
OUT_FILE="$BACKUP_DIR/pharmora_${TIMESTAMP}.sql.gz"

docker exec pharmora-postgres pg_dump -U "$PG_USER" -d "$PG_DB" | gzip > "$OUT_FILE"
echo "Backup created: $OUT_FILE"

# Retain last 14 days of backups
find "$BACKUP_DIR" -name "pharmora_*.sql.gz" -mtime +14 -delete
