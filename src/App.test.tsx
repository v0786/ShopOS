// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('ShopOS landing screen', () => {
  it('introduces the mobile-retail workspace and provides account access', () => {
    render(<App />)

    expect(screen.getByRole('heading', { name: 'A steadier way to run your mobile shop.' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toContain('Mobile retail workspace')
    expect(screen.getAllByRole('link', { name: /sign in/i }).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Compare all five Universal OS plans' })).toBeTruthy()
  })
})
