# ShopOS product and interaction design

The shared components below implement the P02 interaction contract. See [D04 accessibility evidence](implementation/D04.md) for reviewed surfaces and [the task board](tasks.md) for workflow readiness.

## Product experience

ShopOS should feel dependable, quick to scan, and usable while staff serve customers. Prioritize fewer steps, clear prices/status, forgiving search, and safe transaction review. Retailers and repair teams may use phones at the counter; layouts adapt to narrow screens first and expand to a useful desktop workspace.

## Information structure

The expected application shell will provide:

- Clear organization and active-store selectors.
- Store-aware navigation to dashboard, billing, products/inventory, purchases, customers, expenses, repairs, transfers, and reports as capabilities become available.
- A prominent billing action for authorized staff.
- Desktop sidebar navigation and compact mobile navigation.
- Search entry points for products, IMEI/serial, customer, invoice, and repair ticket.

Do not show navigation for unfinished modules as if the user can complete those jobs. Introduce routes alongside functional workflows.

## Visual direction

Use a calm, high-contrast retail interface with a restrained green/neutral base, legible typography, clear numeric hierarchy, and compact tables/cards where density helps. Keep status colors consistent and never communicate status by color alone. Use Tailwind for common layout/spacing/typography and feature CSS only where it adds reusable meaning. Keep animation minimal and avoid decoration that competes with pricing, customer details, or device identity.

Use `applyTheme` from `src/shared/theme.ts` to install the light or dark palette on the document root. Use the matching `--udbhav-*` foreground and background pairs from `src/shared/tokens.ts`. Keep phone layouts single-column where necessary, wrap long identifiers and confine horizontal scrolling to dense tables.

## Component contracts for industry adapters

Import primitives from `src/shared/ui` and workflow helpers from `src/shared/patterns`. Keep business decisions in the relevant engine.

| Component | Caller responsibility | Interaction |
|---|---|---|
| `Button` | Supply an action name, explicit `type="submit"` for submissions and `loading` while pending | Loading disables activation. Use medium or larger buttons for counter touch targets. |
| `TextField`, `SelectField` | Pass a visible `label`, optional `hint`, and a field-specific `error` | The label targets the control. An error replaces the hint in the accessible description. |
| `Dialog` | Control `open`, `title`, optional `description` and `onClose` | Keep focus inside the modal. Escape dismisses it and focus returns to the opener. |
| `Tabs` | Pass `ariaLabel`, stable item IDs and an enabled `activeId`. Apply `onChange` to the selection. | Left/Right wrap, Home/End jump and disabled items are skipped. |
| `DataTable` | Provide a meaningful `caption`, column headers, stable `getRowKey` and `emptyMessage` | Keep headers associated with columns. Show an empty status when no rows match. |
| `StatusBadge`, `NotificationBanner` | Pair `tone` with a descriptive badge `label` or banner `title` | Errors announce via alert. Other banners use polite status updates. |
| `StatePanel` | Supply `locale` and `kind` for loading, empty, error, offline or permission denial | Offer `onRetry` for retryable errors. Offline drafts require confirmation after sync. |
| `usePosShortcuts`, `PosQuickAmounts` | Enable handlers only at an active counter. Pass tender choices to `amounts` and handle `onSelect`. | F2 focuses search, F8 requests checkout and Escape cancels. Tender selection alone never commits a sale. |

Use `t(locale, key, params)` for shared English, Hindi and Marathi messages with English fallback. Preserve shortcut names and interpolation parameters. Format values for display with `formatINR`, `formatQty` and `formatDateTimeIST`.

## Interaction and accessibility

- Forms support keyboard operation, labels, visible focus, readable contrast, and specific inline validation.
- Important financial values and device identifiers remain visible during review and confirmation.
- Destructive, stock-changing, refund, and other financially significant actions require clear confirmation and explain the result.
- Show loading, empty/no-results, successful save, validation failure, network failure, and permission denial where relevant.
- Make save/submit state clear. Prevent accidental double-submit in UI and enforce idempotency at the trusted boundary.
- Format INR amounts, dates, and quantities consistently after locale and tax rules are decided.
- Receipts/invoices must be printable and shareable after source transactions and legal format rules are defined.

## Core workflow constraints

**Billing:** Fast product lookup, cart review, tracked-device selection, explicit discount/tax/payment breakdown, final confirmation, receipt. The browser presents estimates only; trusted server/database values authorize and commit the sale.

**Repair:** Intake captures the device, condition, accessories, and customer; estimate/approval and technician assignment precede status updates; parts and charges use auditable operations; delivery closes the lifecycle.

**Transfer:** Select source/destination and items; authorized dispatch creates in-transit state; receiving records actual quantities and discrepancies; destination inventory changes only through the transactionally linked receipt.

Tax, refund, credit, printing/scanner, offline, and other unsettled product decisions are tracked in [tasks.md](tasks.md). Do not invent dependent behavior before those decisions are settled.


## Current delivery governance
Owner-approved dependency-driven delivery: workstreams are not sequential gates. Start any in-scope task with satisfied dependencies, agreed contracts and exclusive file ownership. Contract-dependent UI may use typed test fixtures while backend implementation proceeds; integrated acceptance requires real services. QA is continuous. No per-phase approval is required for ordinary in-scope tasks. Scope changes, destructive/data-risk actions and production release still require owner approval.
Canonical workstream IDs and dependencies: implementation-plan.md. Historical phase numbering is superseded.

## Shared dashboard framework
One responsive shell, navigation registry, header, branch selector, notifications, settings, KPI cards, tables, charts and design tokens. Industry adapters supply routes, KPIs and operational workflows. Design and backend contracts can evolve in parallel; real service integration is mandatory before acceptance.
