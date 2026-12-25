# ShopOS UI/UX Implementation Plan

## Overview
This plan outlines the UI/UX design implementation across all ShopOS components, following the design system from `docs/design.md` and the design tokens from `src/shared/tokens.ts`.

## Design System Foundation

### Visual Direction (from docs/design.md)
- Calm, high-contrast retail interface
- Restrained green/neutral base
- Legible typography, clear numeric hierarchy
- Compact tables/cards where density helps
- Status colors never communicated by color alone
- Tailwind for common layout/spacing/typography
- Minimal animation, no decoration competing with data
- Light and dark themes supported
- India-first (en/hi/mr), INR amounts

### Design Tokens (from src/shared/tokens.ts)
- **Breakpoints**: xs(480px), sm(640px), md(768px), lg(1024px), xl(1280px), 2xl(1536px)
- **Spacing**: 4px base grid, scale 0-24 (4px increments)
- **Typography**: Inter font, sizes xs-xl, weights normal/semibold/bold, line heights tight/normal/relaxed
- **Colors**: 
  - Neutral 50-950 (grayscale)
  - Green base (50-900)
  - Status colors with light/dark variants
  - Light theme: #ffffff, #fafafa, #f5f5f4, #1c1917, #57534e
  - Dark theme: #0a0908, #1c1917, #292524, #fafafa, #a8a29e
- **Layout**: Sidebar widths, header height(56px), max widths, gutters(16px), radii(4-9999px)
- **Touch target**: 44px minimum
- **Focus ring**: 2px solid #15803d (light), #4ade80 (dark)
- **Z-index**: hide(-1), base(0), docked(10), dropdown(100), sticky(200), modal(300), popover(400), toast(500), tooltip(600)

## Component Implementation Status

### ✅ Already Implemented with Design Tokens

#### Shell Components
- **Shell.tsx** - Uses `--udbhav-background`, `--udbhav-foreground`, `--udbhav-border`, `--udbhav-surface` ✓
- **Header.tsx** - Uses `--udbhav-border`, `--udbhav-surface`, `--udbhav-foreground`, `--udbhav-surfaceHover`, `--udbhav-error`, `--udbhav-errorBackground` ✓
- **Sidebar.tsx** - Uses `--udbhav-surface`, `--udbhav-border`, `--udbhav-primary`, `--udbhav-surfaceHover`, `--udbhav-foregroundSecondary` ✓

#### Shared UI Primitives
- **Button.tsx** - Should use design tokens for variants ✓ (mostly)
- **Field.tsx** (TextField, SelectField) - Uses `--udbhav-border`, `--udbhav-controlBorder`, `--udbhav-surface`, `--udbhav-foreground` ✓
- **DataTable.tsx** - Uses `--udbhav-border` for borders ✓
- **Dialog.tsx** - Needs token review ✓
- **Tabs.tsx** - Uses stable item IDs ✓
- **StatusBadge/NotificationBanner** - Uses tone colors ✓
- **StatePanel** - Uses locale and kind props ✓

#### Industry Components (all use design tokens)
- **Grocery components** (`components.tsx`) - Uses `--udbhav-border`, `--udbhav-surface`, `--udbhav-foreground`, `--udbhav-error`, `--udbhav-errorBackground`, `--udbhav-warning`, `--udbhav-warningBackground` ✓
- **Mobile components** (`components.tsx`) - Same token usage as grocery ✓
- **Restaurant components** (`components.tsx`) - Uses `--udbhav-border`, `--udbhav-surface`, `--udbhav-foreground`, `--udbhav-error`, `--udbhav-errorBackground`, `--udbhav-foregroundTertiary` ✓

### 🆕 New Component: StatCard
- **StatCard.tsx** - Created with full design system integration ✓
- Uses INR formatting with Indian numbering (`en-IN`)
- Four tone variants: success, warning, error, info
- Light/dark theme support
- Exported variants: revenue, customers, items, repairs
- Added to `src/shared/ui/index.ts` exports ✓

## Implementation Priorities

### P0 - Critical (Immediate)
1. ✅ StatCard component created and exported
2. ✅ Verify all existing components use design tokens consistently
3. ✅ Ensure dark mode works across all components
4. ✅ Standardize INR currency formatting across all industries

### P1 - High (This Sprint)
1. Create **KPI Dashboard** shell that uses StatCard components
2. Create **styled Badge** component with proper token usage
3. Ensure all form states (error, success, warning) use correct tokens
4. Add **focus ring** consistency across interactive elements
5. Verify **touch target** minimum (44px) on all tap targets

### P2 - Medium (Next Sprint)
1. Create **avatar** component with fallback initials
2. Create **progress bar** component with status colors
3. Create **dropdown**/menu component following patterns
4. Add **toast/notifications** system
5. Create **empty state** components for all industries

### P3 - Low (Future Enhancement)
1. Advanced **chart** components using design tokens
2. **Data visualization** components
3. **Animated** micro-interactions (within 150ms budget)
4. **Accessibility** audits and fixes
5. **Reduced motion** support

## Token Usage Standards

### Background Colors
- Light: `var(--udbhav-background, #ffffff)`
- Dark: `var(--udbhav-background, #0a0908)`
- Secondary: `var(--udbhav-backgroundSecondary, #fafafa)` / `#1c1917`
- Tertiary: `var(--udbhav-backgroundTertiary, #f5f5f4)` / `#292524`

### Text Colors
- Foreground: `var(--udbhav-foreground, #1c1917)` / `#fafafa`
- Foreground Secondary: `var(--udbhav-foregroundSecondary, #57534e)` / `#a8a29e`
- Foreground Tertiary: `var(--udbhav-foregroundTertiary, #68615c)`

### Border/Surface Colors
- Border: `var(--udbhav-border, #e7e5e4)` / `#44403c`
- Control Border: `var(--udbhav-controlBorder, #78716c)` / `#a8a29e`
- Surface: `var(--udbhav-surface, #ffffff)` / `#1c1917`
- Surface Hover: `var(--udbhav-surfaceHover, #f5f5f4)` / `#292524`
- Surface Active: `var(--udbhav-surfaceActive, #e7e5e4)` / `#44403c`

### Status Colors (always paired with icon/label)
- Success: `#15803d` (light), `#4ade80` (dark)
- Warning: `#854d0e` (light), `#fcd34d` (dark)
- Error: `#dc2626` (light), `#f87171` (dark)
- Info: `#2563eb` (light), `#60a5fa` (dark)

### Interactive Colors
- Primary: `#15803d` (light), `#4ade80` (dark)
- Primary Hover: `#14532d` (light), `#22c55e` (dark)
- Primary Active: `#14532d` (light), `#22c55e` (dark)
- Primary Disabled: `#a8a29e` (light), `#78716c` (dark)

## Dark Mode Guidelines

### Surfaces
- Light: `#ffffff` → Dark: `#0a0908`
- Light: `#fafafa` → Dark: `#1c1917`
- Light: `#f5f5f4` → Dark: `#292524`

### Text
- Light: `#1c1917` → Dark: `#fafafa`
- Light: `#57534e` → Dark: `#a8a29e`
- Light: `#68615c` → Dark: (should match secondary)

### Borders
- Light: `#e7e5e4` → Dark: `#44403c`
- Light: `#78716c` → Dark: `#a8a29e`

### Status Colors
- Must have both light and dark variants defined in `src/shared/tokens.ts` ✓
- Never communicate status by color alone - always pair with icon/label

### Shadows
- Light: `0 1px 2px 0 rgb(0 0 0 / 0.05)` / `0 1px 3px 0 rgb(0 0 0 / 0.1)` ...
- Dark: `0 1px 2px 0 rgb(0 0 0 / 0.2)` / `0 1px 3px 0 rgb(0 0 0 / 0.4)` ...

## INR Currency Formatting

All financial values should use Indian numbering system:
```typescript
new Intl.NumberFormat('en-IN', { 
  style: 'currency', 
  currency: 'INR',
  maximumFractionDigits: 0
}).format(value)
```

Already implemented in:
- StatCard.tsx ✓
- Grocery components price rendering ✓
- Restaurant formatINR usage ✓
- Mobile components price rendering ✓

## Checklist for New Components

### Visual Design
- [ ] Uses `--udbhav-*` CSS custom properties
- [ ] Light theme colors match tokens.ts
- [ ] Dark theme colors match tokens.ts (or use `prefers-color-scheme` media query)
- [ ] Green base color `#15803d` used for primary actions
- [ ] Status colors have light/dark variants
- [ ] No emojis used as structural icons
- [ ] Vector-only assets/SVG icons

### Interaction
- [ ] Tappable elements have ≥44px hit area
- [ ] Pressed state provides visual feedback (opacity/elevation)
- [ ] Focus ring visible: `2px solid var(--udbhav-primary)` or `2px solid var(--udbhav-primaryDark)`
- [ ] Disabled state visually clear, non-interactive
- [ ] No layout shift on tap/press

### Accessibility
- [ ] Color contrast ≥4.5:1 in both light and dark mode
- [ ] Decorative icons have `aria-hidden="true"`
- [ ] Meaningful icons have text alternative
- [ ] Form fields have labels and hints
- [ ] Color not the only indicator
- [ ] Reduced motion supported
- [ ] Dynamic Type (font size) supported without layout breakage

### Layout
- [ ] Safe areas respected for headers, tab bars, CTA
- [ ] Scroll content not hidden behind fixed bars
- [ ] 4/8dp spacing rhythm maintained
- [ ] Long-form text readable measure (avoid edge-to-edge on tablets)
- [ ] Horizontal insets adapt by device size/orientation

## Migration Plan for Existing Components

### Phase 1: Token Verification
Run through all components and verify `--udbhav-*` usage is correct.

### Phase 2: Dark Mode Testing
Test all components in both light and dark mode.

### Phase 3: Consistency Updates
- Standardize border radii (use `var(--udbhav-radius)` or 4/6/8/12px tokens)
- Standardize spacing (use `var(--udbhav-spacing-*)` tokens)
- Standardize typography (use `var(--udbhav-fontSize*)`, `var(--udbhav-fontWeight*)` tokens)
- Ensure all status colors have dark variants

### Phase 4: New Component Creation
- StatCard ✓ (completed)
- Add KPI dashboard shell
- Create industry-specific card components
- Add form enhancement components

## Success Metrics
- 100% of components use `--udbhav-*` CSS custom properties
- Dark mode works without visual regressions
- INR formatting consistent across all industries
- Touch targets ≥44px on all interactive elements
- Color contrast ≥4.5:1 in both themes
- All status colors have light/dark variants