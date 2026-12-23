// Udbhav design tokens — ShopOS design system (P02 D01 design preparation).
//
// One shared design system for all dashboards, Super Admin and industry adapters.
// Tailwind-compatible: every token is expressed as a CSS custom property plus a
// plain JS export so components can read values in JS (e.g. canvas, charts) and
// Tailwind can consume them via arbitrary values or a theme plugin later.
//
// Visual direction (docs/design.md): calm, high-contrast retail interface with a
// restrained green/neutral base, legible typography, clear numeric hierarchy,
// compact tables/cards. Status is never communicated by color alone. Light and
// dark themes supported. India-first (en/hi/mr), INR amounts.
//
// No vendor UI library. Original Udbhav tokens only.

// ┌─────────────────────────────────────────────────────────────────────────┐
// │ Breakpoints                                                             │
// │ Mobile-first. Names map to Tailwind screen prefixes (sm/md/lg/xl/2xl).  │
// └─────────────────────────────────────────────────────────────────────────┘

export const breakpoints = {
  // Extra small phones / narrow counter devices
  xs: '480px',
  // Small phones and phablets
  sm: '640px',
  // Large phones, small tablets in portrait
  md: '768px',
  // Tablets in portrait / small laptops
  lg: '1024px',
  // Desktops
  xl: '1280px',
  // Wide desktops / POS workstations
  '2xl': '1536px',
} as const

export type Breakpoint = keyof typeof breakpoints

// Media query helpers (mobile-first min-width). Consumed by components.
// eslint-disable-next-line no-unused-vars -- re-exported for consumers
export const media = {
  xs: `(min-width: ${breakpoints.xs})`,
  sm: `(min-width: ${breakpoints.sm})`,
  md: `(min-width: ${breakpoints.md})`,
  lg: `(min-width: ${breakpoints.lg})`,
  xl: `(min-width: ${breakpoints.xl})`,
  '2xl': `(min-width: ${breakpoints['2xl']})`,
} as const

// ┌─────────────────────────────────────────────────────────────────────────┐
// │ Spacing                                                                 │
// │ 4px base grid. Tailwind-compatible spacing scale.                       │
// └─────────────────────────────────────────────────────────────────────────┘

export const spacing = {
  0: '0',
  1: '4px',
  2: '8px',
  3: '12px',
  4: '16px',
  5: '20px',
  6: '24px',
  8: '32px',
  10: '40px',
  12: '48px',
  16: '64px',
  20: '80px',
  24: '96px',
} as const

export type SpacingScale = keyof typeof spacing

// ┌─────────────────────────────────────────────────────────────────────────┐
// │ Typography                                                              │
// │ Font sizes, line heights, font weights and letter tracking.             │
// └─────────────────────────────────────────────────────────────────────────┘

export const fontSize = {
  xs: '0.75rem',     // 12px — captions, helper text
  sm: '0.875rem',    // 14px — small body, table cells
  base: '1rem',      // 16px — body
  lg: '1.125rem',    // 18px — small headings
  xl: '1.25rem',     // 20px — section headings
  '2xl': '1.5rem',   // 24px — page headings
  '3xl': '1.875rem', // 30px — feature headings
  '4xl': '2.25rem',  // 36px — marketing/hero
} as const

export const lineHeight = {
  tight: '1.25',
  snug: '1.375',
  normal: '1.5',
  relaxed: '1.625',
} as const

export const fontWeight = {
  normal: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const

export const letterTracking = {
  tighter: '-0.025em',
  tight: '-0.01em',
  normal: '0',
  wide: '0.025em',
} as const

// Font families. Tailwind `font-sans` / `font-mono` / `font-display` map here.
export const fontFamily = {
  sans: [
    '"Inter"',
    'ui-sans-serif',
    'system-ui',
    '-apple-system',
    'BlinkMacSystemFont',
    '"Segoe UI"',
    '"Roboto"',
    '"Helvetica Neue"',
    'sans-serif',
    '"Noto Sans Devanagari"',
    '"Noto Sans Bengali"',
    '"Noto Sans Oriya"',
  ],
  mono: [
    'ui-monospace',
    'SFMono-Regular',
    'Menlo',
    'Monaco',
    'Consolas',
    '"Liberation Mono"',
    '"Courier New"',
    'monospace',
  ],
  // Display for prominent headings/numeric hierarchy; legible at small sizes too.
  display: [
    '"Inter"',
    'ui-sans-serif',
    'system-ui',
    '-apple-system',
    'BlinkMacSystemFont',
    '"Segoe UI"',
    '"Roboto"',
    '"Helvetica Neue"',
    'sans-serif',
    '"Noto Sans Devanagari"',
    '"Noto Sans Bengali"',
    '"Noto Sans Oriya"',
  ],
} as const

// ┌─────────────────────────────────────────────────────────────────────────┐
// │ Colors                                                                  │
// │ Semantic color tokens with light and dark themes. Restrained green/     │
// │ neutral base. Status colors are supplemented by icons/labels so status is │
// │ never communicated by color alone.                                      │
// └─────────────────────────────────────────────────────────────────────────┘

export type ColorTheme = 'light' | 'dark'

// Base neutral palette (shared across themes)
export const neutral = {
  50: '#fafafa',
  100: '#f5f5f4',
  200: '#e7e5e4',
  300: '#d6d3d1',
  400: '#a8a29e',
  500: '#78716c',
  600: '#57534e',
  700: '#44403c',
  800: '#292524',
  900: '#1c1917',
  950: '#0a0908',
} as const

// Green base (restrained, retail-appropriate)
export const green = {
  50: '#f0fdf4',
  100: '#dcfce7',
  300: '#86efac',
  500: '#22c55e',
  600: '#16a34a',
  700: '#15803d',
  900: '#14532d',
} as const

// Status colors — always paired with non-color cues (icon + label)
export const status = {
  success: { light: '#15803d', dark: '#4ade80' },
  warning: { light: '#854d0e', dark: '#fcd34d' },
  error: { light: '#dc2626', dark: '#f87171' },
  info: { light: '#2563eb', dark: '#60a5fa' },
} as const

// Light theme (default)
export const light = {
  // Backgrounds
  background: '#ffffff',
  backgroundSecondary: '#fafafa',
  backgroundTertiary: '#f5f5f4',

  // Foreground / text
  foreground: '#1c1917',
  foregroundSecondary: '#57534e',
  foregroundTertiary: '#68615c',

  // Borders
  border: '#e7e5e4',
  controlBorder: '#78716c',
  borderFocus: '#15803d',

  // Interactive
  primary: '#15803d',
  primaryHover: '#14532d',
  primaryActive: '#14532d',
  primaryDisabled: '#a8a29e',

  surface: '#ffffff',
  surfaceHover: '#f5f5f4',
  surfaceActive: '#e7e5e4',

  inverse: '#ffffff',
  inverseBackground: '#1c1917',

  // Status (light theme uses darker accessible variants)
  success: '#15803d',
  warning: '#854d0e',
  error: '#dc2626',
  errorText: '#b91c1c',
  info: '#2563eb',

  // Subtle status backgrounds
  successBackground: '#f0fdf4',
  warningBackground: '#fbfbdc',
  errorBackground: '#fffafa',
  infoBackground: '#eff6ff',

  // Green accent base
  green: '#15803d',
  greenLight: '#dcfce7',

  // Numeric / financial emphasis
  numeric: '#1c1917',
  numericMuted: '#57534e',

  // Shadows (tokens as CSS variables)
  shadowSm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  shadow: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
  shadowMd: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  shadowLg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
} as const

// Dark theme
export const dark = {
  // Backgrounds
  background: '#0a0908',
  backgroundSecondary: '#1c1917',
  backgroundTertiary: '#292524',

  // Foreground / text
  foreground: '#fafafa',
  foregroundSecondary: '#a8a29e',
  foregroundTertiary: '#a8a29e',

  // Borders
  border: '#44403c',
  controlBorder: '#a8a29e',
  borderFocus: '#4ade80',

  // Interactive
  primary: '#4ade80',
  primaryHover: '#22c55e',
  primaryActive: '#22c55e',
  primaryDisabled: '#78716c',

  surface: '#1c1917',
  surfaceHover: '#292524',
  surfaceActive: '#44403c',

  inverse: '#0a0908',
  inverseBackground: '#fafafa',

  // Status (dark theme uses lighter accessible variants)
  success: '#4ade80',
  warning: '#fcd34d',
  error: '#f87171',
  errorText: '#f87171',
  info: '#60a5fa',

  // Subtle status backgrounds
  successBackground: '#052e16',
  warningBackground: '#332800',
  errorBackground: '#450a0a',
  infoBackground: '#172554',

  // Green accent base
  green: '#4ade80',
  greenLight: '#14532d',

  // Numeric / financial emphasis
  numeric: '#fafafa',
  numericMuted: '#a8a29e',

  // Shadows (tokens as CSS variables)
  shadowSm: '0 1px 2px 0 rgb(0 0 0 / 0.2)',
  shadow: '0 1px 3px 0 rgb(0 0 0 / 0.4), 0 1px 2px -1px rgb(0 0 0 / 0.4)',
  shadowMd: '0 4px 6px -1px rgb(0 0 0 / 0.4), 0 2px 4px -2px rgb(0 0 0 / 0.4)',
  shadowLg: '0 10px 15px -3px rgb(0 0 0 / 0.4), 0 4px 6px -4px rgb(0 0 0 / 0.4)',
} as const

// Resolve a token map for a theme.
export function resolveTheme(theme: ColorTheme) {
  return theme === 'dark' ? dark : light
}

export type ThemeTokens = ReturnType<typeof resolveTheme>

// Layout/shell tokens (responsive layout contracts)
export const layout = {
  // Sidebar widths
  sidebarClosed: '64px',
  sidebarOpen: '256px',
  sidebarMobile: '100%',

  // Header height
  headerHeight: '56px',

  // Content max widths
  maxWidthSm: '640px',
  maxWidthMd: '768px',
  maxWidthLg: '1024px',
  maxWidthXl: '1280px',

  // Grid gutters
  gutter: '16px',
  gutterXs: '12px',

  // Border radius
  radiusSm: '4px',
  radius: '6px',
  radiusMd: '8px',
  radiusLg: '12px',
  radiusFull: '9999px',

  // Touch target minimum (accessibility)
  touchTarget: '44px',

  // Focus ring
  focusRing: '2px solid #15803d',
  focusRingDark: '2px solid #4ade80',
} as const

// Localization / India-first considerations
export const locale = {
  // Supported UI locales (en/hi/mr per design.md / PRD)
  supported: ['en', 'hi', 'mr'] as const,
  default: 'en' as const,
  // Currency
  currency: 'INR',
  currencySymbol: '₹',
  // Number grouping: Indian numbering system (lakhs/crores) for display
  // is handled by formatters; this records the intent.
  numberingSystem: 'indian',
} as const

export type Locale = (typeof locale.supported)[number]

// Z-index scale for shell layering (mobile nav, modals, toasts, etc.)
export const zIndex = {
  hide: -1,
  base: 0,
  docked: 10,
  dropdown: 100,
  sticky: 200,
  modal: 300,
  popover: 400,
  toast: 500,
  tooltip: 600,
} as const

export type ZIndex = keyof typeof zIndex

// Default theme
export const defaultTheme: ColorTheme = 'light'

// CSS custom property names emitted by the theme initializer (see src/shared/theme.ts)
export const cssVariable = {
  // prefix for all Udbhav design tokens
  prefix: '--udbhav',
} as const

// Runtime typeguard helpers
export function isBreakpoint(value: string): value is Breakpoint {
  return value in breakpoints
}

export function isLocale(value: string): value is Locale {
  return locale.supported.includes(value as Locale)
}
