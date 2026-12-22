# UDBHAV ShopOS — Product Requirements Document

**Status:** Rebuild baseline  
**Product:** UDBHAV ShopOS  
**Market:** India first  
**Model:** Multi-tenant SaaS  
**Delivery:** Responsive web app / installable PWA  
**Architecture:** Modular monolith

## 1. Vision

Build one practical Business Operating System for independent businesses and growing multi-branch operators. A business chooses its industry and enables the modules it needs. Common operations run on shared engines; specialized workflows live in industry modules.

**One business platform. Multiple industries. One consistent operating experience.**

ShopOS is not only a billing application, inventory application, or collection of unrelated industry apps. It is a configurable operational system for day-to-day business management.

## 2. Product outcomes

1. Onboard a business and configure its industry, branches, staff, and enabled modules.
2. Run daily sales, purchases, inventory, customer, supplier, payment, and expense operations.
3. Support multiple branches with secure branch-level access and consolidated owner reporting.
4. Provide industry-specific workflows without duplicating shared business logic.
5. Work reliably on phones, tablets, and desktops.
6. Provide accurate, auditable records and useful operational reports.
7. Support India-specific GST configuration, UPI/cash/card payment recording, local formats, and export workflows.
8. Add integrations through explicit adapters without coupling the core to one vendor.

## 3. Target customers and industries

Initial target segments:
- Mobile and electronics shops
- Grocery, kirana, grain, and general retail
- Restaurants and cafes
- Salons and spas
- Clinics and doctor practices
- Clothing and garment shops
- Pharmacies (only after regulated-workflow review)
- Gyms and fitness centres
- Repair and service centres

The initial release should prioritize a reliable universal core and one complete retail workflow. Do not attempt to ship every industry simultaneously.

## 4. User roles

- **Business owner:** owns business configuration, branches, financial overview, staff, and subscription.
- **Administrator:** manages authorized business settings and operations.
- **Branch manager:** oversees assigned branch operations and approvals.
- **Cashier/front desk:** performs permitted sales, billing, booking, and payment tasks.
- **Staff/specialist:** accesses assigned operational workflows.
- **Platform operator:** manages SaaS-level operations through a separate privileged boundary.

Roles are permission bundles, not hard-coded UI visibility rules. Support custom role composition and branch assignment after the core permission model is stable.

## 5. Universal modules

The universal core includes:
- Authentication and account lifecycle
- Tenant/business workspaces
- Branches and memberships
- Roles, permissions, and branch assignments
- Business profile, settings, and module configuration
- Audit events and notifications

Shared business engines include:
- Product and service catalog
- Units, variants, pricing, and tax configuration
- Inventory, stock movements, and valuation
- Suppliers and purchasing
- Sales, invoices, returns, and exchanges
- Payment collection, allocation, refunds, and reconciliation
- Customers and customer ledger
- Expenses and cash management
- Reporting and exports

Each engine must have one authoritative data model and service boundary.

## 6. Industry modules

Industry modules extend shared engines:
- **Mobile/electronics:** IMEI/serials, warranty, device/accessory workflows, repair intake.
- **Grocery/kirana:** fractional units, weighing, barcode, batches, expiry, FEFO.
- **Restaurant/cafe:** menu, tables, orders, kitchen tickets/KDS, recipes, takeaway.
- **Clinic:** patients, appointments, queue, visits, prescriptions; strict sensitive-record access.
- **Salon/spa:** services, appointments, staff assignment, packages, commissions.
- **Clothing:** size/colour variants, exchanges, seasonal stock.
- **Pharmacy:** medicine batches, expiry, prescription and regulated sale controls.
- **Gym:** memberships, renewals, attendance, trainer assignment.
- **Repair/service:** job cards, estimates, approvals, technicians, parts, delivery.

Do not activate a regulated or sensitive module until its access, consent, retention, and compliance requirements have been reviewed.

## 7. Core functional requirements

### Business and tenancy
- A user may belong to multiple businesses.
- Each business may have multiple branches.
- Business data is isolated by tenant; branch-owned data is additionally scoped to a branch.
- Business and branch switching must never grant access by changing a client-side identifier.

### Staff and permissions
- Owners invite/deactivate staff and assign roles and branches.
- Every protected action is authorized on the backend/database.
- Sensitive actions and permission changes are audited.

### Sales and billing
- Product/service search, cart, quantities, discounts, tax snapshots, invoice, and payment collection.
- Support partial/multiple tenders when enabled.
- Support returns/refunds through auditable reversal records.
- Prevent duplicate writes from retries and double taps.
- Do not mark external payments paid based only on browser claims.

### Inventory and purchasing
- Product catalogue, variants, units, branch stock, suppliers, purchase orders/receiving, adjustments, transfers, and stock reports.
- Stock changes are ledger/movement based.
- Batch, expiry, fractional quantity, and serial tracking are enabled only where needed.

### Customer and supplier operations
- Profiles, contact details, history, ledgers, balances, notes, and relevant communications.
- Respect tenant, branch, role, and sensitive-data access.

### Financial operations
- Record expenses, cash movements, payments, refunds, and reconciliation.
- Distinguish sales, tax, refunds, cost of goods, and expenses.
- Clearly label estimated metrics; do not misrepresent them as audited accounting statements.

### Configuration
- Industry selection enables a validated module set.
- Module dependencies are checked before activation.
- Navigation and dashboard widgets reflect enabled modules and permissions.
- Disabling a module must not delete its records.

## 8. Non-functional requirements

- Strong tenant and branch isolation.
- Transactional correctness for money and inventory.
- Idempotency for retryable writes and webhooks.
- Auditability for sensitive and financial actions.
- Responsive mobile-first experience and accessible interactions.
- Predictable loading, empty, offline, validation, and error states.
- Automated unit, integration, database-policy, and end-to-end tests.
- Backups, recovery, monitoring, and operational runbooks before production launch.

## 9. Explicit exclusions for the first foundation

- Microservices and distributed event infrastructure without proven need.
- AI features in the transactional core.
- Automatic accounting/tax filing claims.
- Unreviewed third-party code or copied UI.
- Full offline editing of financial or stock records before conflict rules exist.
- Production activation of clinic/pharmacy regulated workflows before review.

## 10. Release acceptance

A release is acceptable only when the scope is implemented end to end, tenant/branch authorization is tested, critical business invariants are tested, UI states are complete, automated checks pass, and documentation matches the actual implementation. A screen or database table alone is not a completed feature.
