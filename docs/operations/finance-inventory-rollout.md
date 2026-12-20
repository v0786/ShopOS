# ShopOS Finance & Inventory Rollout (Phases 5–8)

This rollout adds auditable expense voids, idempotent sale returns, manual payment reconciliation, and moving weighted-average inventory costing.

## Production database rollout

The Vercel deployment does not apply Supabase migrations automatically. Apply the migrations to the linked Supabase project before using the new controls.

1. Take a current database backup.
2. Authenticate and link the Supabase CLI if this machine is not already linked:

   ```bash
   npx supabase login
   npx supabase link --project-ref twispldzctiqsgdgycik
   ```

3. Review pending migrations:

   ```bash
   npx supabase db push --dry-run
   ```

4. Apply the pending migrations:

   ```bash
   npx supabase db push
   ```

## Migration order

- `20261220000001_auditable_expense_voids.sql`
  - Adds posted/voided state and actor, timestamp, and reason metadata.
  - Revokes authenticated access to the legacy hard-delete expense RPC.
  - Adds the owner/admin-only `void_expense` RPC.

- `20261220000002_sale_return_idempotency.sql`
  - Adds a private idempotency ledger for return requests.
  - Duplicate retries return the original result without repeating stock movements.

- `20261220000003_payment_reconciliation.sql`
  - Adds owner/admin manual confirmation for recorded retail payments.
  - Supports partially paid invoices and confirmed settlement totals.
  - This records human verification; it does not independently verify bank or payment-gateway settlement.

- `20261220000004_weighted_average_inventory_costing.sql`
  - Adds moving weighted-average cost, inventory valuation, sale-line cost snapshots, COGS, and returned-COGS reversal.
  - Existing stock is seeded from its current `purchase_price` and labelled as a legacy estimate until new supplier receipts establish a weighted average.
  - Freight, landed costs, and statutory accounting adjustments are not included.

## QA coverage

The PGlite database suite now loads the new migrations and covers:

- Expense void reason validation, audit metadata, retained history, and role restrictions.
- Sale-return duplicate replay and idempotency-key payload mismatch.
- Split-payment confirmation, partial settlement, final settlement, and duplicate confirmation.
- Weighted-average cost across multiple receipts, stock valuation, sale COGS snapshots, and return COGS reversal.

Production builds run the test suite before TypeScript and Vite builds. GitHub Actions is also configured to run tests, typecheck, lint, and build on `main`.

## Rollout verification

After applying the database migrations:

1. Open a branch's Reports page and verify old expenses still appear as Posted.
2. Void a test expense with a reason and verify it remains visible as Voided.
3. Post a test supplier receipt, then another receipt for the same product at a different cost; verify average cost and inventory value.
4. Create a test sale and verify the invoice shows its cost snapshot.
5. Create a split-payment test sale and confirm each payment with a reconciliation note.
6. Retry a sale return with the same request key in a test environment and verify inventory is restored only once.

Do not use production financial records for destructive test scenarios.
