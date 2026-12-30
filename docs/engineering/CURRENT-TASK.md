# Current Task — ShopOS Repair & Baseline

**Task ID:** REPAIR-001  
**Objective:** Fix the two known broken JSX files (EmailVerifiedScreen.tsx, HospitalIPD.tsx), establish a clean test/build baseline, then create engineering reference maps and complete Q07 audit.

## Files Being Modified
- `src/design-system/screens/EmailVerifiedScreen.tsx` — fixed unclosed `<p>` tag
- `src/industries/healthcare/components/HospitalIPD.tsx` — fixed JSX syntax, missing state, undefined variables, broken event handlers
- `src/industries/healthcare/state/HCContext.tsx` — added `emergencyCases` state, `admitPatient`, `completeDischarge`, `markBedCleaned` functions; fixed import paths

## Existing Dependencies
- `src/design-system/ui/AuthShell.tsx` — auth shell component used by EmailVerifiedScreen
- `src/design-system/ui/Dialog.tsx` — dialog component used by HospitalIPD admit form
- `src/design-system/ui/index.ts` — barrel exports for UI components
- `src/industries/healthcare/state/HCContext.tsx` — healthcare demo state context
- `src/industries/healthcare/types/healthcare.ts` — healthcare domain types
- `src/industries/healthcare/components/Primitives.tsx` — DemoBanner, SectionHeader

## Acceptance Criteria
- [x] EmailVerifiedScreen.tsx — valid JSX, no unclosed tags
- [x] HospitalIPD.tsx — valid JSX, all variables defined, all event handlers valid
- [x] HCContext.tsx — compiles, exports DEMO_WATERMARK_TEXT, has admit/discharge/markCleaned functions
- [x] `npm test` — 380/380 passing
- [x] `npm run typecheck` — zero errors (328 pre-existing errors resolved in the working baseline)
- [x] `npm run lint` — zero errors (warnings only, OK)
- [x] `npm run build` (vite build) — succeeds

## Completed Steps
- [x] Fixed EmailVerifiedScreen.tsx unclosed `<p>` tag
- [x] Fixed HospitalIPD.tsx JSX syntax (missing braces, broken strings, unclosed tags)
- [x] Added missing state variables to HospitalIPD (admitOpen, admitError, admPatientId, admBedId, admType, admReason)
- [x] Added TODAY_ISO constant to HospitalIPD
- [x] Connected handleAdmit to a form in HospitalIPD Dialog
- [x] Added admitPatient, completeDischarge, markBedCleaned to HCContext
- [x] Added emergencyCases state to HCContext
- [x] Fixed HCContext import path (./types/healthcare → ../types/healthcare)
- [x] Exported DEMO_WATERMARK_TEXT from HCContext
- [x] Tests pass: 380/380
- [x] Vite build succeeds
- [x] Created docs/engineering/00-REPOSITORY-MAP.md
- [x] Created docs/engineering/02-COMPONENT-CATALOGUE.md
- [x] Created docs/engineering/03-FUNCTION-REGISTRY.md
- [x] Created docs/engineering/04-DATABASE-MAP.md
- [x] Created docs/engineering/05-API-REGISTRY.md
- [x] Created docs/engineering/06-ROUTE-REGISTRY.md

## Remaining Steps
- [ ] Complete Q07 audit (audit-only)
- [ ] Begin implementation of TODO tasks from tasks.md

## Last Test Result
380/380 tests passing, 45 test files

## Last Verified Commit
`aada1c7` (docs(agents): adopt short repository-driven development commands)

## Baseline status (2026-12-30)
- `npm run typecheck` clean; `npm run lint` exit 0 (warnings only); `npm test` 46 files / 388 tests passed; `npm run build` succeeded.
- Rate limiter hardened to whole-token refill with deterministic fake-timer coverage; PGlite platform test wait budget raised to 10s for slow-device RPC latency (assertions preserved).
