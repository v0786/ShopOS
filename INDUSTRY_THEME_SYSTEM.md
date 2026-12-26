# INDUSTRY_THEME_SYSTEM.md

## Status
- DONE: Adaptive theme architecture reference inspected from archive v3 (`shopos-by-udbhav (3).zip`, extracted read-only to `/data/user/0/ai.antigem/files/usr/tmp/opencode/shopos-design-v3`).
- DONE: `HEALTHCARE_FRONTEND_PLAN.md`, `HEALTHCARE_BACKEND_GAPS.md`, `DIAGNOSTIC_TEST_CATALOGUE.json` (167 tests), clinic Diagnostics tab implemented & pushed.
- IN_PROGRESS: Migrate adaptive theme tokens (`tokens.css` + `themes.css` patterns) into `src/design-system/` without breaking existing `--udbhav-*` consumers.
- TODO: App shell migration, shared UI primitives (Dialog/Drawer a11y done), industry themes, motion primitives.

## Architecture reconciliation
- Production uses Vite (NOT Next.js) — archive routes are React/Vite references, not server components. Route adaptation: production uses pathname-based router (`src/app/App.tsx`, `src/app/routes/*`) with `useWorkspace()` / `useNavigate()`.
- Theme tokens: production already uses namespaced `--udbhav-*` + `--udbhav-ds-*` (Phase 1). Archive v3 adds `--udbhav-canvas/surface/...` Layer B foundation + 8 gradient tokens + independent semantic tokens. Merge additive, no overwrite of existing token consumers.
- Theme persistence: `localStorage` keys `shopos_appearance_v2`, `shopos_industry_appearance_v2`, `shopos_gradient_intensity_v2`, `shopos_theme_v1`.
- Theme never mutates permissions/entitlements/pharmacy lock/fixtures.
- Motion modes: `minimal`/`balanced`/`expressive`; reduced-motion respected via `prefers-reduced-motion` and `data-motion-mode`.

## Industry theme mapping (Layer C, resolved per ScreenId via resolveAdaptiveTheme)
- public: Sky/Lilac/Electric Blue/Midnight Navy — landing/auth/legal (futuristic).
- premium: Oatmeal/Ivory/Taupe/Charcoal/Champagne — default multi-industry workspace (restrained enterprise).
- grocery: Lime/Emerald/Forest green.
- restaurant: Turquoise/Teal/Navy.
- clinic: Peach/Coral/Rust.
- pharmacy: Mint/Cyan/Medical blue.
- salon: Champagne/Dusty rose/Plum.
- electronics: Indigo/Electric blue/Violet.
- finance: Slate/Executive navy/Muted gold.
- inventory: Amber/Graphite.
- admin: Taupe/Charcoal.
- platform: Obsidian/Violet.
- Independent semantic tokens (success/warning/error/info/offline/locked) never overridden.

## Integration rule
- Gradients/motion selective: expressive on public pages, restrained in dashboards, minimal in billing/POS/KDS/clinical/financial confirmation.
- Optimization: budget Android devices — avoid expensive visual effects in operational workflows; route-level code splitting + lazy loading preserved.
- Never expose unauthorized modules; tenant/branch isolation preserved.
