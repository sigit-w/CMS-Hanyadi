# Pemisahan Staging dan Production

Satu repo GitHub (sigit-w/CMS-Hanyadi), dua branch, dua folder server, dua database.
Jangan membuat repo kedua — itu akan menyebabkan drift antar repo.

| Hal | Production | Staging |
|---|---|---|
| Branch git | main | staging |
| Folder server | /opt/bo-bimbel | /opt/bo-bimbel-staging |
| Database | bank_soal_db (user bank_soal_user) | bank_soal_staging_db (user bank_soal_staging_user) |
| API backend | 127.0.0.1:8082 | 127.0.0.1:8182 |
| Presentation | 127.0.0.1:8083 | 127.0.0.1:8183 |
| Domain | bo/portal/tryout/tutor/api.hanyadi.web.id | staging-bo/staging-portal/staging-tryout/staging-tutor/staging-api.hanyadi.web.id |
| Cookie login | access_token dkk | stg_access_token dkk (AUTH_COOKIE_PREFIX=stg) |
| systemd | bank-soal-api, bank-soal-presentation | bank-soal-api-staging, bank-soal-presentation-staging |

## Aturan deploy

1. Pengembangan dan uji coba selalu di branch staging, deploy ke /opt/bo-bimbel-staging.
2. Merge staging ke main hanya setelah QA di staging lulus.
3. Deploy production hanya dari /opt/bo-bimbel (branch main). Jangan deploy branch staging ke folder production, dan sebaliknya.
4. .env, node_modules, dist, uploads sudah di-gitignore — jangan pernah commit.
5. Push dari server: git -c credential.helper=store push origin <branch>

## Deploy staging

    cd /opt/bo-bimbel-staging && git pull origin staging
    cd backend-agent && npm ci --omit=dev   # hanya jika package.json berubah
    cd ../frontend-agent && npm ci && npm run build
    cd ../parent-agent && npm run build
    cd ../tryout-agent && npm run build
    cd ../tutor-agent && npm run build
    sudo systemctl restart bank-soal-api-staging bank-soal-presentation-staging

## Deploy production

Analog di /opt/bo-bimbel dengan branch main, lalu:

    sudo systemctl restart bank-soal-api bank-soal-presentation

## Database fresh install

Struktur dari pg_dump --schema-only production (db/schema.sql sudah stale).
Data awal hanya master: roles, permissions, role_permissions, jenjang, mapels,
source_types, presentation_versions, app_settings, research_query_config,
lalu admin dibuat dengan backend-agent/scripts/seed-admin.mjs.
