import { beforeEach, describe, expect, it, vi } from 'vitest'

const { rpcMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
}))

vi.mock('../../lib/supabase', () => ({
  supabase: { rpc: rpcMock },
}))

import { stockTransferService } from './stockTransferService'

const baseInput = {
  organizationId: 'org-1',
  sourceStoreId: 'store-a',
  destinationStoreId: 'store-b',
  idempotencyKey: '00000000-0000-4000-8000-000000000001',
  reason: 'Branch replenishment',
  lines: [
    { productId: 'product-b', quantity: 2 },
    { productId: 'product-a', quantity: 1 },
  ],
}

describe('stockTransferService', () => {
  beforeEach(() => {
    rpcMock.mockReset()
    rpcMock.mockResolvedValue({
      data: { transfer_id: 'transfer-1', duplicate: false, line_count: 2 },
      error: null,
    })
  })

  it('aggregates duplicate product rows and sorts the RPC payload', async () => {
    await stockTransferService.create({
      ...baseInput,
      lines: [
        { productId: 'product-b', quantity: 2 },
        { productId: 'product-a', quantity: 1 },
        { productId: 'product-a', quantity: 4 },
      ],
    })

    expect(rpcMock).toHaveBeenCalledOnce()
    expect(rpcMock.mock.calls[0][1].p_lines).toEqual([
      { product_id: 'product-a', quantity: 5 },
      { product_id: 'product-b', quantity: 2 },
    ])
  })

  it('generates the same request hash for equivalent product selections', async () => {
    await stockTransferService.create({
      ...baseInput,
      lines: [
        { productId: 'product-b', quantity: 2 },
        { productId: 'product-a', quantity: 1 },
        { productId: 'product-a', quantity: 4 },
      ],
    })
    await stockTransferService.create({
      ...baseInput,
      lines: [
        { productId: 'product-a', quantity: 5 },
        { productId: 'product-b', quantity: 2 },
      ],
    })

    const firstHash = rpcMock.mock.calls[0][1].p_request_hash
    const secondHash = rpcMock.mock.calls[1][1].p_request_hash
    expect(firstHash).toBe(secondHash)
  })

  it('rejects zero, negative, fractional and unsafe quantities before calling the database', async () => {
    const invalidQuantities = [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]

    for (const quantity of invalidQuantities) {
      await expect(stockTransferService.create({
        ...baseInput,
        lines: [{ productId: 'product-a', quantity }],
      })).rejects.toThrow('positive whole-number quantity.')
    }

    expect(rpcMock).not.toHaveBeenCalled()
  })

  it('rejects duplicate-line totals that exceed the safe integer range', async () => {
    await expect(stockTransferService.create({
      ...baseInput,
      lines: [
        { productId: 'product-a', quantity: Number.MAX_SAFE_INTEGER },
        { productId: 'product-a', quantity: 1 },
      ],
    })).rejects.toThrow('Combined quantity for a product exceeds the safe whole-number limit.')

    expect(rpcMock).not.toHaveBeenCalled()
  })

  it('rejects transfers to the same branch before calling the database', async () => {
    await expect(stockTransferService.create({
      ...baseInput,
      destinationStoreId: baseInput.sourceStoreId,
    })).rejects.toThrow('must be different')

    expect(rpcMock).not.toHaveBeenCalled()
  })

  it('rejects empty reasons and empty transfer lines', async () => {
    await expect(stockTransferService.create({
      ...baseInput,
      reason: '   ',
    })).rejects.toThrow('transfer reason is required')

    await expect(stockTransferService.create({
      ...baseInput,
      lines: [],
    })).rejects.toThrow('at least one product')

    expect(rpcMock).not.toHaveBeenCalled()
  })

  it('surfaces database errors without pretending the transfer succeeded', async () => {
    rpcMock.mockResolvedValueOnce({
      data: null,
      error: new Error('Insufficient source stock'),
    })

    await expect(stockTransferService.create(baseInput))
      .rejects.toThrow('Insufficient source stock')
  })
})
