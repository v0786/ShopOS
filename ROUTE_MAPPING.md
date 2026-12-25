# ROUTE_MAPPING.md

Source prototype (inspected read-only): `/storage/emulated/0/ai.antigem/files/usr/tmp/opencode/shopos-design-v2` extracted from `/storage/emulated/0/Download/shopos-by-udbhav (2).zip` (2026-12-25).  
Production: `v0786/ShopOS` `main` @ `daedf86` (Vite + React + TS + Tailwind + Supabase). Existing backend/shared engines preserved (`src/modules/*`, `src/industries/*`, Supabase migrations/RPC/RLS).

| Prototype route (ScreenId) | Production route/screen | Existing implementation | Reusable prototype components | Required backend contract | Missing functionality | Integration complexity | Dependencies | Acceptance criteria | Classification |
|---|---|---|---|---|---|---|---|---|---|
| `landing` | `/` (unauth) | `src/design-system/screens/LandingScreen.tsx`, `App.tsx` (Phase 1) | Hero/domain/trust blocks, motion CTA | None (public) | v2 copy/CTA polish, analytics optional | Low | none | Public renders, CTAs to `/login` `/register`, no auth required | MERGE |
| `signin` | `/login` | `src/design-system/screens/SignInScreen.tsx` via `AuthShell` | 3-step email-first form, social buttons UI (optional) | `src/features/auth/authService.signIn` / Supabase Auth | OAuth/MFA only if approved/supported | Low | Supabase Auth | Real sign-in, inline errors, password toggle, redirects to workspace | MERGE |
| `signup` | `/register` | `src/design-system/screens/CreateAccountScreen.tsx` | validation UX, brand shell | `authService.signUp` | email verification follow-up UX | Low | Supabase Auth | Real signup, validation, no fake success | MERGE |
| `forgot-password` | `/forgot-password` | `src/design-system/screens/ForgotPasswordScreen.tsx` | confirmation state | `authService.resetPassword` | rate-limit UX copy only | Low | Supabase Auth | reset request sent/errors shown | ALREADY_IMPLEMENTED |
| `verify-email` | `/verify-email` | `src/design-system/screens/VerifyEmailScreen.tsx` | resend/status UI | Supabase auth verification/resend | real resend/status binding | Low | Supabase Auth | route renders unauth, back to sign-in works | MIGRATE |
| `onboarding` | `/onboarding` | `src/app/routes/onboarding.tsx` | wizard layout/progress | `modules/workspace.provisionWorkspace` RPC | align to v2 visual, keep server rules | Med | Z00/E02/E15 | real org/store/trial created, no fake completion | MERGE |
| `dashboard` | `/dashboard` fallback | `src/app/routes/dashboard.tsx` | KPI cards/charts/range selector | `modules/workspace.getDashboard` | richer widgets mapped to real metrics only | Med | E14/workspace | real scoped metrics, loading/empty/error | MERGE |
| `catalogue` | `/grocery` (+ mobile/restaurant catalogue sections) | `src/industries/*` + `src/modules/catalogue/service.ts` | DataTable forms/import drawer | E04 catalogue RPCs | unified catalogue route, CSV import backend | Med | E04/E05 | real CRUD/search/validation/permissions | MERGE |
| `stock-batches` | grocery stock flows | `src/industries/grocery/*`, `src/modules/stock/service.ts` | batch/adjust/transfer UI | E05 stock RPCs | import/adjustment UI wiring | High | E05/E17 | real stock moves, FEFO, no negative stock | MERGE |
| `pos` | `/grocery/pos` (real) | `src/industries/grocery/pos.*`, `src/modules/sale/service.ts` | cart/tender/IMEI/repair panel | E06/E07/E08/E09 | server-authoritative totals/numbering | High | E06-E09 | confirmed sale only via RPC, idempotent, offline draft policy | MERGE |
| `purchasing` | none | `src/modules/purchasing/service.ts` | PO/GRN/return/payment UI | E10 purchasing RPCs | route + screen wiring | Med | E10 | PO receive/return/payment persisted & audited | MIGRATE |
| `customers` | none | `src/modules/crm/service.ts` | customer/Khata UI | E09 CRM RPCs | route + screen wiring | Med | E09 | customer/ledger/payment real, credit policy enforced | MIGRATE |
| `finance` | none | `src/modules/finance/service.ts` | expense/cash-session UI | E11 finance RPCs | route + screen wiring | Med | E11 | expense/void/cash close real, audited | MIGRATE |
| `appointments` | `/clinic`, `/salon` | `src/industries/clinic/*`, `src/industries/salon/*`, `src/modules/scheduling/service.ts` | calendar/booking UI | E12 scheduling RPCs | unified appointments view | Med | E12 | no overlaps, real statuses, entitlement-gated | MERGE |
| `tax-invoicing` | none | `src/modules/tax/calculation.ts`, E07 DB | GST settings/invoice UI | E07 settings/numbering RPCs | settings route/UI | Med | E07 | GST settings saved server-side, compliant labels | MIGRATE |
| `reports` | `/grocery/returns` partial | `src/modules/reports/service.ts` | report cards/filters | E14 report RPCs | full report center | Med | E14 | numbers reconcile to source records | MIGRATE |
| `notifications` | none | `src/modules/notifications/service.ts` (sandbox) | outbox/consent UI | E13 sandbox outbox | route/UI | Low | E13 | sandbox only, no live sends | MIGRATE |
| `files` | none | `src/modules/files/service.ts` | files/documents UI | E17 storage RPCs/policies | route/upload UX | Med | E17 | tenant-scoped upload/list/soft-delete | MIGRATE |
| `audit` | none | `audit_events` / E16 | audit table/filter UI | read-only audit query/RPC | safe read API | Med | E16 | immutable scoped events, no mutation | MIGRATE |
| `subscriptions` | none | `src/modules/entitlements/service.ts`, Cashfree sandbox | plan/grace UI | E15 entitlements + Cashfree sandbox | wire real entitlement state | Med | E15/D-013 | plan state real; Cashfree sandbox only; no live charge | MERGE |
| `integrations` | none | `src/modules/integrations/service.ts` (sandbox) | connectors UI | E18 sandbox | route/UI | Low | E18 | sandbox/no live connectors | MIGRATE |
| `platform-admin` | `/platform` | `src/app/routes/platform.tsx`, `src/modules/platform/service.ts` | admin tables/actions | platform RPCs (P12) | richer admin UI | Med | P12 | platform_admin only, audited, no hidden bypass | MERGE |
| `settings` | none | partial workspace settings | settings forms | E02/E07/E15/workspace settings | settings routes/forms | Med | A04/E07 | scoped settings persist, validation | MIGRATE |
| `staff-management` | none | E03 memberships/assignments | staff/invite/role UI | membership/assignment RPCs | route/UI | High | A03/A04 | server-enforced roles/branches, audited | MIGRATE |
| `sync-centre` | none | offline draft concept only | sync queue UI | local draft queue + sync contract | real draft store/conflict resolution | High | offline policy/owner | drafts labeled pending, never confirmed money | BACKEND_REQUIRED |
| `hardware` | none | none | device settings UI | local device/print bridge | hardware bridge/permissions | High | owner decision | no fake connect/print claims | OWNER_DECISION_REQUIRED |
| `security` | none | Supabase auth partial | session/MFA UI | auth sessions/MFA APIs | real session list/revoke/MFA if supported | Med | E01 | real data only; no fake revoke | MIGRATE |
| `help-centre` | none | none | tickets UI | support backend | ticket backend | Med | product decision | no fake ticket creation | BACKEND_REQUIRED |
| `data-import` | none | none | import wizard UI | import/validation jobs | CSV mapping/commit backend | High | E04/E05/E09 | dry-run validation before commit | BACKEND_REQUIRED |
| `invite-accept` | none | none | invite acceptance UI | invite token RPC/service | invite tokens/expiry | Med | A03 | token-validated membership grant | BACKEND_REQUIRED |
| `repair-track` | none | mobile repair data exists | public tracker UI | scoped repair lookup RPC | public safe lookup endpoint | Med | mobile/E06B | no PII leak; ticket+phone scoped | MIGRATE |
| `system-states` | none | none | status UI | health/status source | real health signals | Low | ops | honest state only | MIGRATE |
| `privacy` / `terms` | none | none | legal copy screens | static reviewed content/CMS | legal review | Low | legal/owner | reviewed copy, no medical/billing overclaim | REGULATORY_BLOCKED |
| `not-found` | fallback | dashboard fallback currently | NotFound UI | none | explicit 404 route | Low | router | unknown route shows 404 | MIGRATE |
| `kitchen-display` | none (restaurant exists) | `src/industries/restaurant/*` | KDS board UI | restaurant/KOT state | KOT state model/API | Med | restaurant | entitlement + real statuses | MIGRATE |
| `adapter-grocery` | `/grocery*` | implemented | grocery adapter visuals | existing grocery services | visual merge only | Med | grocery | existing flows preserved | MERGE |
| `adapter-restaurant` | `/restaurant` | implemented | restaurant adapter visuals | existing service | visual merge only | Med | restaurant | existing flows preserved | MERGE |
| `adapter-clinic` | `/clinic` | implemented | clinic adapter visuals | existing service | visual merge only | Med | clinic | existing flows preserved | MERGE |
| `adapter-pharmacy` | `/pharmacy` | implemented, regulated/locked | pharmacy adapter visuals | pharmacy services + compliance | activation blocked by policy | Med | P17/regulatory | no activation; synthetic/test only | REGULATORY_BLOCKED |
| `adapter-salon` | `/salon` | implemented | salon adapter visuals | existing service | visual merge only | Med | salon | existing flows preserved | MERGE |
| `adapter-mobile-repair` | `/mobile` | implemented | repair adapter visuals | existing service | visual merge only | Med | mobile | no passcode fields; existing flows preserved | MERGE |
| `style-guide` | none | none (dev-only) | StyleGuide + motion lab | none | dev-only gating | Low | none | not exposed as production workflow | MIGRATE |
