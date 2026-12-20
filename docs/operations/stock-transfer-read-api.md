# Stock transfer read API

The stock transfer service exposes three operations:

- `create(input)`: posts a transfer through the atomic PostgreSQL RPC.
- `listForStore(organizationId, storeId, limit)`: returns transfers where the branch is either the source or destination. The requested limit is clamped to 1–200 (default 50).
- `getById(organizationId, transferId)`: returns the transfer header and product-level lines, or `null` when the transfer is not visible to the caller.

## Security

Read operations use the authenticated Supabase client and rely on the database's row-level security policies. `getById` also scopes the header, lines, and product lookup to the supplied organization ID. This is defense in depth, not a replacement for RLS.

The details response does not invent product labels. If a product is no longer visible, its line is omitted rather than populated with fabricated product data. Product deletion is restricted by the transfer-line foreign key, so this should only occur for an inconsistent or policy-filtered response.

## Example

```ts
const history = await stockTransferService.listForStore(
  organizationId,
  activeStoreId,
  50,
)

const details = await stockTransferService.getById(
  organizationId,
  selectedTransferId,
)
```

A `null` details result means the transfer was not found or is not visible under the current database policies. Do not interpret it as proof that a transfer never existed.
