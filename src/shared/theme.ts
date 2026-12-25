// Theme engine for Udbhav design tokens.
//
// Applies light/dark design tokens as CSS custom properties on the document
// root so Tailwind (via arbitrary values or a theme plugin) and components can
// consume them without a vendor UI library. One shared theme system — no
// per-industry themes.
//
// Usage:
//   import { applyTheme, type ColorTheme } from './theme'
//   applyTheme('dark')   // or 'light'

import { cssVariable, resolveTheme, type ColorTheme, type ThemeTokens } from './tokens'

const root = typeof document !== 'undefined' ? document.documentElement : null

// Convert a nested token object into flat CSS custom properties.
function flattenTokens(
  tokens: Record<string, unknown>,
  prefix: string,
  out: Record<string, string> = {},
): Record<string, string> {
  for (const [key, value] of Object.entries(tokens)) {
    const prop = `${prefix}-${key}`
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      flattenTokens(value as Record<string, unknown>, prop, out)
    } else {
      out[prop] = String(value)
    }
  }
  return out
}

export function applyTheme(theme: 'light' | 'dark'): ThemeTokens {
  const tokens = resolveTheme(theme)
  const flat = flattenTokens(tokens, cssVariable.prefix)

  if (root) {
    // Clear previously applied Udbhav variables to avoid stale dark/light mix.
    const existing = root.style
    for (const prop of Object.keys(existing)) {
      if (prop.startsWith(cssVariable.prefix)) {
        existing.removeProperty(prop)
      }
    }
    for (const [prop, value] of Object.entries(flat)) {
      existing.setProperty(prop, value)
    }
    root.setAttribute('data-theme', theme)
    // The design-system token stylesheet scopes dark values under .dark.
    root.classList.toggle('dark', theme === 'dark')
  }

  return tokens
}

export type { ColorTheme, ThemeTokens }
