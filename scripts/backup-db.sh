#!/usr/bin/env bash
# Backup database before applying migrations (e.g. db/migrations/042_bimbel_be51.sql).
set -euo pipefail
DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-bank_soal_db}"
DB_USER="${DB_USER:-bank_soal_user}"
OUT="${1:-backup-$(date +%Y%m%d-%H%M%S).dump}"
PGPASSWORD="${DB_PASSWORD:-${PGPASSWORD:-}}" pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -Fc -f "$OUT"
echo "Backup tersimpan: $OUT"
