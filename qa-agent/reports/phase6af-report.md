# QA-48 Fase 6af — QA Report (re-verification run; Q6Y-05 fixed by FE-48 → full baseline 272/272)

**Date:** 2026-12-04 · **Commit:** `4f16deddb93b7ad012ba6e25158e866c7e6b9071` (+ pre-existing uncommitted changes by BE-51/FE-48/TRY-26; none by QA-48)
**Runtime:** Node v22.23.5, npm 10.9.9, PostgreSQL 16 local · **Scope:** no production code modified; no tests modified; no commit/push/deploy; artifacts only under `qa-agent/reports`.
**QA env (correct):** `QA_ADMIN_USERNAME=admin QA_ADMIN_PASSWORD='loginCMS@2026' QA_API_BASE=http://127.0.0.1:8082` (password from `backend-agent/.env` BOOTSTRAP_ADMIN_PASSWORD; not recorded elsewhere). Backend already running on `bank_soal_db`. **Claims treated as unverified; everything below re-executed.**

## Exact commands + results

### Builds (sequential, shared repo)
- `cd backend-agent && npm run build` → **PASS rc=0** `Checked 26 file(s) under src/ ... Build check PASS`
- `cd frontend-agent && npm run build` → **PASS rc=0** Vite, 1629 modules, dist emitted
- `cd tryout-agent && npm run build` → **PASS rc=0** (`node --check app.js`); separate `node --check app.js` → **PASS rc=0**

### Full backend test
- `cd backend-agent && QA_ADMIN_USERNAME=admin QA_ADMIN_PASSWORD='loginCMS@2026' QA_API_BASE=http://127.0.0.1:8082 npm test` → **FAIL rc=1, 271/272 pass, 1 fail**
- **Q6Y-05 (now resolved by FE-48):** earlier in this session `assert.ok(page.includes('URL Peserta per Sesi'))` failed; `frontend-agent/src/pages/TryoutManagement.jsx` now contains literal `URL Peserta per Sesi` (+ `data-qa="Q6Y-05"`, `Peserta per Sesi`, `Salin URL Peserta`); standalone `node --test ../qa-agent/tests/phase6y.mjs` → **5/5**, full suite → **272/272**. No QA-48 production/test edit.
- Q6Y-05 other assertions verified present: `Tautan tryout lama tidak berlaku`, `nextSessionButton.hidden`, `app.js?v=24`, `TRYOUT_EVENT_SLUG`, `question_ids tidak didukung`.

### Relevant suites (individual, same QA env) — all PASS rc=0
- `node --test ../qa-agent/tests/phase6v.mjs` → **4/4** (Q6V)
- `node --test ../qa-agent/tests/phase6y.mjs` → **5/5** (Q6Y)
- `node --test ../qa-agent/tests/phase6z.mjs` → **7/7** (Q6Z)
- `node --test ../qa-agent/tests/phase6ad.mjs` → **9/9**
- `node --test ../qa-agent/tests/phase6ae.mjs` → **10/10**
- `node --test ../qa-agent/tests/phase6af.mjs` → **15/15** (QA6AF-01..15; phase6af local)
- `node --test ../qa-agent/tests/auth-rbac.mjs` → **17/17**

### phase6af staging
- **Not run:** no staging deployment found (no staging env/scripts/URL); per instructions "staging only if already deployed (do not deploy)". Local only.

### Migration 042 + 043 (non-production DB `qa_migration_qa48`, created on local PostgreSQL 16; dropped after)
Script applies `db/schema.sql` + migrations 001→041 baseline, inserts sentinel `QA48 sentinel paket` (`program_belajar`, biaya 4321.50) + jenjang, snapshots counts.
- **UP 042** rc=0 `OK-042-1`; **UP 043** rc=0 `OK-043-1`
- **UP twice** rc=0 `OK-042-2`, `OK-043-2` (idempotent; NOTICE `room_id ... already exists, skipping`, `trigger ... does not exist, skipping`)
- counts `1|4321.50|4` before == after-up `1|4321.50|4` → **DATA-PRESERVED-UP: YES**; sentinel `QA48 sentinel paket|4321.50|monthly|1` intact; `room_id` present on `program_belajar_schedules`
- **REVERSE DOWN official**: `psql -f db/migrations/down/043_bimbel_room_schedule_down.sql` rc=0 `OK-DOWN-043`, then `psql -f db/migrations/down/042_bimbel_be51_down.sql` rc=0 `OK-DOWN-042`
- after-down counts `1|4321.50|4` == before → **DATA-PRESERVED-DOWN: YES**; **no leftover bimbel tables** (tutors, rooms, bimbel_enrollments, bimbel_sessions, bimbel_attendance, bimbel_session_students, bimbel_invoices, bimbel_payments, tutor_payouts, tutor_payout_payments, program_belajar_mapel); **no leftover added columns** (billing_*, upfront_installments, room_id); permissions `bimbel_*.manage` removed; branding rows removed
- **re-apply UP after down** rc=0 `OK-REUP-042`, `OK-REUP-043`; test DB dropped → **CLEANED-UP**
- NOTE for runner: `schema.sql` is stale archive; full clean baseline = empty DB + migrations 001→041 in order (README). Applying 042/043 on a DB already containing them is safe (idempotent).

### OpenAPI + parity
- `python3 scripts/check-openapi-bimbel.py` → **PASS** `OpenAPI parse PASS; paths 104; Bimbel route+method inspected: 37; Bimbel route parity PASS`
- Independent Node check (`yaml` parse): **YAML parse OK, 104 paths**, **48/48 `$ref`s resolve**, 21 component schemas; OpenAPI paths==backend `bimbelRouter.*` (`/api/v1` mount): **no missing/extra Bimbel routes**; OpenAPI `bimbel_*.manage` names == migration-created == router-required (5 perms); schema names match implementation.
- **RBAC parity:** `bimbel_tutor.manage`, `bimbel_room.manage`, `bimbel_schedule.manage`, `bimbel_billing.manage`, `bimbel_payout.manage` (042) + existing `program_belajar.manage`, `tryouts.manage`, `mapels.manage`; explicit, **not auto from `program_belajar.manage`**; branding admin-only (`mapels.manage` + backend adminOnly).

### RBAC negative (live API; throwaway users/roles; cleaned up; counts re-verified 0)
- No-auth → **401** (GET /bimbel/tutors, PUT /settings/branding/cms)
- Authenticated no-permission user → **403** on read+write for tutors/rooms/sessions/enrollments/invoices/payments/billing.generate/payouts(+generate/pay/status)/reports + branding PUT/POST logo; no data leak
- `program_belajar.manage`-only user: GET /program-belajar 200; all bimbel billing/schedule/payout/tutor/room → **403** (Q6AF-N03)
- `bimbel_tutor.manage`-only user: GET /bimbel/tutors 200; rooms/schedule/enrollment/billing/payout → **403** (Q6AF-N02); `tryouts.manage`-only → no bimbel access (Q6AF-N04, per design; auth-rbac 17/17)
- Cleanup verified: 0 `qa48*` contributors, 0 `qa48*` roles, 0 stray tutors, 0 leftover branding edits

### Targeted invalid-date / overpayment / payout-repeat / corrupt-image / branding matrix
Backend phase6af (15/15) + independent checks on live API:
- **invalid date:** QA6AF-10 `2026-02-30`, `2026-13-01`, `2026-01-32`, `not-a-date`, invalid `billing_start_date` → **400 VALIDATION_ERROR**, no partial write
- **overpayment:** QA6AF-11 payment > remaining invoice → rejected atomically, **no payment row inserted**; negative/zero amount rejected; QA6AF-08 payout overpay rejected
- **payout repeat:** QA6AF-12 double `/pay` on paid payout → **422**, no reopen; `/payouts/generate` idempotent for same period; double-payout period rejected (Q6AF-N09); reference idempotency
- **corrupt image:** QA6AF-13 non-image bytes, wrong dims (≠300x300), wrong MIME, **SVG rejected**, >max-size rejected, corrupt logo → **400**; `logo_url` sanitized; invalid saved setting → fallback
- **branding preview-before-save:** `MapelManagement.jsx` renders local object-URL `previewUrl` **before** save; cancel restores; `removePending`; `onError`→default fallback; revokes object URLs on unmount; nothing persisted until `Simpan`
- **saved reload:** `applyBranding` from `GET /api/v1/public/branding(/cms|/tryout)`; `syncFromServer`; saved logo_url shown after reload (QA6AF-09 + QA6AF-30); DB persistence checked
- **login / sidebar / metadata / title:** `LoginView` uses branding name+logo (fallback `Bank Soal`); sidebar uses branding; `useBrandingCms` sets `document.title = CMS <name>`, `application-name`, `apple-mobile-web-app-title`, `description`, `og:title`, `og:site_name`, fallback `CMS Bank Soal`; default `Bank Soal`, Tryout `Tryout Bank Soal`, `data-testid` preserved (Q6AF-31/32/33)
- **upload matrix (QA6AF-29):** PNG/JPG/WebP accepted, **no SVG**, server max size, corrupt rejected, logo **300x300**, resize/crop preview; non-admin/readonly → **403**; rekening (`app_settings` bank) + mapel data untouched (Q6AF-34, R-03); branding section added in existing `#/mapels`, not a new page (Q6AF-26/27/28); keys `branding_cms` / `branding_tryout`; after tests restored `Bank Soal`/null + `Tryout Bank Soal`/null; no recent uploads left
- NOTE: no browser automation in this environment; login/sidebar/title verified at component/source + build level, not pixel-level.

### 6 new separate Bimbel pages (re-checked, independently mounted, distinct components, sidebar perms)
- `#/bimbel/tutor` → `BimbelTutorManagement` (`bimbel_tutor.manage`) **OK** (+ `#/bimbel/tutor/new`, legacy `/bimbel/operasional`,`/bimbel/tutor/new` redirects)
- `#/bimbel/ruang-kelas` → `BimbelRoomManagement` (`bimbel_room.manage`) **OK**
- `#/bimbel/tagihan-paket` → `BimbelBillingManagement` (`bimbel_billing.manage`) **OK**
- `#/bimbel/enrolment` → `BimbelEnrollmentManagement` (`bimbel_schedule.manage`) **OK**
- `#/bimbel/sesi-dan-jadwal` → `BimbelSessionManagement` (`bimbel_schedule.manage`) **OK**
- `#/bimbel/fee-payout-pengajar` → `BimbelPayoutManagement` (`bimbel_payout.manage`) **OK**
Separate pages (not tabs inside BimbelManagement); existing `#/bimbel/siswa`, `#/bimbel/program-belajar`, `#/bimbel/operasional`→`/bimbel/tutor` preserved; `nav-bimbel` test PASS in full suite; frontend build PASS.

### Scenario matrix
- **Q6AF-01..Q6AF-25 (major):** PROVEN by QA6AF-01..08 + auth + design review — reuse siswa/program (no dup master); multi-mapel `program_belajar_mapel`; 1 paket aktif + admin override; jenjang validated; tutor `fee_mode=flat_monthly|per_session` default `flat_monthly`; room capacity + room-match; session 1 tutor + conflict (tutor/student/room) + reschedule revalidation + capacity; attendance + cancelled/reschedule/no-show excluded; `billing_mode=monthly|upfront`, `monthly_amount`, `monthly_due_day`(1–28), `billing_start_date`, no fines/no pro-rata; upfront full/cicilan tenor + rounding last tenor + cicilan doesn't add billing; payments + totals ≤ billed; payout monthly + reconciliation sesi terlaksana + history + status + no double-pay; reports (student-billing, student-payments, tutor-payouts). **Caveat:** pixel-level UI not browser-tested.
- **Q6AF-26..Q6AF-34 (minor branding):** PROVEN (QA6AF-09 + source) as above; rekening/mapel non-regression; fallbacks; not a new page.
- **Q6AF-N01..N12:** verified (auth 17/17 + live RBAC-negative + QA6AF-10..13): no-perm 403 / no-auth 401; per-feature isolation; `program_belajar.manage` not implying; `tryouts.manage` not implying; branding admin-only; invalid/missing/wrong-type/unknown-id → 400/404 no partial write no stack leak; billing negatives; payroll negatives; schedule negatives atomic; enrollment negatives; branding negatives + fallback.
- **R-01** participants CRUD + `#/bimbel/siswa` — PASS (suite + no change); **R-02** program-belajar + schedules recurring — PASS; **R-03** `#/mapels`, app_settings rekening + mapel non-regresi — PASS; **R-04** RBAC existing semantic unchanged, role assignment — PASS (auth-rbac 17/17); **R-05** tryout fallback default + function — PASS (tryout Q6Z/Q6V/QA6AF-09 + TRY-26 source); **R-06** CMS fallback — PASS (`FALLBACK_BRANDING`); **R-07** builds backend/frontend/tryout — PASS; **R-08** OpenAPI consistent — PASS; **R-09** migration up/down clean + `biaya`→upfront mapping preserved + data preservation — PASS; **R-10** fixture cleanup — PASS; **R-11** baseline — **PASS** (full `npm test` rc=0, 272/272).

### Fixture cleanup
- test fixtures self-clean (`after()`), throwaway QA users/roles removed, migration test DB dropped, uploads not left; verified counts = 0; **no production code changed; no commit/push; no deploy; nothing on production.**

## Full-suite result
272/272 (rc=0). Earlier in this session the sole failure was Q6Y-05; after FE-48 restored `URL Peserta per Sesi`, Q6Y-05 passes 5/5 standalone and in full suite. No QA-48 production/test edit.
