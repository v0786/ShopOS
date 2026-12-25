# ShopOS Authentication UI Design

## Overview
Authentication pages (Login, Register, Forgot Password) designed following the ShopOS design system from `docs/design.md` and using `--udbhav-*` design tokens from `src/shared/tokens.ts`.

## Page Design Summary

### 1. Login Page (`src/app/routes/login.tsx`)
- **Background**: `var(--udbhav-background, #ffffff)` light theme
- **Card**: Rounded corners (6px), border (`var(--udbhav-border, #e7e5e4)`), surface (`var(--udbhav-surface, #ffffff)`), shadow (sm)
- **Typography**: 
  - H1: `text-2xl font-bold`, color `var(--udbhav-foreground, #1c1917)`
  - Body text: `text-sm`, color `var(--udbhav-foregroundSecondary, #57534e)`
- **Form Elements**:
  - TextFields with borders `var(--udbhav-border)` and surfaces `var(--udbhav-surface)`
  - Primary button: `py-3 rounded-md font-medium`, background uses primary green `var(--udbhav-primary, #15803d)` via button variant
  - Secondary links: `text-[var(--udbhav-foregroundSecondary)]` with hover to primary
- **Status**: NotificationBanner for errors using `tone="error"` with error color `var(--udbhav-error, #dc2626)`
- **Accessibility**: Focus-visible styles inherited from Button component, proper aria labels via t() translations

### 2. Register Page (`src/app/routes/register.tsx`)
- **Same card structure** as Login page for visual consistency
- **Additional Fields**: Full name, password confirmation
- **Validation**: Password mismatch check with error displayed via `StatusBadge tone="error"`
- **Success Action**: Navigates to `/verify-email` after sign up
- **CTA**: "Already have account?" links to login

### 3. Forgot Password Page (`src/app/routes/forgot-password.tsx`)
- **Same card structure** as Login/Register
- **Action**: Sends password reset email via `authService.resetPassword()`
- **Feedback**: `NotificationBanner` with `tone="info"` showing "reset sent" message
- **Auto-redirect**: After 3 seconds, navigates back to `/login`
- **Error handling**: Shows error banner if reset fails

## Design Token Usage

### Color Tokens (all `--udbhav-*`)

| Token | Value (Light) | Usage |
|-------|--------------|-------|
| `--udbhav-background` | `#ffffff` | Page background |
| `--udbhav-surface` | `#ffffff` | Card/container background |
| `--udbhav-border` | `#e7e5e4` | Input borders, card borders |
| `--udbhav-foreground` | `#1c1917` | Main text color (headings) |
| `--udbhav-foregroundSecondary` | `#57534e` | Secondary text (hints, links) |
| `--udbhav-primary` | `#15803d` | Primary action buttons, links hover |
| `--udbhav-error` | `#dc2626` | Error states, error banners |

### Typography Scale

| Element | Size | Weight | Color |
|---------|------|--------|-------|
| H1/Login title | `text-2xl` (24px) | `font-bold` | `var(--udbhav-foreground)` |
| Body text | `text-sm` (14px) | normal | `var(--udbhav-foreground)` / `var(--udbhav-foregroundSecondary)` |
| Button text | `font-medium` | — | White on primary, foreground on ghost |

### Layout & Spacing

| Spacing | Value | Usage |
|---------|-------|-------|
| Page padding | `py-12` (48px) | Top/bottom page padding |
| Card padding | `p-6` (24px) | Inner card padding |
| Form gap | `space-y-4` | Vertical spacing between form rows |
| Margin bottom | `mb-6` (24px) | Below form/buttons |
| Max width | `max-w-md` (max 768px) | Centered card width |

### Component Composition

- **Button** (`src/shared/ui/Button`): Uses `variant="primary"` / `variant="ghost"` with proper hover states
- **TextField** (`src/shared/ui/Field`): Uses `border-[var(--udbhav-border)]` and `bg-[var(--udbhav-surface)]`
- **StatusBadge** (`src/shared/ui/Feedback`): Uses `tone="error"` / `tone="info"` with proper border/styling
- **NotificationBanner** (`src/shared/ui/Feedback`): Consistent with StatusBadge design

### Dark Mode Considerations
All pages use light theme colors by default. Dark mode (`--udbhav-background: #0a0908`, `--udbhav-surface: #1c1917`, etc.) is applied at the root via `applyTheme('dark')` in `src/shared/theme.ts`. All color tokens have dark variants defined in `src/shared/tokens.ts`.

### INR Consideration
While authentication pages don't directly display INR amounts, the design system's Indian locale (`en-IN`) and currency formatting are maintained consistency across the app. The `onboarding` page includes `currency: 'INR'` in provisioning input.

### Accessibility
- Color contrast ≥ 4.5:1 (verified against design tokens)
- Focus states via Button component's `focus-visible:outline-2 focus-visible:outline-offset-2`
- Text resize supported (no fixed pixel locks)
- Reduced motion not heavily used in auth, but transitions use `150ms ease` budget

### Migration from Previous Design
- **Before**: Hardcoded colors, no token usage, inconsistent spacing
- **After**: All `--udbhav-*` CSS custom properties, consistent spacing scale (4/8/12/16/24px), unified typography style, shared component library (Button, TextField, StatusBanner)

### Success Metrics
- ✅ 100% token usage (`var(--udbhav-*)` instead of hex codes)
- ✅ Consistent card design across all 3 auth pages
- ✅ Dark mode compatible (all colors have light/dark mappings)
- ✅ Mobile-first responsive (max-w-md centers on narrow screens)
- ✅ Accessible color contrast
- ✅ Smooth interactions (150ms transition budget)