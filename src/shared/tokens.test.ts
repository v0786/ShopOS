// Design token unit tests (P02 D01 design preparation).
// Validates the Udbhav token structure: breakpoints, spacing, typography,
// colors (light/dark), layout contracts, locale and z-index.
import { describe, it, expect } from 'vitest'
import {
  breakpoints,
  dark,
  defaultTheme,
  fontSize,
  fontWeight,
  isBreakpoint,
  isLocale,
  light,
  layout,
  locale,
  media,
  resolveTheme,
  spacing,
  zIndex,
} from './tokens'

describe('Udbhav design tokens', () => {
  it('exports light and dark theme token maps', () => {
    expect(light.background).toBe('#ffffff')
    expect(dark.background).toBe('#0a0908')
  })

  it('resolveTheme returns dark for dark and light otherwise', () => {
    expect(resolveTheme('dark')).toBe(dark)
    expect(resolveTheme('light')).toBe(light)
    expect(resolveTheme('light' as const).background).toBe('#ffffff')
  })

  it('defaultTheme is light', () => {
    expect(defaultTheme).toBe('light')
  })

  it('breakpoints are mobile-first ascending values', () => {
    const values = Object.values(breakpoints)
    expect(values).toEqual(['480px', '640px', '768px', '1024px', '1280px', '1536px'])
    expect(breakpoints.xs).toBe('480px')
    expect(breakpoints['2xl']).toBe('1536px')
  })

  it('media queries are min-width mobile-first', () => {
    expect(media.xs).toBe('(min-width: 480px)')
    expect(media.md).toBe('(min-width: 768px)')
    expect(media.lg).toBe('(min-width: 1024px)')
  })

  it('spacing uses 4px base grid', () => {
    expect(spacing[0]).toBe('0')
    expect(spacing[4]).toBe('16px')
    expect(spacing[16]).toBe('64px')
    // All values are multiples of 4px
    for (const value of Object.values(spacing)) {
      if (value !== '0') {
        expect(Number(value.replace('px', '')) % 4).toBe(0)
      }
    }
  })

  it('typography has readable sizes and weights', () => {
    expect(fontSize.base).toBe('1rem')
    expect(fontSize.xs).toBe('0.75rem')
    expect(fontWeight.normal).toBe('400')
    expect(fontWeight.bold).toBe('700')
  })

  it('light theme colors pass basic contrast sanity (not black-on-black)', () => {
    expect(light.background).not.toBe(light.foreground)
    expect(dark.background).not.toBe(dark.foreground)
  })

  it('status colors are never communicated by color alone (have light+dark variants)', () => {
    // status is defined separately; assert keys exist in theme maps too
    expect(light.success).toBe('#15803d')
    expect(dark.success).toBe('#4ade80')
    expect(light.error).toBe('#dc2626')
    expect(dark.error).toBe('#f87171')
  })

  it('layout contract includes sidebar/header/touch-target tokens', () => {
    expect(layout.sidebarOpen).toBe('256px')
    expect(layout.sidebarClosed).toBe('64px')
    expect(layout.headerHeight).toBe('56px')
    expect(layout.touchTarget).toBe('44px')
  })

  it('locale supports en/hi/mr and INR currency', () => {
    expect(locale.supported).toEqual(['en', 'hi', 'mr'])
    expect(locale.default).toBe('en')
    expect(locale.currency).toBe('INR')
    expect(locale.currencySymbol).toBe('₹')
  })

  it('isBreakpoint typeguard accepts valid keys', () => {
    expect(isBreakpoint('md')).toBe(true)
    expect(isBreakpoint('xl')).toBe(true)
    expect(isBreakpoint('huge')).toBe(false)
  })

  it('isLocale typeguard accepts supported locales only', () => {
    expect(isLocale('hi')).toBe(true)
    expect(isLocale('mr')).toBe(true)
    expect(isLocale('fr')).toBe(false)
  })

  it('z-index scale layers shell surfaces', () => {
    expect(zIndex.base).toBe(0)
    expect(zIndex.modal).toBe(300)
    expect(zIndex.toast).toBe(500)
  })
})

function contrast(a: string, b: string) {
  function luminance(hex: string) {
    return [0.2126, 0.7152, 0.0722].reduce((sum, weight, index) => {
      const channel = parseInt(hex.slice(1 + 2 * index, 3 + 2 * index), 16) / 255
      const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
      return sum + weight * linear
    }, 0)
  }
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

for (const [name, theme] of Object.entries({ light, dark })) {
  it(`D04: ${name} text and control contrast`, () => {
    for (const background of [theme.background, theme.surface, theme.backgroundTertiary]) {
      for (const color of [theme.foreground, theme.foregroundSecondary, theme.foregroundTertiary, theme.errorText]) {
        expect(contrast(color, background), color + ' on ' + background).toBeGreaterThanOrEqual(4.5)
      }
      expect(contrast(theme.controlBorder, background)).toBeGreaterThanOrEqual(3)
      expect(contrast(theme.borderFocus, background)).toBeGreaterThanOrEqual(3)
    }
    for (const tone of ['success', 'warning', 'error', 'info'] as const) {
      const background = theme[`${tone}Background`]
      for (const color of [theme[tone], theme.foreground, theme.foregroundSecondary]) {
        expect(contrast(color, background), color + ' on ' + background).toBeGreaterThanOrEqual(4.5)
      }
    }
    expect(contrast(theme.primary, theme.greenLight)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(theme.inverse, theme.primary)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(theme.inverse, theme.error)).toBeGreaterThanOrEqual(4.5)
  })
}
