// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { RouterProvider } from '../../app/router'
import { LandingScreen } from './LandingScreen'

afterEach(cleanup)

function renderLanding() {
  return render(
    <RouterProvider>
      <LandingScreen locale="en" theme="light" toggleTheme={vi.fn()} />
    </RouterProvider>,
  )
}

it('shows the read-only grocery order before the matching sample invoice', () => {
  const { container } = renderLanding()
  const summary = screen.getByRole('complementary', { name: 'ShopOS grocery POS preview' })
  const invoice = container.querySelector<HTMLElement>('#preview')!
  expect(summary.compareDocumentPosition(invoice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(within(summary).getByRole('table', { name: 'Items' })).toBeVisible()
  expect(within(summary).queryByRole('button')).not.toBeInTheDocument()
  for (const product of ['Basmati rice', 'Mustard oil', 'Toor dal']) {
    expect(summary).toHaveTextContent(product)
    expect(invoice).toHaveTextContent(product)
  }
  expect(summary).toHaveTextContent('₹1,365.00')
  expect(invoice).toHaveTextContent('₹1,365.00')
  expect(invoice).not.toHaveTextContent(/Augmentin|Rx|UPI settled/i)
  fireEvent.click(screen.getByRole('tab', { name: 'Stock & Batches' }))
  expect(invoice).toHaveTextContent('AG2604B')
  fireEvent.click(screen.getByRole('tab', { name: 'Repair Ticket' }))
  expect(invoice).toHaveTextContent('JOB-26-412')
  fireEvent.click(screen.getByRole('tab', { name: 'Counter POS' }))
  expect(invoice).toHaveTextContent('Sample grocery invoice')
  expect(invoice).not.toHaveTextContent('AG2604B')
})

it('provides six distinct decorative photographs without duplicating the card names', () => {
  const { container } = renderLanding()
  const cards = within(container.querySelector<HTMLElement>('#industries')!).getAllByRole('button')
  expect(cards).toHaveLength(6)
  const sources = cards.map(card => {
    expect(card).toHaveAccessibleName()
    const image = card.querySelector('img')
    expect(image).toHaveAttribute('alt', '')
    expect(image).toHaveAttribute('loading', 'lazy')
    expect(image?.src).toBeTruthy()
    return image?.src
  })
  expect(new Set(sources).size).toBe(6)
})
