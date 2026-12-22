# Udbhav design tokens and responsive layout contracts (D01)

**Status:** DONE — design preparation only (Phase 0, pre-Z00). No component implementation.
**Owner:** Frontend (D01). QA reviews before closure.
**Scope:** Approved visual direction mapped to colors, typography, spacing, breakpoints, light/dark; no vendor UI. One Udbhav design system (not per-industry).

## Source of truth

- Token definitions: `src/shared/tokens.ts`
- Theme application (CSS custom properties): `src/shared/theme.ts`
- Token unit tests: `src/shared/tokens.test.ts`
- Visual direction: `docs/design.md`
- UI/accessibility requirements: `docs/PRD.md` §14

## Design direction (from docs/design.md)

- Calm, high-contrast retail interface.
- Restrained green/neutral base.
- Legible typography, clear numeric hierarchy.
- Compact tables/cards where density helps.
- Status colors consistent; **never** communicate status by color alone (always pair with icon + label).
- Tailwind for common layout/spacing/typography; feature CSS only where it adds reusable meaning.
- Minimal animation; no decoration competing with pricing, customer details, or device identity.
- Light and dark themes (PRD §14).
- India-first: en/hi/mr locales, INR amounts (₹), Indian numbering for display.

## Token categories

### Breakpoints (mobile-first min-width)

| Name | Value | Tailwind screen | Intended use |
|------|-------|-----------------|--------------|
| xs | 480px | — | Extra small phones / narrow counter devices |
| sm | 640px | sm | Small phones and phablets |
| md | 768px | md | Large phones, small tablets portrait |
| lg | 1024px | lg | Tablets portrait / small laptops |
| xl | 1280px | xl | Desktops |
| 2xl | 1536px | 2xl | Wide desktops / POS workstations |

Media helpers `media.xs` … `media['2xl']` emit `(min-width: ...)`. Mobile-first: styles apply at and above the breakpoint.

### Spacing (4px base grid)

| Token | Value |
|-------|-------|
| 0 | 0 |
| 1 | 4px |
| 2 | 8px |
| 3 | 12px |
| 4 | 16px |
| 5 | 20px |
| 6 | 24px |
| 8 | 32px |
| 10 | 40px |
| 12 | 48px |
| 16 | 64px |
| 20 | 80px |
| 24 | 96px |

### Typography

**Font sizes:** xs 0.75rem, sm 0.875rem, base 1rem, lg 1.125rem, xl 1.25rem, 2xl 1.5rem, 3xl 1.875rem, 4xl 2.25rem.

**Line heights:** tight 1.25, snug 1.375, normal 1.5, relaxed 1.625.

**Font weights:** normal 400, medium 500, semibold 600, bold 700.

**Font families:** sans (Inter + system UI + Noto Sans Devanagari/Bengali/Oriya fallback for en/hi/mr), mono, display.

### Colors

Semantic tokens with light and dark themes. Base: neutral + restrained green. Status colors (success/warning/error/info) always paired with non-color cues.

Light theme defaults:
- background `#ffffff`, foreground `#1c1917`, primary green `#15803d`
Dark theme:
- background `#0a0908`, foreground `#fafafa`, primary green `#4ade80`

### Layout / shell contracts

| Token | Value | Use |
|-------|-------|-----|
| sidebarClosed | 64px | Collapsed sidebar |
| sidebarOpen | 256px | Expanded sidebar |
| sidebarMobile | 100% | Mobile drawer full width |
| headerHeight | 56px | Top header |
| maxWidthSm/Md/Lg/Xl | 640/768/1024/1280px | Content containers |
| gutter | 16px (xs 12px) | Grid gutters |
| radiusSm | 4px | Small radius |
| radius | 6px | Default |
| radiusMd | 8px | Cards |
| radiusLg | 12px | Panels |
| radiusFull | 9999px | Pills/badges |
| touchTarget | 44px | Minimum accessible touch target |
| focusRing | 2px solid #22c55e (light) / #4ade80 (dark) | Visible focus |

### Z-index scale

hide −1, base 0, docked 10, dropdown 100, sticky 200, modal 300, popover 400, toast 500, tooltip 600.

## Responsive layout contracts

| Breakpoint | Device class | Shell behavior |
|------------|--------------|----------------|
| < 640px (xs–sm) | Phone / narrow counter | Mobile drawer navigation (sidebarMobile), single-column stacked layout, compact header, touch targets ≥ 44px |
| 640–1023px (sm–lg) | Tablet / small laptop | Sidebar may be collapsed or narrow; two-column where density helps; tables scroll horizontally |
| ≥ 1024px (lg+) | Desktop / POS workstation | Full sidebar (sidebarOpen 256px), header + sidebar + content, multi-column KPI cards and tables |

Navigation: desktop sidebar navigation and compact mobile navigation (docs/design.md § "Information structure"). Routes introduced alongside functional workflows only.

## Light / dark theme support

- Tokens resolved via `resolveTheme('light' \| 'dark')` in `src/shared/tokens.ts`.
- Applied as CSS custom properties under `--udbhav-*` on `:root` by `src/shared/theme.ts` `applyTheme()`.
- `data-theme` attribute set on `document.documentElement` for styling hooks.
- Default theme: light.
- Tailwind consumes `--udbhav-*` via arbitrary values (`var(--udbhav-background)`) or a future Tailwind theme plugin; no vendor UI library.

## Localization (India-first)

- Supported locales: `en`, `hi`, `mr` (default `en`).
- Currency: `INR`, symbol `₹`.
- Numbering intent: Indian system (lakhs/crores) handled by formatters (D03).
- Font fallbacks include Noto Sans Devanagari/Bengali/Oriya for Indic scripts.

## Acceptance evidence

- `src/shared/tokens.test.ts` passes: theme maps, breakpoints, spacing grid, typography, layout, locale, z-index, typeguards.
- `npm run typecheck`, `npm run lint`, `npm test` clean for new files.
- No vendor UI library introduced; no per-industry theme systems.

## Next (after Z00)

D02 shared UI primitives consume these tokens; D03 adds en/hi/mr translations and POS states; D04 accessibility review validates contrast/focus/responsiveness on phone/tablet/desktop.
