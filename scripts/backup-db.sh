#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/aushadhios}"
MAX_BACKUP_MB="${MAX_BACKUP_MB:-5120}" # Hard 5 GB cap for backups
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

PG_USER="${POSTGRES_USER:-aushadhios}"
PG_DB="${POSTGRES_DB:-aushadhios}"
OUT_FILE="$BACKUP_DIR/aushadhios_${TIMESTAMP}.sql.gz"

docker exec aushadhios-postgres pg_dump -U "$PG_USER" -d "$PG_DB" | gzip > "$OUT_FILE"
echo "Backup created: $OUT_FILE"

# Retain last 14 days
find "$BACKUP_DIR" -name "aushadhios_*.sql.gz" -mtime +14 -delete

# Enforce 2 GB disk cap (delete oldest backups if exceeded)
while [ "$(du -sm "$BACKUP_DIR" | awk '{print $1}')" -gt "$MAX_BACKUP_MB" ]; do
  OLDEST="$(ls -1t "$BACKUP_DIR"/aushadhios_*.sql.gz | tail -n 1)"
  [ -z "$OLDEST" ] && break
  rm -f "$OLDEST"
  echo "Pruned old backup to respect ${MAX_BACKUP_MB}MB cap: $OLDEST"
done
