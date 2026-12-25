# INTEGRATION_TEST_REPORT.md

## Baseline evidence (2026-12-26)

### Production (`/data/user/0/ai.antigem/files/home/Shop-OS-UDBHAV`, `main@daedf86`)
- `npm test`: PASS (`45` test files passed, `380` tests passed). Duration ~194s on this Android env; PGlite canvas `toDataURL` notices observed but tests passed.
- `npm run typecheck`: FAIL (pre-existing). 30 errors in unrelated/shared UI and platform files (`src/modules/platform/duplicateCleanup.ts`, `src/shared/cache.ts` TS1294 erasable syntax, `src/shared/debounce.ts`, `src/shared/security.test.ts`, `src/shared/ui/*` transitions/forms tests/types). No typecheck-clean claim.
- `npm run build`: not rerun in this slice (previous production build/deploy succeeded; Vercel uses `npm run build:vercel`).

### Prototype v2 (`/tmp/opencode/shopos-design-v2`, extracted read-only)
- Source audit reports present in archive: `TEST_REPORT.md` claims 15 files / 37 tests pass, coverage 80.55% statements / 78.49% branches / 81.81% functions / 84.1% lines.
- Independent execution in this env: NOT YET RUN (Phase 2 INT-003 pending). Will run isolated in prototype dir before relying on claims.

## Integration slices

| Slice | Tests | Result | Notes |
|---|---|---|---|
| INT-000/001 Baseline + mapping docs | inspection only | PASS | No production code changed. |
