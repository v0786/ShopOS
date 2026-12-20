# Branch stock transfer backend

## Scope

This slice adds atomic, same-organization branch-to-branch stock transfers on top of the existing ShopOS organization, store, inventory, stock movement, and moving-average-cost schema.

## Database contract

- `stock_transfers` stores the transfer header, source/destination branches, reason, actor, timestamp, idempotency key, and request hash.
- `stock_transfer_lines` stores product quantities and the source unit-cost snapshot.
- `transfer_stock_between_stores(...)` is the only browser-callable write path.
- The RPC requires an active tenant member, access to both active branches, and the inventory entitlement.
- Source and destination quantities are updated in one database transaction.
- Paired immutable `transfer_out` / `transfer_in` stock movements are written with the transfer ID as their source.
- Destination moving-average cost is recalculated using the transferred source cost.
- Replayed requests with the same key and payload return the original transfer; a changed payload is rejected.

## Application contract

Use `src/features/catalog/stockTransferService.ts` for transfer creation and branch transfer history. The service validates whole-number quantities before calling the database RPC and hashes a normalized request.

## Boundaries

- This is an immediate-posting transfer, not a two-step dispatch/receipt approval workflow.
- Quantity precision remains integer because the current inventory schema is integer-only.
- The migration is repository code only until reviewed and applied through the normal Supabase release process.
- No browser-local inventory cache is automatically imported or deleted.
