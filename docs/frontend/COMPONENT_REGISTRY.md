# ShopOS Frontend Component Registry

**Project:** UDBHAV.AI ShopOS  
**Repo:** `/data/user/0/ai.antigem/files/home/UDBHAV-shopos` (branch `main`)  
**Owner:** Frontend / UX  
**Status:** Draft — based on source-code audit 2026-12-28  
**Protocol:** SHOS §3 Repository-first architecture; §6 Professional visual standards

## 1. How to use this registry

- **Check before creating:** Does a component with this purpose already exist? Can it be improved or reused?
- **One implementation per purpose:** Never create separate implementations of the same component merely to change colours. Industry theming is done through shared tokens (Layer C accents), not duplicate components.
- **Placement:** Foundation primitives live in `src/shared/ui/`; shared app components in `src/shared/patterns/`; industry-specific variants live under `src/industries/<industry>/`.
- **Every entry:** purpose, location, status, props/contract, accessibility, reuse, dependencies, tests, license.

## 2. Foundation primitives — `src/shared/ui/` (approved design system, D02/D04)

These consume `--udbhav-*` tokens from `src/shared/tokens.ts` and `src/shared/theme.ts`. Light + dark themes. Accessibility-reviewed.

| Component | File | Props/contract | Status | Accessibility | Tests | Reuse |
|-----------|------|----------------|--------|---------------|-------|-------|
| Button | `src/shared/ui/Button.tsx` | `variant` (primary\|secondary\|danger\|ghost), `size` (sm\|md\|lg), `loading`, `loadingText`, `fullWidth`, `type`; disables on `loading`; `aria-busy` | DONE | focus ring, `aria-busy`, double-submit guard, min 44px touch | `ui.test.tsx` | All industries, app shell, public pages |
| TextField | `src/shared/ui/Field.tsx` | `label`, `hint`, `error`, `numeric`, `required`; `aria-invalid`, `aria-describedby` | DONE | label targets control, error→alert, hint→description | `ui.test.tsx` | All forms |
| SelectField | `src/shared/ui/Field.tsx` | `label`, `options[]`, `hint`, `error`, `required` | DONE | label targets control, error→alert | `ui.test.tsx` | All forms |
| Dialog | `src/shared/ui/Dialog.tsx` | `open`, `title`, `description`, `onClose`, `footer`, `closeOnBackdrop`; native `<dialog>` | DONE | focus trapped, Escape closes, focus returns to opener, `aria-modal` | `ui.test.tsx` | All modals |
| DataTable | `src/shared/ui/DataTable.tsx` | `caption`, `columns[]`, `rows[]`, `getRowKey`, `emptyMessage`, `onRowClick` | DONE | table role, caption, row keyboard (Enter/Space), no nested key interception | `ui.test.tsx` | All list/table views |
| Tabs | `src/shared/ui/Tabs.tsx` | `ariaLabel`, `activeId`, `onChange`, `items[]` (id/label/content/disabled) | DONE | ArrowLeft/Right/Wrap, Home/End, disabled skipped, tab focus retained | `ui.test.tsx` | All tabbed sections |
| StatusBadge | `src/shared/ui/Feedback.tsx` | `tone` (success\|warning\|error\|info), `label`; symbol + text (never color alone) | DONE | symbol + label, non-color cues | `ui.test.tsx` | All status indicators |
| NotificationBanner | `src/shared/ui/Feedback.tsx` | `tone`, `title`, `message`, `onDismiss`; `role=alert`/`status`, `aria-live` | DONE | error=assertive, else polite | `ui.test.tsx` | All notifications |
| Skeleton | `src/shared/ui/Skeleton.tsx` | `SkeletonText`, `SkeletonBlock`, `SkeletonCircle`, `SkeletonList`, `SkeletonCard` | DONE | reduced-motion aware | `skeleton.test.tsx` | Loading states |
| LazyImage | `src/shared/ui/LazyImage.tsx` | `src`, `alt`, loading/error states | DONE | alt text, error fallback | `lazyImage.test.tsx` | Images |
| Transitions | `src/shared/ui/Transitions.tsx` | `transitionDuration`, `transitionEase`, `transition`, `prefersReducedMotion()`, `PageTransition` | DONE | respects prefers-reduced-motion | `transitions.test.tsx` | Route/page enter-exit |
| StoragePicker | `src/shared/ui/StoragePicker.tsx` | `locale`, `levels`, `value`, `onChange`, `required`, `error`, `disabled`, `label`, `hint`; zone→aisle→rack→shelf/bin cascade | DONE (D05) | label→control association, alert error, disabled child levels, confirm disabled until complete | `d05.test.tsx` | Stock/receiving (E05C), pharmacy (PH07) |
| ScanPrintStates | `src/shared/ui/ScanPrintStates.tsx` | `operation` (scan|print), `status` (idle|loading|success|error), `message`, `onRetry`, `locale` | DONE (D05) | symbol + label (never color alone), aria-busy while loading, Retry disabled when unwired | `d05.test.tsx` | Barcode/label/receipt (I06) |
| Drawer | `src/shared/ui/Drawer.tsx` | `open`, `title`, `description`, `onClose`, `children`, `footer`, `placement`, `closeOnBackdrop`, `locale` | DONE (D05) | focus trapped + returned to opener, Escape closes, backdrop close | `d05.test.tsx` | Forms/modals across industries |
| BottomNav | `src/shared/ui/BottomNav.tsx` | `items[]`, `activeId`, `onChange`, `locale`; null above 768px | DONE (D05) | aria-current active item, navigation role, aria-label | `d05.test.tsx` | Admin/field mobile shell |

## 3. Shared patterns — `src/shared/patterns/` (D03)

| Component | File | Purpose | Status | Tests |
|-----------|------|---------|--------|-------|
| StatePanel | `src/shared/patterns/StatePanel.tsx` | loading/empty/error/offline/permissionDenied states; `onRetry` for retryable | DONE | `patterns.test.tsx` |
| Form validation | `src/shared/patterns/validation.ts` | shared validation helpers | DONE | `patterns.test.tsx` |
| usePosShortcuts | `src/shared/patterns/usePosShortcuts.ts` / `.tsx` | F2 search, F8 checkout, Escape cancel; touch quick amounts | DONE | `patterns.test.tsx` |

## 4. Shell / layout — `src/app/shell/` and `src/app/`

| Component | File | Purpose | Status | Notes |
|-----------|------|---------|--------|-------|
| Shell | `src/app/shell/Shell.tsx` | Sidebar + Header + content layout | DONE | responsive sidebar/mobile nav |
| Sidebar | `src/app/shell/Sidebar.tsx` | navigation; `Button` from shared/ui | DONE | |
| Header | `src/app/shell/Header.tsx` | top bar; `StatusBadge` from shared/ui | DONE | |
| LazyRoute | `src/app/LazyRoute.tsx` | explicit named-export lazy loading per industry route | DONE | load-error tests |

## 5. Industry adapters — `src/industries/<industry>/`

| Industry | Route/components | UI system used | Status |
|----------|-----------------|----------------|--------|
| grocery | `route.tsx`, `components.tsx`, `pos.components.tsx`, `returns.components.tsx` | `src/shared/ui/` | DONE (P07) |
| mobile/electronics | `route.tsx`, `components.tsx` | `src/shared/ui/` | DONE (P08) |
| restaurant | `route.tsx`, `components.tsx` | `src/shared/ui/` | DONE (P09) |
| clinic | `route.tsx` | `src/shared/ui/` | DONE (P10) |
| salon | `route.tsx`, `components.tsx` | `src/shared/ui/` | DONE (P11) |
| healthcare (DEV synthetic demo) | `route.tsx`, `components/*` | `src/shared/ui/` + `src/shared/patterns/` | MIGRATED 2026-12-28 (was `src/design-system/ui/`) |
| pharmacy | `route.tsx` | `src/shared/ui/` | synthetic only (P17) |

## 6. Parallel / duplicate design system — `src/design-system/` (NOT approved — P0-1)

| Component | File | Problem |
|-----------|------|---------|
| Button | `src/design-system/ui/Button.tsx` | duplicates `src/shared/ui/Button.tsx`; `--udbhav-ds-*` tokens, Plus Jakarta Sans |
| TextField / SelectField / Textarea | `src/design-system/ui/` | duplicate Field primitives |
| Dialog / Drawer | `src/design-system/ui/` | duplicate Dialog; Drawer not in shared/ui |
| DataTable / Tabs | `src/design-system/ui/` | duplicate table/tabs |
| StatusBadge / NotificationBanner | `src/design-system/ui/` | duplicate feedback |
| Skeleton | `src/design-system/ui/Skeleton.tsx` | duplicate Skeleton |
| BrandMark | `src/design-system/ui/BrandMark.tsx` | logo mark, used by landing/auth screens |
| KpiCard | `src/design-system/ui/KpiCard.tsx` | duplicates `src/components/StatCard.tsx` intent |
| Pagination | `src/design-system/ui/Pagination.tsx` | not in shared/ui |
| Toast | `src/design-system/ui/Toast.tsx` | toast provider, not in shared/ui |
| CheckboxToggle | `src/design-system/ui/CheckboxToggle.tsx` | checkbox/toggle, not in shared/ui |
| EmptyState | `src/design-system/ui/EmptyState.tsx` | duplicates StatePanel intent |

Consumers of `src/design-system/ui/`:
- `src/app/App.tsx` public/auth screens (LandingScreen, SignInScreen, CreateAccountScreen, ForgotPasswordScreen, VerifyEmailScreen, EmailVerifiedScreen) via `src/design-system/screens/*` — public marketing/auth layer (expressive motion appropriate here per SHOS §7).
- `src/app/app.css` imports `src/design-system/tokens.css` (`--udbhav-ds-*` tokens).

All industry adapters (grocery, mobile, restaurant, clinic, salon) and the healthcare DEV demo now use `src/shared/ui/` + `src/shared/patterns/`.

## 7. Unregistered / third variants

| Component | File | Problem |
|-----------|------|---------|
| StatCard | `src/components/StatCard.tsx` | dashboard KPI card; hardcoded `stone-*` Tailwind colors, not using `--udbhav-*` tokens; not exported from `src/shared/ui/index.ts` (re-exported from `../../components/StatCard`) |

## 8. Required actions

1. **P0-1:** Decide ONE design system. Keep `src/shared/ui/` (documented, tested, `--udbhav-*`) as the single source of truth. Migrate `src/design-system/ui/` consumers (healthcare + App.tsx screens) to `src/shared/ui/`. Either retire `src/design-system/ui/` or subsume its unique components (Drawer, Toast, Pagination, Checkbox/Toggle, Textarea, BrandMark) into `src/shared/ui/` under the `--udbhav-*` token contract. Do not maintain two token systems.
2. **P0-3:** Register StatCard in the registry; align its colors to `--udbhav-*` tokens; export from `src/shared/ui/index.ts` or remove the duplicate `src/components/StatCard.tsx`.
3. **P1:** Promote unique `src/design-system/ui/` components (Drawer, Toast, Pagination, Checkbox/Toggle, Textarea) into `src/shared/ui/` if genuinely needed, then remove `src/design-system/ui/` duplicates.
4. Keep this registry in sync with every component add/remove/retire.

## 9. Licensing & dependencies

- No vendor UI library (no shadcn/ui, Radix, etc. installed). Original Udbhav components only.
- Icons: `lucide-react` (MIT).
- Fonts: Inter + system UI + Noto Sans Devanagari/Bengali/Oriya (`@fontsource-variable/bodoni-moda` for display; `src/design-system/tokens.css` references Plus Jakarta Sans / IBM Plex Mono which are NOT in package.json — font mismatch to resolve during consolidation).
- Tests: vitest + jsdom + `@testing-library/react`.
