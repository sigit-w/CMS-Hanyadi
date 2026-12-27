#!/usr/bin/env bash
# Periksa kesehatan API production + staging dan ruang disk.
# Hanya menulis ke /var/log/bo-health.log bila ada kegagalan (dijalankan cron tiap 5 menit).
LOG=/var/log/bo-health.log
fail=0
for url in \
  http://127.0.0.1:8082/health \
  http://127.0.0.1:8083/health \
  http://127.0.0.1:8182/health \
  http://127.0.0.1:8183/health; do
  if ! curl -fsS --max-time 5 "$url" >/dev/null 2>&1; then
    echo "[$(date '+%F %T')] GAGAL $url" >> "$LOG"
    fail=1
  fi
done
usage="$(df / | tail -1 | awk '{print $5}' | tr -d '%')"
if [ "${usage:-0}" -gt 90 ]; then
  echo "[$(date '+%F %T')] GAGAL disk root terpakai ${usage}%" >> "$LOG"
  fail=1
fi
exit "$fail"
