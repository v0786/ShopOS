# UDBHAV ShopOS — UI/UX and Design System Direction

**Status:** New design baseline  
**Experience:** Mobile-first, responsive, accessible business software

## 1. Product experience

UDBHAV should feel like a dependable daily business tool: clear, fast, calm, and operational. The interface must reduce the time needed to complete common work such as billing, receiving stock, finding a customer, booking an appointment, or checking branch performance.

Do not copy the UI of open-source repositories or template dashboards. Their code may be evaluated for isolated technical patterns, but the UDBHAV experience is designed and implemented independently.

## 2. Design principles

- Task-first: prioritize the next action over decorative dashboards.
- Clear hierarchy: show the most important information first.
- Consistency: shared components behave the same across industries.
- Density with readability: business tables can be information-rich without becoming cramped.
- Mobile-first: critical actions must work comfortably on small touch screens.
- Accessible: keyboard navigation, visible focus, semantic controls, adequate contrast, and labelled inputs.
- Honest states: loading, empty, error, offline, permission denied, and success states are explicit.
- Fast: avoid unnecessary animation, heavy assets, and excessive nested navigation.

## 3. Application shell

The shell should provide:
- Business and branch switcher with clear active context
- Industry-aware primary navigation
- Global search where supported
- Notifications and account controls
- Page title, concise context, and primary action
- Responsive desktop navigation and mobile navigation pattern
- Clear breadcrumbs for deeper workflows

Navigation is generated from enabled modules and permissions, but direct routes and backend operations must also be authorized.

## 4. Shared component language

Define tokens and reusable components for:
- Typography and numeric data
- Spacing, radii, elevation, borders, and focus rings
- Brand and semantic colors
- Buttons and icon buttons
- Inputs, selects, search, date/time, and money fields
- Tables, list rows, filters, pagination, and bulk actions
- Cards, stat summaries, badges, and status indicators
- Dialogs, drawers, confirmation, and destructive-action warnings
- Toasts, inline alerts, skeletons, empty states, and error states
- POS cart, payment summary, invoice preview, and operational status

Use a restrained visual system. Color must communicate meaning, not decorate every surface. Do not hard-code arbitrary colors in feature components.

## 5. Workflow standards

- Billing: fast product lookup, obvious cart, editable quantity, transparent tax/discount/payment summary, and clear completion receipt.
- Inventory: visible unit, available quantity, branch, movement history, and adjustment reason.
- Purchases: supplier, item lines, received quantities, cost, tax, and discrepancy handling.
- Customer: identity, contact, ledger, and transaction history with permission-aware sensitive fields.
- Industry screens: reuse shared patterns while exposing only relevant fields and actions.
- Forms: inline validation, preserve user input on recoverable errors, and confirm irreversible actions.

## 6. Responsive behavior

Design for small Android phones first, then tablet and desktop. Avoid horizontal overflow for primary workflows. Use bottom navigation or compact navigation on mobile where appropriate; use side navigation on larger screens. Critical POS actions must remain reachable with one hand where practical.

## 7. Design acceptance

A screen is not accepted until it has:
- Responsive layouts at phone, tablet, and desktop widths
- Loading, empty, error, success, and permission-denied states
- Keyboard and screen-reader labels for interactive controls
- Consistent tokens and shared components
- Working actions connected to real use cases
- No fake data presented as live business data
