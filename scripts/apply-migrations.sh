#!/usr/bin/env bash
# Terapkan db/migrations/*.sql secara berurutan dengan pencatatan di schema_migrations.
# Aman dijalankan ulang: berkas yang sudah tercatat dilewati.
#
# Pakai:
#   DB_NAME=bank_soal_db DB_USER=bank_soal_user PGPASSWORD=... scripts/apply-migrations.sh --baseline
#       Catat semua migrasi yang sudah terpasang tanpa menjalankannya (untuk DB yang sudah terisi).
#   DB_NAME=... DB_USER=... PGPASSWORD=... scripts/apply-migrations.sh
#       Backup dulu (pg_dump), lalu terapkan migrasi yang belum tercatat satu per satu.
set -euo pipefail

DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-bank_soal_db}"
DB_USER="${DB_USER:-bank_soal_user}"
export PGPASSWORD="${PGPASSWORD:-${DB_PASSWORD:-}}"
MIG_DIR="$(cd "$(dirname "$0")/.." && pwd)/db/migrations"

psql_db() { psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 -qAt "$@"; }

psql_db -c "CREATE TABLE IF NOT EXISTS schema_migrations (filename text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());" >/dev/null

mapfile -t FILES < <(find "$MIG_DIR" -maxdepth 1 -name '[0-9][0-9][0-9]_*.sql' ! -name '*_down.sql' | sort)
if [ "${#FILES[@]}" -eq 0 ]; then
  echo "Tidak ada berkas migrasi ditemukan di $MIG_DIR" >&2
  exit 1
fi

if [ "${1:-}" = "--baseline" ]; then
  for f in "${FILES[@]}"; do
    psql_db -c "INSERT INTO schema_migrations (filename) VALUES ('$(basename "$f")') ON CONFLICT (filename) DO NOTHING;" >/dev/null
  done
  echo "Baseline tercatat: ${#FILES[@]} migrasi untuk $DB_NAME"
  exit 0
fi

PENDING=0
for f in "${FILES[@]}"; do
  fn="$(basename "$f")"
  exists="$(psql_db -c "SELECT 1 FROM schema_migrations WHERE filename = '$fn';")"
  [ -z "$exists" ] && PENDING=$((PENDING + 1))
done

if [ "$PENDING" -eq 0 ]; then
  echo "Semua migrasi sudah diterapkan di $DB_NAME (${#FILES[@]} berkas)."
  exit 0
fi

mkdir -p /opt/backups
BACKUP="/opt/backups/${DB_NAME}-pre-migration-$(date +%Y%m%d-%H%M%S).dump"
pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -Fc -f "$BACKUP"
echo "Backup pra-migrasi: $BACKUP"

for f in "${FILES[@]}"; do
  fn="$(basename "$f")"
  exists="$(psql_db -c "SELECT 1 FROM schema_migrations WHERE filename = '$fn';")"
  if [ -n "$exists" ]; then
    echo "lewati (sudah tercatat): $fn"
    continue
  fi
  echo "terapkan: $fn"
  psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 -q -f "$f"
  psql_db -c "INSERT INTO schema_migrations (filename) VALUES ('$fn') ON CONFLICT (filename) DO NOTHING;" >/dev/null
done
echo "Selesai: $PENDING migrasi diterapkan ke $DB_NAME."
