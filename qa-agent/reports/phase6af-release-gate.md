# QA-48 Fase 6af Release Gate

**Decision: GO**
**Date:** 2026-12-04 · **Commit:** `4f16deddb93b7ad012ba6e25158e866c7e6b9071` (+ pre-existing BE-51/FE-48/TRY-26 uncommitted work incl. Q6Y-05 marker restore; nothing by QA-48)
**Evidence:** `qa-agent/reports/phase6af-report.md` (full matrix Q6AF-01..34, Q6AF-N01..N12, R-01..R-11, exact commands + results)
**Scope honesty:** everything re-executed; QA-48 changed no production code or test; no commit/push; no deploy; no production DB; migration on throwaway non-production DB; no staging deployed (not run); no browser pixel test; **note:** earlier in this session Q6Y-05 failed (271/272); after FE-48 restored `URL Peserta per Sesi` it passes 5/5 and full baseline is 272/272 rc=0.

## Gate criteria check

| # | Criterion | Result |
|---|---|---|
| 1 | Q6AF-01..Q6AF-25 major PASS | **PASS** (QA6AF-01..08 + auth + review; UI not pixel-tested) |
| 2 | Q6AF-26..Q6AF-34 minor PASS | **PASS** |
| 3 | Q6AF-N01..N12 PASS; explicit perms; names locked | **PASS** (auth 17/17 + live 401/403 RBAC-negative + QA6AF-10..13; 5 `bimbel_*.manage`; no auto `program_belajar.manage`; `tryouts.manage`/`mapels.manage` separation; branding admin-only) |
| 4 | R-01..R-11 PASS; no baseline regression; rekening/mapel non-regresi | **PASS** (full `npm test` rc=0 272/272; R-09 migration+preservation; R-10 cleanup; R-11 baseline) |
| 5 | PM decisions verified (billing monthly/upfront + tenor + rounding last + no fines/no pro-rata + cicilan-not-add; `monthly_amount`/`monthly_due_day`/`billing_start_date`; `flat_monthly|per_session` default `flat_monthly` + monthly payout + reconciliation; 1 paket aktif + admin override; multi-mapel; 1 tutor/sesi; konflik + ruang cocok + kapasitas; branding PNG/JPG/WebP no SVG + 300x300 + max + fallback + CMS name title/login/sidebar/metadata + Tryout separate) | **PASS** |
| 6 | Required evidence complete | **PASS** (commands+outputs; no pixel/browser runtime; staging not deployed) |
| 7 | Builds backend/frontend/tryout; OpenAPI consistent; migration clean; fixture cleanup clean | **PASS** |

## Verified this run
- Backend `npm run build` **PASS**; Frontend `npm run build` **PASS** (1629 modules); Tryout `npm run build` **PASS** + `node --check app.js` **PASS**
- Full backend `npm test` correct QA env (`QA_ADMIN_USERNAME=admin QA_ADMIN_PASSWORD=… QA_API_BASE=http://127.0.0.1:8082`) **rc=0, 272/272, 0 fail**; standalone **Q6Y 5/5**, **phase6af 15/15**; Q6V 4/4, Q6Z 7/7, phase6ad 9/9, phase6ae 10/10, auth-rbac 17/17 (earlier this session); phase6af local PASS; staging not run
- Migration **042+043 UP twice + reverse DOWN + re-up**, rc=0, non-production DB; **data preservation YES up & down**; no leftovers; DB dropped (re-run this session after full test)
- `scripts/check-openapi-bimbel.py` **PASS**; YAML parse PASS; route parity; schema/RBAC parity
- Targeted matrix (invalid-date→400, overpayment atomic reject, payout repeat reject/idempotent, corrupt/SVG/nonimage/oversize/dim reject+fallback, branding preview-before-save + saved reload + login + sidebar + metadata/title + upload matrix); RBAC negative; **6 separate Bimbel pages**; fixture cleanup (0 leftovers; branding `Bank Soal`/`Tryout Bank Soal` null restored)

## Why GO
All plan §F criteria 1–7 met; full baseline 100%; nothing red; no new P0/P1; no baseline regression; Q6Y-05 resolved; evidence complete; no production edits; no commit/push/deploy. Earlier NO-GO solely on Q6Y-05 is superseded by re-executed green evidence.

## Known issues (non-blocking, honest)
- No browser pixel/runtime test in this environment (UI verified at source + build + API).
- Staging not deployed; not run per instruction.
- QA-48 itself changed nothing; Q6Y-05 fix is FE-48's pre-existing working-tree edit, re-verified by QA-48, not committed by QA-48.
