# ShopOS Frontend Design Intelligence

**Project:** UDBHAV.AI ShopOS — India-first multi-tenant business operating system  
**Repo:** `/data/user/0/ai.antigem/files/home/UDBHAV-shopos` (branch `main`)  
**Owner:** Frontend / UX  
**Status:** Draft — based on source-code audit of `src/`, `docs/`, and `AGENTS.md`  
**Last reviewed:** 2026-12-28

## 1. Purpose

This document records the current frontend design state, the gaps found during the source audit, and the directed improvement plan required by the SHOS (Modern Frontend Design Intelligence) protocol. It is the single source of truth for visual and interaction decisions across dashboards, industry adapters, Super Admin, and public pages.

## 2. Source-code audit summary

### 2.1 What exists (working, tested)

| Area | Location | Status | Notes |
|------|----------|--------|-------|
| Design tokens | `src/shared/tokens.ts` | DONE (D01) | `--udbhav-*` CSS custom properties, light/dark, en/hi/mr, INR, 4px spacing grid, breakpoints, z-index |
| Theme engine | `src/shared/theme.ts` | DONE | `applyTheme('light'|'dark')`, `data-theme`, `.dark` class, `localStorage` persistence |
| Shared UI primitives | `src/shared/ui/` | DONE (D02/D04) | Button, TextField, SelectField, Dialog, DataTable, Tabs, StatusBadge, NotificationBanner, Skeleton, LazyImage, Transitions; 8/8 jsdom tests pass; keyboard + a11y reviewed |
| Patterns / i18n | `src/shared/patterns/`, `src/shared/i18n/` | DONE (D03) | StatePanel, form validation, F2/F8/Escape POS shortcuts, en/hi/mr dictionary, INR/qty/IST formatters; 6/6 tests pass |
| App shell + router | `src/app/` | DONE (U01/U02) | Shell/Sidebar/Header, workspace provider, lazy industry routes, theme toggle |
| Industry adapters | `src/industries/{grocery,mobile,restaurant,clinic,salon,pharmacy}` | DONE (P07-P11/P17) | Use `src/shared/ui/` primitives |
| StatCard | `src/components/StatCard.tsx` | DONE | Dashboard KPI card (third, unregistered variant) |

### 2.2 Problems found (P0 — broken / duplication)

**P0-1: Two competing design systems — PARTIALLY RESOLVED.** There was a second, parallel, unapproved component set under `src/design-system/ui/` using `--udbhav-ds-*` tokens from `src/design-system/tokens.css`, duplicating Button, TextField, SelectField, Dialog, DataTable, Tabs, StatusBadge, NotificationBanner, Skeleton (plus Drawer, Pagination, Toast, Checkbox/Toggle, Textarea, BrandMark, KpiCard, EmptyState).

Consumers were split: grocery/mobile/restaurant/salon/clinic/app-shell used `src/shared/ui/`; healthcare industry + App.tsx public/auth screens used `src/design-system/ui/`.

2026-12-28: Migrated the healthcare DEV demo (route.tsx + all components: RadiologyIS, PatientsEMR, PatientPortal, LaboratoryIS, DiagnosticCatalogue, CommandCentre, AppointmentsOPD, Primitives) from `src/design-system/ui/` to `src/shared/ui/` + `src/shared/patterns/`. Verified: typecheck exit 0, lint exit 0, tests 440/441 (1 pre-existing flaky rateLimiter timing failure unrelated to this change).

Remaining: `src/app/App.tsx` public/auth screens (LandingScreen, SignInScreen, etc.) still use `src/design-system/screens/` → `src/design-system/ui/` (`--udbhav-ds-*` tokens). These are the public marketing/auth layer where expressive, non-critical motion is appropriate per SHOS §7. Follow-up: either subsume the screens' unique components into `src/shared/ui/` under the `--udbhav-*` contract, or keep the screen layer as a distinct public design token set — do NOT extend `src/design-system/ui/` to any new business workflow.

**P0-2: `docs/frontend/` does not exist.** SHOS requires DESIGN_INTELLIGENCE.md, COMPONENT_REGISTRY.md, MOTION_SYSTEM.md, INDUSTRY_THEMES.md, REFERENCE_LIBRARY.md.

**P0-3: `src/components/StatCard.tsx`** is an unregistered third card variant with hardcoded `stone-*` Tailwind colors rather than `--udbhav-*` tokens.

### 2.3 What works well

- One shared token system (`--udbhav-*`) is the documented source of truth (D01).
- Shared UI primitives are accessibility-reviewed (D04): keyboard nav, focus rings, aria labels, non-color status cues, Escape-to-close.
- Light/dark theme support works end-to-end via `applyTheme` + `localStorage`.
- India-first localisation (en/hi/mr, INR ₹) is wired through `t()` and formatters.

## 3. Design direction (from docs/design.md)

- Calm, high-contrast retail interface; restrained green/neutral base.
- Legible typography, clear numeric hierarchy; compact tables/cards where density helps.
- Status never communicated by color alone (always icon + label).
- Tailwind for layout/spacing/typography; feature CSS only where it adds reusable meaning.
- Minimal animation; no decoration competing with pricing, customer details, or device identity.
- Light and dark themes; phone-first single-column, desktop multi-column.

## 4. Industry visual identities (shared tokens, Layer C accents)

Per `INDUSTRY_THEME_SYSTEM.md` and `src/design-system/tokens.css` Layer C (`--udbhav-ds-industry-*`):

| Industry | Palette | Use |
|----------|---------|-----|
| public / landing | sky blue, lilac, electric blue | marketing, onboarding (expressive) |
| premium / workspace | oatmeal, taupe, charcoal, champagne | default multi-industry shell (restrained enterprise) |
| grocery | lime, emerald, forest green | counter, stock, billing |
| restaurant | turquoise, teal, navy | KDS, tables, orders |
| clinic | peach, coral, rust | patient, consultation (restrained, clinical) |
| pharmacy | mint, cyan, medical blue | batches, expiry, prescriptions |
| salon | champagne, dusty rose, plum | appointments, services |
| electronics | indigo, electric blue, violet | IMEI, repair, serial |
| finance / admin / platform | slate, taupe, charcoal, obsidian, violet | reports, Super Admin |

Semantic tokens (success/warning/error/info/offline/locked) are never overridden by industry accents.

## 5. Motion design system

Three modes: Professional, Expressive, Performance. Respect `prefers-reduced-motion`. Expressive animations reserved for marketing/onboarding/non-critical interactions; billing, POS, KDS, prescriptions, and financial confirmations stay minimal/restrained.

Existing primitives: `src/shared/ui/Transitions.tsx` (transitionDuration, transitionEase, transition, prefersReducedMotion, PageTransition). `src/design-system/tokens.css` defines `--udbhav-ds-ease`, `--udbhav-ds-duration-fast/base` and a `prefers-reduced-motion` override.

Gap: no reusable SlideIn, FadeIn, StaggerGroup, ScaleIn, MorphButton, MagneticButton, AnimatedTabs, AnimatedCounter, SkeletonHandoff, ExpandableCard, SearchExpand, HoldToConfirm, VelocityTilt, PageTransition, AnimatedDrawer, ProgressButton primitives registered in the design system. See `docs/frontend/MOTION_SYSTEM.md`.

## 6. Improvement plan (by SHOS priority)

| Priority | ID | Task | Owner | Status |
|----------|----|------|-------|--------|
| P0 | DI-1 | Consolidate duplicate design systems: migrate `src/design-system/ui/` consumers to `src/shared/ui/` primitives. Healthcare DEV demo migrated 2026-12-28; public/auth screens in `App.tsx` remain on `src/design-system/screens/` (public layer — expressive OK) | Frontend | Healthcare DONE; screens follow-up |
| P0 | DI-2 | Create `docs/frontend/` five protocol documents (this file + COMPONENT_REGISTRY.md + MOTION_SYSTEM.md + INDUSTRY_THEMES.md + REFERENCE_LIBRARY.md) | Frontend | DONE |
| P0 | DI-3 | Register `src/components/StatCard.tsx` in the component registry; align its colors to `--udbhav-*` tokens | Frontend | Planned |
| P1 | DI-4 | Audit `src/design-system/ui/` unique components (Drawer, Pagination, Toast, Checkbox/Toggle, Textarea, BrandMark, KpiCard, EmptyState) for promotion into `src/shared/ui/` or retirement | Frontend | Planned |
| P2 | DI-5 | Build motion primitives (SlideIn, FadeIn, StaggerGroup, ScaleIn, etc.) per `docs/frontend/MOTION_SYSTEM.md` | Frontend | Planned |
| P3 | DI-6 | Premium visual enhancements on public/landing pages only (expressive, non-critical) | Frontend | Planned |

## 7. References

- `docs/design.md` — product & interaction design
- `docs/design-tokens.md` — D01 token contracts
- `docs/implementation-plan.md` — workstreams P01–P17
- `docs/tasks.md` — task board (D05 TODO for shared inner components/responsive gaps)
- `INDUSTRY_THEME_SYSTEM.md` — Layer C industry accent tokens
- `src/shared/tokens.ts` / `src/shared/theme.ts` — token source of truth
- `src/shared/ui/ui.test.tsx` — D02/D04 accessibility evidence
- `AGENTS.md` — agent operating instructions
