# COMPONENT_MIGRATION_MAP.md

Source: prototype v2 `src/shared/ui/*`, `src/shared/motion/*`, `src/layout/*`, `src/styles/*`.  
Production target: `src/design-system/ui/*`, `src/design-system/screens/*`, `src/app/*`.

| Prototype component | Production destination | Action | Notes / risk |
|---|---|---|---|
| `shared/ui/BrandMark.tsx` | `src/design-system/ui/BrandMark.tsx` | MERGE | Prod already has BrandMark; keep production branding props, adopt a11y/size variants if needed. |
| `shared/ui/Button.tsx` | `src/design-system/ui/Button.tsx` | MERGE | v2 adds `success` variant, `icon` size, motion/gradient. Keep existing API stable; avoid breaking callers. |
| `shared/ui/Card.tsx` | `src/design-system/ui/Card.tsx` | MERGE | Align padding/radius tokens to `--udbhav-ds-*`. |
| `shared/ui/Dialog.tsx` | `src/design-system/ui/Dialog.tsx` | MERGE | v2 uses `motion` AnimatePresence + focus trap; prod has focus trap but no motion. Port focus-trap improvements carefully; add motion only with dep decision. |
| `shared/ui/Drawer.tsx` | `src/design-system/ui/Drawer.tsx` | MERGE | v2 adds focus trap + motion. Prod missing trap (risk). High value a11y fix. |
| `shared/ui/DataTable.tsx` | `src/design-system/ui/DataTable.tsx` | MIGRATE | Needed for catalogue/customers/finance/reports screens. |
| `shared/ui/EmptyState.tsx` | `src/design-system/ui/EmptyState.tsx` | MIGRATE | Use for real empty states (no fake data). |
| `shared/ui/Skeleton.tsx` | `src/design-system/ui/Skeleton.tsx` | MIGRATE | Loading states. |
| `shared/ui/StatusPill.tsx` | `src/design-system/ui/StatusPill.tsx` | MIGRATE | Map to real status enums; review regulated wording. |
| `shared/ui/Toast.tsx` | `src/design-system/ui/Toast.tsx` | MIGRATE | Needed for app feedback; wire to existing notification patterns. |
| `shared/ui/TextField.tsx` | `src/design-system/ui/TextField.tsx` | MERGE | Prod already exists; compare label/error/a11y. |
| `shared/ui/Select.tsx` | `src/design-system/ui/Select.tsx` | MIGRATE | Needed by forms. |
| `shared/ui/SearchBar.tsx` | `src/design-system/ui/SearchBar.tsx` | MIGRATE | Needed by list screens. |
| `shared/ui/Tabs.tsx` | `src/design-system/ui/Tabs.tsx` | MIGRATE | Needed by dashboard/catalogue/adapters. |
| `shared/ui/Badge/Chip/Avatar/Divider/Tooltip` (if present) | `src/design-system/ui/*` | MIGRATE AS NEEDED | Only when a migrated screen needs them. |
| `shared/motion/*` (12 primitives) | `src/design-system/motion/*` (new) or adopt selectively | DEFER/SELECTIVE | Requires `motion` dep. Bring only primitives used by adopted screens; respect reduced-motion. |
| `layout/AppLayout` / nav / sidebar | `src/app/layout/*` or `src/app/App.tsx` composition | MIGRATE/REBUILD | Must wrap existing real routes; do not break route guards/entitlements. |
| `styles/tokens.css` | `src/design-system/tokens.css` | MERGE | v2 has similar palette but different naming (`--udbhav-*`); prod uses namespaced `--udbhav-ds-*` plus existing `--udbhav-*` in app.css. Keep namespace compatibility. |
| `src/App.tsx` (prototype router) | do not copy | DISCARD | Prototype uses local ScreenId state; production uses pathname routing + real services. |
| `src/data/fixtures.ts`, `extendedFixtures.ts` | tests/fixtures only (if needed) | ISOLATE | Never import into production routes. |
| `src/services/contracts.ts` | reference for mapping only | REFERENCE | Production contracts are real services/RPCs; do not replace. |
| Prototype screens `public/*` | `src/design-system/screens/*` | MERGE (done for auth/landing) | Verify-email/resend may need real backend hookup. |
| Prototype screens `dashboard/*` | `src/app/routes/dashboard.tsx` + components | MERGE | Real metrics only. |
| Prototype screens `catalogue/stock/pos/*` | `src/industries/*` routes/components | MERGE | Keep business logic/RPCs; adapt UI. |
| Prototype screens `customers/finance/purchasing/reports/*` | new routes under `src/app/routes/*` + module services | MIGRATE | Only where module service exists. |
| Prototype screens `settings/staff/security/subscriptions/*` | new routes + existing services | MIGRATE | Permission-gated; real data. |
| Prototype screens `platform-admin/*` | `src/app/routes/platform.tsx` | MERGE | P12 already real. |
| Prototype screens `legal/*` | static reviewed content | OWNER_DECISION_REQUIRED | Legal review needed before publish. |
| Prototype screens `sync/import/hardware/help/*` | defer | BACKEND_REQUIRED / OWNER_DECISION | No fake integrations. |

## Migration order

1. Tokens/focus/a11y primitives (no business logic).
2. Shared UI used by multiple screens (DataTable, StatusPill, EmptyState, Skeleton, Toast, Select).
3. App shell for authenticated routes.
4. Dashboard/onboarding.
5. Existing-backend domain screens.
6. Backend-required screens after contracts exist.
