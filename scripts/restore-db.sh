#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 <path-to-backup.sql.gz>"
  exit 1
fi

BACKUP_FILE="$1"
PG_USER="${POSTGRES_USER:-pharmora}"
PG_DB="${POSTGRES_DB:-pharmora}"

gunzip -c "$BACKUP_FILE" | docker exec -i pharmora-postgres psql -U "$PG_USER" -d "$PG_DB"
echo "Database restored from: $BACKUP_FILE"
