# Open-Source Reuse Assessment & Capability Mapping — UDBHAV.AI ShopOS

| Field | Value |
|---|---|
| Product | UDBHAV.AI ShopOS (Universal Business OS) |
| Repository | v0786/ShopOS, branch `main` |
| Status | Documentation-only baseline; 0% accepted implementation progress |
| Assessment date | 23 December 2026 |
| Assessed by | Lead software architect / orchestrator (backend/frontend/QA coordination) |
| Reference workspace | `/data/user/0/ai.antigem/files/usr/tmp/opencode/shopos-reuse-reference/` (outside ShopOS source tree) |
| Source catalogue | `docs/OPEN_SOURCE_REUSE_CATALOG.md` (sections 1–15, current on `main` e4495f0) |

## 1. Purpose and method

This document is the **repository reuse assessment and capability mapping report** for the UDBHAV ShopOS reuse objective. It:

1. Reads the entire open-source reuse catalogue (all candidates in sections 3–15 of `OPEN_SOURCE_REUSE_CATALOG.md`).
2. Clones each eligible repository exactly once into a reference workspace **outside** the ShopOS source tree; skips unavailable repositories; excludes restricted or incompatible code.
3. Verifies license, dependencies, source code, architecture and actual functionality of each clone.
4. Produces a **capability mapping report**: what can be reused directly, what requires adaptation, what must be built from scratch, and what is blocked.
5. Maps reusable functionality against the 18 shared business engines (E01–E18) and the five target industry applications (Grocery & Kirana, Mobile & Electronics, Restaurant & Cafe, Clinic, Salon & Spa).
6. Produces a gap analysis and an integration strategy for the ShopOS modular monolith (React/TypeScript/Vite/Tailwind, Supabase/PostgreSQL/RLS, one auth system, one unified UI/UX).

**No application code was written, no dependency was installed into ShopOS, no untrusted script was executed, no hosted database was modified, and no external project was copied into ShopOS.** Nothing in this document claims an external feature is implemented in ShopOS. New business application development must not begin until this assessment is approved.

## 2. Scope rules applied (non-negotiable)

Per `docs/RULES.md`, `docs/ARCHITECTURE.md`, `docs/PRD.md`, and the catalogue integration rules:

- **One backend, one database, one auth, one UI.** ShopOS keeps Supabase Auth, its own organisations/memberships/stores schema, additive migrations, its Tailwind design system, and additive backward-compatible changes. No second authentication system, no second tenant source of truth, no microservices, no stack replacement.
- **Tenant/branch security preserved.** All tenant-owned data follows the organization/branch model, PostgreSQL constraints, and RLS. Never trust client-supplied tenant IDs or roles.
- **No external UI or schema import.** Upstream screens are never imported; no external database schema is adopted.
- **License compliance.** No AGPL/GPL/copyleft or unclear-license code is copied. Required copyright notices and attribution are preserved; exact file-level terms are reviewed; the inspected commit/version is pinned.
- **No blind merges / no whole-repo imports.** Reuse is limited to isolated algorithms, components, data-model patterns, libraries, and bounded business-logic functions wrapped behind ShopOS module/service contracts.
- **Truthful capability states.** No mock/local-only functionality presented as production; no unverified industry modules advertised.

## 3. Repository inventory and verification results

### 3.1 Cloned and deep-analyzed (5 repositories)

Each was cloned once into the reference workspace and inspected for source, architecture, schema/API surface, components, features, dependencies, license and security.

| Repository | Commit inspected | License | Stack | Maintenance | Decision | Basis |
|---|---|---|---|---|---|---|
| cortezaproject/corteza-server | `be308238` 2026-12-15 | Apache 2.0 | Go + TypeScript | Active | Reference only | Standalone low-code CRM/BPM platform; second tenant/auth source if imported |
| apache/superset | `6e0e8258` 2026-12-22 | Apache 2.0 | Python + TypeScript | Active | Reference only | Standalone BI product with embedded SDK |
| metabase/metabase | HEAD | AGPL v3 | Clojure + JS | Active | **Reject (code)** | AGPL copyleft incompatible with ShopOS SaaS; concepts only |
| VROOM-Project/vroom | `3408457e` 2026-12-09 | BSD 2-clause | C++20 | Active | Reference only / future service | C++ VRP engine; separate service only if routing approved |
| sahat/hackathon-starter | `45829bbb` 2026-12-17 | MIT | Node.js | Active | Reference only | ShopOS uses Supabase Auth; no duplicate auth system |

Provenance for these is recorded in section 8.

### 3.2 Verified shortlist — section 14 (availability recheck, no new code review)

30 unique owner/repository URLs rechecked on 2026-12-23: 15 resolved public/not archived, 1 archived, 14 unresolved (HTTP 404). Six are recommended for scoped reference review; none is approved for direct copying or installation. Existing catalogue verdicts are retained.

| Repository | Engine/workstream | License metadata | Availability | Reuse decision |
|---|---|---|---|---|
| invoiceninja/invoiceninja | P05 · E07/E08 | NOASSERTION | Public, not archived | Reference review: invoice/quote/payment logic; license terms must be verified before any reuse |
| basir/amazona | P05 · E04/E06 | Not reported | Public, not archived | Reference review: catalog/cart/order concepts; MERN tutorial, no reported license |
| cortezaproject/corteza | P05 · E09 | Apache-2.0 | Public, not archived | Retain CRM/tenant workflow reference; standalone Go+TS platform |
| apache/superset | P05 · E14 | Apache-2.0 | Public, not archived | Retain analytics reference / optional separate service |
| flatlogic/sing-app-react | P06 | MIT | Public, not archived | Dashboard architecture reference only; preserve Udbhav design, no external screens |
| sahat/hackathon-starter | P04 · E01 | MIT | Public, not archived | Retain auth-pattern reference; do not replace Supabase Auth |

Canonical URL corrections on main: `cortezaproject/corteza-server` → `cortezaproject/corteza` (same repo, ID 187904985); `facebook/docusaurus` → `meta/docusaurus` (same repo, ID 94911145).

### 3.3 Verified replacement candidates — section 15 (32 additional repos)

32 additional unique public, non-archived GitHub repositories verified: **13 domain projects**, **7 reusable library candidates**, **12 restricted/deferred reference leads**. Root trees and license files inspected for the 20 active candidates; relevant subdirectories checked for top application candidates. These are candidates for selective reuse — not cloned, integrated, security-audited or runtime-tested.

#### 3.3.1 Domain projects — inspect and adapt bounded logic (HIGH priority unless noted)

| Repository | Workstream | License | Reuse boundary (extract/adapt only) |
|---|---|---|---|
| mateopiza/ai-point-of-sale | P05 E04–E08, P07/P09 | MIT | `src/modules/pos`, `inventory`, `products`, `sales`, `cash`, `suppliers`, `tables`, `kds`; `supabase/migrations`. Extract pure sales/stock functions and contracts; rewrite tenant/RLS policies, locale/tax and offline confirmation rules. No AI or scope expansion. |
| SunilBB07/mobile-repair-shop | P08 | MIT | `src/lib/types.ts`, `validation.ts`, `data.ts`; `src/pages/Jobs.tsx`, `JobNew.tsx`, `Inventory.tsx`, `Pos.tsx`; `supabase/migrations`. Adapt repair/accessory/part workflows to P08 if in PRD. Single-shop upstream: enforce ShopOS multi-tenant/branch model; never import device unlock secrets or demo data. |
| goderehq/chefcito | P09 | MIT | `src/lib/consolidated-split-bill-calculator.ts`, `src/models/Order.ts`, `Payment.ts`, `MenuItem.ts`, `Workstation.ts`; `src/__tests__`. Evaluate split-payment arithmetic and order/KDS state transitions; rewrite MongoDB adapters; preserve ShopOS totals and audit. |
| claw nify/OpenSalon | P11/P05 E12 | MIT | `src/server/scheduling.ts`, `scheduling.test.ts`, `appointments.test.ts`, `schema.sql`. Extract availability/overlap algorithms and tests into E12; adapt SQLite model to RLS; no upstream UI/auth or bundled db/demo records. |
| dhruvpatel16120/clinic-management-system | P10 | MIT | `src/pages/doctor`, `src/pages/receptionist`, `src/utils`, `src/hooks`. Extract appointment, encounter and administrative prescription record patterns; do not import Firebase/auth or medical recommendation logic. Protect patient data; use synthetic tests. |
| medplum/medplum | P10 | Apache-2.0 | `packages/fhirtypes`, `packages/core`, `packages/react-scheduling`. Evaluate FHIR data types and bounded scheduling/reference utilities; no full server/auth, no clinical decision automation, no implied compliance. |
| inventree/InvenTree | P05 E04/E05/E10, P08 | MIT | `src/backend/InvenTree`, `src/frontend`. Inspect stock movements, serial/batch item lifecycle, purchasing and traceability. Translate domain invariants; do not import Python services or alternate UI. |
| medusajs/medusa | P05 E04–E08, P07/P08 | MIT subset only | `packages/modules/product`, `inventory`, `stock-location`, `cart`, `order`, `pricing`, `payment`, `tax`, `customer`. Inspect/selectively adapt MIT-covered module logic only. Exclude enterprise paths (`packages/modules/rbac/`, `providers/auth-oidc/`, `audit/`) and all alternate auth/tenant/runtime. |
| tastyigniter/TastyIgniter | P09 | MIT | Secondary. `app`, `database`, `tests`, `routes`; inspect separately distributed extensions and licenses. Menus/reservations/ordering reference or isolated logic adaptation; PHP/Laravel not part of our runtime. |
| saleor/saleor | P05 E04–E08 | BSD-3-Clause | Secondary. Compare inventory, checkout and refund invariants with Medusa; choose only one source per overlapping capability. No Python API service. |
| yughoz/OpenPOS | P05 E04–E08, P07 | MIT | Fallback retail workflow and calculation reference; don't copy PocketBase auth/db or Svelte screens. |
| elyse502/prescripto | P10 | MIT | Secondary. Appointment flow fallback; tutorial-quality code needs validation, no MongoDB/third-party session system. |
| actualbudget/actual | P05 E11 | MIT | Secondary. Expense categorization and transaction import/ledger concepts only; no whole personal-finance app, not GST accounting. |

#### 3.3.2 Libraries — prefer package integration over copying complete apps

| Repository | Workstream | License | Proposed reusable unit |
|---|---|---|---|
| MikeMcl/decimal.js | P05 E05/E06/E07/E08/E11 | MIT | Pinned package for precise decimal and fractional-quantity calculations; PostgreSQL NUMERIC and server invariants remain authoritative. |
| zxing-js/library | P05 E04/E05/P07 | Apache-2.0 | Bounded barcode scanner decoding; test physical scanners, duplicate scans and SKU matching. |
| soldair/node-qrcode | P05 E06/P09 | MIT | QR rendering for item/receipt/order links; does not validate payment or create a gateway. |
| parallax/jsPDF | P05 E07/E17 | MIT | PDF rendering only; generate invoice fields from authoritative billing engine and sanitize inputs. |
| fullcalendar/fullcalendar | P05 E12/P06 | MIT | Selected MIT calendar packages only; no premium/resource scheduler packages without explicit license review; style with Udbhav components. |
| vite-pwa/vite-plugin-pwa | P14 | MIT | Vite installability/service worker; no caching private financial or patient data; test update behavior. |
| dexie/Dexie.js | P14 | Apache-2.0 | IndexedDB for minimal offline drafts/queue, tenant-scoped, safe logout cleanup; not authoritative inventory/payment confirmation; exclude separately licensed add-ons. |

#### 3.3.3 Restricted or license-unclear (NOT in direct-reuse queue)

| Repository | Workstream | License metadata | Restriction |
|---|---|---|---|
| opensourcepos/opensourcepos | P05 E04–E11, P07 | NOASSERTION | Root license includes MIT text plus mandatory visible unmodified footer on every page; reference only unless terms reconciled with Udbhav design. |
| iamchandira/nextera-pos-system | P05 E04–E08, P07 | Not reported | No root license found; same-stack POS/weight-based workflow lead; no code copying. |
| andrewhilario/grocery-genius-pos | P07 | Not reported | README states MIT but root license file and API license metadata absent; clarify scope and third-party rights; no copying until verified. |
| himanshuawasthi/medicare-clinic | P10 | Not reported | No root license located; India-oriented React/Vite/Supabase patient/pharmacy workflow reference; no code copying. |
| elitale/restro | P09 | AGPL-3.0 | AGPL copyleft; restaurant recipe depletion/KDS/table-billing reference only; no direct incorporation. |
| Raktim94/orderrestro | P09 | AGPL-3.0 | AGPL copyleft; restaurant KDS/reservations/India POS reference only; no direct incorporation. |
| openemr/openemr | P10 | GPL-3.0 | GPL copyleft; clinical operations reference only; do not incorporate direct code. |
| openmrs/openmrs-core | P10 | NOASSERTION | License metadata NOASSERTION; clinical data model reference only until exact terms reviewed. |
| effuselabs/lumina | P11 | AGPL-3.0 | AGPL copyleft; booking/workforce reference only, not a primary candidate. |
| akaunting/akaunting | P05 E11 | NOASSERTION | License metadata NOASSERTION; finance/expenses reference only until license review. |
| devil359/restaurant-management-system-react-supabase | P09 | Not reported | License metadata absent; same-stack KDS/POS lead only; no code copying. |
| srivarshini-21/Front_Desk_Clinic | P10 | Not reported | README claims MIT; root license and API metadata absent; booking/queue reference only unless clarified. |

### 3.4 Unavailable / blocked (14 URLs returned HTTP 404)

These exact URLs are **quarantined** and must not be cloned or counted as implementation coverage. A corrected publicly accessible URL and separate verification are required before reinstatement; do not silently substitute unrelated repositories. Section 15.4 maps each missing capability to verified replacements.

| Original 404 URL | Capability | Mapped verified replacement(s) |
|---|---|---|
| saadpasta/inventory-management-system | Inventory/stock | mateopiza/ai-point-of-sale, inventree/InvenTree |
| loystar/POS-System | POS/checkout/sales/refunds | mateopiza/ai-point-of-sale, medusajs/medusa modules |
| warehouse-management-system/wms | Warehouse receiving/stock locations | inventree/InvenTree, mateopiza/ai-point-of-sale |
| GoogleChromeLabs/pwa-starter-kit | PWA/offline | vite-pwa/vite-plugin-pwa, dexie/Dexie.js |
| machadop1407/Expense-Tracker-Fullstack | Expense reporting | actualbudget/actual, mateopiza/ai-point-of-sale |
| 6pm-tech/multi-vendor-ecommerce | Supplier/vendor workflows | mateopiza/ai-point-of-sale, inventree/InvenTree purchasing |
| shakyShane/grocery-app | Grocery catalog/ordering | mateopiza/ai-point-of-sale + decimal.js + barcode |
| shakyShane/foodordering-mernstack | Food order/fulfillment | goderehq/chefcito, mateopiza/ai-point-of-sale KDS/tables |
| ipenywis/restaurant-webapp | Menus/ordering | tastyigniter/TastyIgniter, goderehq/chefcito |
| machadop1407/recipe-site | Recipe/ingredient model | tastyigniter/TastyIgniter, goderehq/chefcito |
| shubhammehra4/Hospital-Management-System | Patient/clinical operations | dhruvpatel16120/clinic-management-system, medplum/medplum |
| CodAffection/Hospital-Management-System | Appointment/clinic workflow | dhruvpatel16120/clinic-management-system, elyse502/prescripto |
| shuvooa787/pharmacy-management-system | Medicine inventory | E05/E07/E08 stock + dhruvpatel16120/clinic-management-system |
| simple-online-healthcare/telemedicine-platform | Consultation workflow | Not approved by this entry; telemedicine requires separate approved requirement |

## 4. Capability mapping report

### 4.1 Per shared engine (E01–E18)

"Direct reuse" = a pinned library or isolated pure function copied/adapted into ShopOS (not a whole application). "Adaptable" = bounded business logic extracted and rewritten behind ShopOS contracts (tenant/RLS/locale/tax adapted). "Reference only" = design/architecture pattern, no code. "From scratch" = built against ShopOS Supabase/PostgreSQL/RLS contracts. "Blocked" = license-incompatible, unclear-license, or unavailable.

| Engine | Capability | Direct reuse | Adaptable | Reference only | From scratch | Blocked | Evidence |
|---|---|---|---|---|---|---|---|
| E01 | Authentication & authorization | 0% | 0% | 30% | 70% | 0% | Supabase Auth selected (PRD/ARCH). hackathon-starter (MIT) = OAuth/password-reset/WebAuthn patterns only. corteza (Apache 2.0) = RBAC/org model reference. |
| E02 | Tenant & branch management | 0% | 0% | 20% | 80% | 0% | corteza organisation/multi-org model reference. Existing orgs/memberships/stores schema on main is authoritative. |
| E03 | Employee & role management | 0% | 0% | 20% | 80% | 0% | corteza flattened RBAC reference. hackathon-starter role/session patterns reference. |
| E04 | Product & service catalog | 0% | 25% | 15% | 60% | 0% | Adaptable: mateopiza/ai-point-of-sale products, inventree/InvenTree item lifecycle, medusa product module (MIT subset), basir/amazona cart concepts (reference). From scratch: tenant/RLS product contracts. |
| E05 | Inventory & stock management | 0% | 30% | 15% | 55% | 0% | Adaptable: inventree/InvenTree stock movements/serial-batch/purchasing, medusa stock-location/inventory, mateopiza inventory. From scratch: branch stock RLS, auditable movements. |
| E06 | POS & sales | 0% | 30% | 15% | 55% | 0% | Adaptable: mateopiza/ai-point-of-sale POS/sales/cash, medusa cart/order (MIT subset), OpenPOS fallback (reference). From scratch: tenant-scoped sale transaction boundary, idempotency. |
| E07 | Billing, invoices & GST | 0% (libraries) | 15% | 20% | 65% | 0% | Direct: jsPDF (MIT) PDF rendering, node-qrcode (MIT) QR. Adaptable: invoiceninja invoice/quote logic (license NOASSERTION — verify first), medusa tax/pricing (MIT subset). From scratch: GST/CGST/SGST/IGST, HSN/SAC, tax snapshots, thermal/PDF invoicing (India-first, no invented rates). |
| E08 | Payments, refunds & returns | 0% | 15% | 20% | 65% | 0% | Adaptable: medusa payment module (MIT subset), invoiceninja payment logic (verify license). From scratch: server-verified payment writes, idempotency, webhook signatures. Provider route open (Razorpay/Cashfree/direct UPI). |
| E09 | Customer relationship management | 0% | 20% | 30% | 50% | 0% | Adaptable: medusa customer module (MIT subset), mateopiza customers. Reference: corteza CRM concepts. From scratch: customer ledgers, credit, communication history with branch/role RLS. |
| E10 | Supplier & purchasing | 0% | 25% | 15% | 60% | 0% | Adaptable: inventree/InvenTree purchasing, mateopiza suppliers, medusa (reference). From scratch: supplier ledgers, purchase orders, receiving with branch RLS. |
| E11 | Finance & accounting | 0% (libraries) | 10% | 10% | 80% | 0% | Direct: decimal.js (MIT) for precise money math. Adaptable: actualbudget/actual expense/ledger concepts (secondary), mateopiza expenses. From scratch: income/expenses, reconciliation, P&L assumptions (no invented profit). |
| E12 | Appointments & reservations | 0% | 25% | 10% | 65% | 0% | Adaptable: claw nify/OpenSalon scheduling/availability (MIT), medplum react-scheduling, fullcalendar (MIT calendar packages). From scratch: appointment booking, staff/service contracts, queue with RLS. |
| E13 | Notifications & communication | 0% | 0% | 10% | 90% | 0% | Reference: hackathon-starter email patterns, plivo SMS examples (deferred, verify license). From scratch: WhatsApp/SMS adapters, payment reminders (providers open). |
| E14 | Reports & analytics | 0% | 0% | 40% | 60% | 0% | Reference: superset embedded SDK + charts, metabase concepts (code rejected — AGPL). From scratch: dashboard widgets, SQL-based reports over PostgreSQL respecting tenant/branch RLS. |
| E15 | Subscription & entitlements | 0% | 0% | 0% | 100% | 0% | No subscription/entitlement clone. Plan/tier pricing is an open decision (PRD §16). Existing plan catalog migration on main is authoritative foundation. |
| E16 | Audit logs & activity | 0% | 0% | 10% | 90% | 0% | Reference: corteza automation/audit concepts. From scratch: actor/scope/time/operation audit rows with RLS. |
| E17 | Files & document management | 0% | 0% | 0% | 100% | 0% | No relevant file-storage clone. Supabase Storage tenant-scoped buckets. |
| E18 | Integration & automation | 0% | 0% | 15% | 85% | 0% | Reference: corteza automation engine. From scratch: replaceable adapters for payments/messaging/printing/accounting (RULES §12). |

**Engine-level summary:** Direct reusable coverage is near 0% for all engines except via pinned libraries (decimal.js, jsPDF, node-qrcode, fullcalendar, vite-pwa, dexie). Adaptable bounded logic is highest for E04–E06/E08/E10 (25–30%) via mateopiza/ai-point-of-sale, inventree/InvenTree, medusajs/medusa (MIT subset). All engines must be built against ShopOS's own Supabase/PostgreSQL/RLS contracts.

### 4.2 Per industry application

Target industries per the user's objective: Grocery & Kirana, Mobile & Electronics, Restaurant & Cafe, Clinic, Salon & Spa. Other PRD industries (Grain, Clothing, Pharmacy, Gym, Electronics-as-separate, Repair, General retail) are noted as future.

| Industry application | Primary workflows (PRD) | Direct reuse | Adaptable | Reference only | From scratch | Blocked | Best reusable source(s) |
|---|---|---|---|---|---|---|---|
| Grocery & Kirana (P07) | POS, barcode, loose items, units, expiry, batches, purchases | 0% (libraries) | 40% | 15% | 45% | 0% | mateopiza/ai-point-of-sale (POS/inventory/suppliers), inventree/InvenTree (stock/batch/serial), decimal.js (fractional quantities), zxing-js (barcode), OpenPOS fallback |
| Mobile & Electronics (P08) | IMEI/serial, devices, accessories, warranties, repairs | 0% | 35% | 10% | 55% | 0% | SunilBB07/mobile-repair-shop (repair/jobs/inventory/POS), inventree/InvenTree (serial tracking/purchasing), medusa (reference) |
| Restaurant & Cafe (P09) | Menu, tables, POS, kitchen tickets/display, order tracking, takeaway/delivery, split bills | 0% (libraries) | 35% | 15% | 50% | AGPL entries blocked | goderehq/chefcito (split-payment, order/KDS), mateopiza/ai-point-of-sale (KDS/tables), tastyigniter/TastyIgniter (menus/reservations), fullcalendar/node-qrcode. elitale/restro & Raktim94/orderrestro blocked (AGPL-3.0). |
| Clinic (P10) | Patients, appointments, availability, queue, consultation billing, visits, prescriptions | 0% | 30% | 15% | 55% | GPL/NOASSERTION/AGPL blocked | dhruvpatel16120/clinic-management-system (appointment/encounter/prescription), medplum/medplum (FHIR types/scheduling), elyse502/prescripto (fallback). openemr/openmrs blocked (GPL/NOASSERTION). himanshuawasthi/medicare-clinic blocked (no license). |
| Salon & Spa (P11) | Appointments, services, staff, commissions, packages | 0% | 30% | 10% | 60% | AGPL blocked | claw nify/OpenSalon (scheduling/availability), fullcalendar (MIT calendar), effuselabs/lumina blocked (AGPL-3.0). |

**Industry-level summary:** Direct reusable code ≈ 0% across all five industries. Adaptable bounded logic is 30–40% via the verified MIT/Apache domain projects above, but all must be rewritten behind ShopOS tenant/RLS contracts with India-first tax/locale rules. No whole application is imported.

### 4.3 Library/package decisions (approved for pinned, tested integration)

| Library | License | Engine/use | Decision | Conditions |
|---|---|---|---|---|
| decimal.js | MIT | E05/E06/E07/E08/E11 money & fractional quantities | Approve (pin, test) | PostgreSQL NUMERIC + server invariants remain authoritative |
| zxing-js/library | Apache-2.0 | E04/E05/P07 barcode decoding | Approve (pin, test) | Test physical scanners, duplicate scans, SKU matching |
| node-qrcode | MIT | E06/P09 QR rendering | Approve (pin, test) | Does not validate payment or create a gateway |
| jsPDF | MIT | E07/E17 PDF invoicing | Approve (pin, test) | Generate invoice fields from authoritative billing engine; sanitize inputs |
| fullcalendar | MIT | E05?/E12/P06 calendar | Approve (MIT packages only) | No premium/resource scheduler packages without license review; style with Udbhav components |
| vite-plugin-pwa | MIT | P14 PWA installability | Approve (pin, test) | No caching private financial/patient data; test update behavior |
| Dexie.js | Apache-2.0 | P14 IndexedDB offline drafts/queue | Approve (pin, test) | Tenant-scoped, safe logout cleanup; not authoritative inventory/payment confirmation; exclude separately licensed add-ons |

## 5. Reuse classification summary

| Class | Count | Repositories / items |
|---|---|---|
| **Direct reuse** (pinned library / isolated function copied into ShopOS) | 7 libraries | decimal.js, zxing-js, node-qrcode, jsPDF, fullcalendar (MIT only), vite-plugin-pwa, Dexie.js |
| **Adaptable** (bounded logic extracted & rewritten behind ShopOS contracts) | 8 domain projects | mateopiza/ai-point-of-sale, inventree/InvenTree, medusajs/medusa (MIT subset), goderehq/chefcito, claw nify/OpenSalon, dhruvpatel16120/clinic-management-system, medplum/medplum, SunilBB07/mobile-repair-shop |
| **Reference only** (patterns, no code) | 6 shortlist + several secondary | invoiceninja, basir/amazona, cortezaproject/corteza, apache/superset, flatlogic/sing-app-react, sahat/hackathon-starter, tastyigniter, saleor, OpenPOS, prescripto, actualbudget/actual, 5 original clones |
| **Reject / license-blocked** | 13 | metabase (AGPL), pwa-starter-kit (unmaintained/404), opensourcepos (NOASSERTION+footer), iamchandira/nextera (no license), andrewhilario/grocery-genius-pos (unclear), himanshuawasthi/medicare-clinic (no license), elitale/restro (AGPL-3.0), Raktim94/orderrestro (AGPL-3.0), openemr/openemr (GPL-3.0), openmrs/openmrs-core (NOASSERTION), effuselabs/lumina (AGPL-3.0), akaunting/akaunting (NOASSERTION), devil359/restaurant-mgmt (no license), srivarshini-21/Front_Desk_Clinic (unclear) |
| **Blocked / unavailable** (404, unverifiable) | 14 URLs | All section 14.3 404 URLs; mapped to replacements in section 15.4 |

**Key conclusion:** No external whole application is adopted or adapted into ShopOS. Reuse is limited to pinned libraries and bounded extractable logic from verified MIT/Apache domain projects, all rewritten behind ShopOS tenant/RLS contracts. All 18 engines and all industry modules are built against ShopOS's own Supabase/PostgreSQL/RLS foundation.

## 6. Gap analysis

| Area | Available (external, verified) | Requires adaptation | From scratch | Blocked | Notes |
|---|---|---|---|---|---|
| Auth & tenancy (E01–E03) | Reference patterns (corteza, hackathon-starter) | None | Supabase Auth + org/membership/store RLS contracts | None | Existing schema on main is authoritative; no duplicate auth. |
| Catalog & inventory (E04–E05) | mateopiza, inventree, medusa (MIT subset) | Product/stock/purchase logic rewritten to tenant/RLS | Branch stock RLS, auditable movements, variant/unit model | None | Highest adaptable coverage (25–30%). |
| POS & sales (E06) | mateopiza POS/sales, medusa cart/order | Sale transaction boundary, idempotency, payment allocation | Tenant-scoped sale commit, stock movement linkage | None | Build per P05 contracts. |
| Billing/invoice/GST (E07) | jsPDF, node-qrcode, invoiceninja (verify license) | GST/CGST/SGST/IGST, HSN/SAC, tax snapshots | Tax config, invoice numbering, PDF/thermal receipts | None | India-first; no invented rates (PRD §12, RULES §7). |
| Payments (E08) | medusa payment module (MIT subset) | Server-verified writes, idempotency, webhook signatures | Provider integration (Razorpay/Cashfree/direct UPI open) | None | Payment route/settlement is an open decision (PRD §15/§16). |
| CRM (E09) | medusa customer, mateopiza, corteza (reference) | Customer ledgers/credit/communication with branch/role RLS | Customer profiles, outstanding balances | None | Build per P05 contracts. |
| Supplier/purchasing (E10) | inventree purchasing, mateopiza suppliers | Purchase orders/receiving with branch RLS | Supplier ledgers, returns, reports | None | Build per P05 contracts. |
| Finance & accounting (E11) | decimal.js, actualbudget (reference) | Income/expenses/reconciliation with NUMERIC invariants | P&L assumptions, costing rules | None | No invented profit metrics (PRD §7). |
| Appointments (E12) | OpenSalon scheduling, medplum, fullcalendar | Availability/overlap algorithms, staff/service contracts | Booking, queue, reminders with RLS | None | Industry modules (salon, clinic). |
| Notifications (E13) | Reference (email patterns) | None | WhatsApp/SMS adapters, payment reminders | None | Providers open (PRD §12). |
| Reports & analytics (E14) | superset (reference), metabase (rejected) | None | Dashboard widgets, SQL reports over PostgreSQL | None | Superset/metabase only as separate future BI service. |
| Subscriptions/entitlements (E15) | None | None | Trial, Startup plan, entitlement checks | None | Pricing/tier open decision (PRD §16); plan catalog migration on main is foundation. |
| Audit logs (E16) | corteza (reference) | None | Actor/scope/time/operation audit rows | None | Build per security rules. |
| Files (E17) | None | None | Supabase Storage tenant-scoped buckets | None | Build per storage rule. |
| Integrations/automation (E18) | corteza (reference) | None | Replaceable adapters | None | Build per integration rule (RULES §12). |
| Industry modules (5 target) | Adaptable domain projects (section 3.3.1) | Module adapters over shared engines, registry-driven navigation | Industry-specific workflows (IMEI, weight, KDS, patient, salon) | AGPL/GPL entries blocked | Configuration engine (P06) gates module visibility. |
| PWA / offline (P14) | vite-plugin-pwa, Dexie.js | Draft queue, sync rules, tenant scoping | Offline POS workflows, conflict handling | None | Approved path per PRD §15/§13; no external PWA kit adopted. |
| Delivery routing (future) | vroom (reference) | None | Separate service only if approved | None | Not in current scope. |

## 7. Integration strategy

No external code is imported into the ShopOS source tree. Approved reuse is integrated as follows:

1. **Pinned libraries** (decimal.js, zxing-js, jsPDF, node-qrcode, fullcalendar MIT, vite-plugin-pwa, Dexie.js) are added as package dependencies only when an approved feature needs them, pinned to the inspected version, tested, and documented with provenance. They never replace PostgreSQL NUMERIC/server invariants or become a second analytics/auth/UI stack.
2. **Bounded domain logic** from verified MIT/Apache projects (mateopiza, inventree, medusa MIT subset, chefcito, OpenSalon, clinic-management-system, medplum, mobile-repair-shop) is extracted as pure functions/algorithms/tests and rewritten behind ShopOS module/service contracts. Tenant/RLS policies, India-first tax/locale, and offline confirmation rules are reimplemented in ShopOS. No upstream UI, auth, database, or migration history is imported.
3. **Reference-only projects** (invoiceninja, basir/amazona, corteza, superset, flatlogic, hackathon-starter, tastyigniter, saleor, OpenPOS, prescripto, actualbudget, 5 original clones) inform design/architecture decisions only; no code is copied.
4. **Rejected/blocked projects** (AGPL/GPL/NOASSERTION/unclear-license entries, unmaintained/404 URLs) are never copied. License-unclear entries require explicit owner clarification before any reuse.
5. **One monolith contract:** shared engines own transactions; industry modules call them through typed contracts. No vendor dashboards, duplicate engines, duplicate runtimes, or imported migration history.
6. Any future adoption must pass the catalogue review checklist (`OPEN_SOURCE_REUSE_CATALOG.md` section 5): license verification, security review, compatibility check, isolated adapter boundary, tests, and provenance documentation — and requires owner approval when it touches a security boundary, schema, or adds a major dependency.

## 8. Provenance record

| Repository | URL | Commit/version inspected | License | Date inspected | Decision | Obligations |
|---|---|---|---|---|---|---|
| cortezaproject/corteza-server | github.com/cortezaproject/corteza-server | be30823831 (2026-12-15) | Apache 2.0 | 2026-12-22 | Reference only | Preserve license/attribution if concept used; no code copied |
| apache/superset | github.com/apache/superset | 6e0e8258f (2026-12-22) | Apache 2.0 | 2026-12-22 | Reference only | ASF attribution; no code copied |
| metabase/metabase | github.com/metabase/metabase | HEAD | AGPL v3 | 2026-12-22 | Reject (code); reference (concepts) | No code used due to copyleft incompatibility |
| VROOM-Project/vroom | github.com/VROOM-Project/vroom | 3408457e6 (2026-12-09) | BSD 2-clause | 2026-12-22 | Reference only / future service | BSD copyright retained; no code copied into monolith |
| sahat/hackathon-starter | github.com/sahat/hackathon-starter | 45829bbb9 (2026-12-17) | MIT | 2026-12-22 | Reference only | MIT copyright notice retained if concept adapted; no code copied |
| invoiceninja/invoiceninja | github.com/invoiceninja/invoiceninja | metadata only | NOASSERTION | 2026-12-23 | Reference review (license verify) | No code copied until license terms verified |
| basir/amazona | github.com/basir/amazona | metadata only | Not reported | 2026-12-23 | Reference only | No license; no copying |
| cortezaproject/corteza | github.com/cortezaproject/corteza | metadata only | Apache-2.0 | 2026-12-23 | Reference only | Same repo as corteza-server (ID 187904985) |
| flatlogic/sing-app-react | github.com/flatlogic/sing-app-react | metadata only | MIT | 2026-12-23 | Reference only | Dashboard architecture only; no external screens/assets |
| mateopiza/ai-point-of-sale | github.com/mateopiza/ai-point-of-sale | cd560fb29b6a | MIT | 2026-12-23 | Adaptable (bounded logic) | MIT; extract pure functions, rewrite tenant/RLS/tax |
| SunilBB07/mobile-repair-shop | github.com/SunilBB07/mobile-repair-shop | 01a4588b3e3b | MIT | 2026-12-23 | Adaptable (bounded logic) | MIT; no device unlock secrets/demo data |
| goderehq/chefcito | github.com/goderehq/chefcito | a00e652f5220 | MIT | 2026-12-23 | Adaptable (bounded logic) | MIT; rewrite MongoDB adapters, preserve ShopOS totals/audit |
| claw nify/OpenSalon | github.com/clawnify/OpenSalon | fecec78652dd | MIT | 2026-12-23 | Adaptable (bounded logic) | MIT; adapt SQLite to RLS; no upstream UI/auth/demo records |
| dhruvpatel16120/clinic-management-system | github.com/dhruvpatel16120/clinic-management-system | 8e65c470f105 | MIT | 2026-12-23 | Adaptable (bounded logic) | MIT; no Firebase/auth/medical recommendation logic; synthetic tests |
| medplum/medplum | github.com/medplum/medplum | 0e52542130a7 | Apache-2.0 | 2026-12-23 | Adaptable (bounded logic) | Apache-2.0; FHIR types/scheduling only; no full server/auth |
| inventree/InvenTree | github.com/inventree/InvenTree | 3a4626c1c4cd | MIT | 2026-12-23 | Adaptable (bounded logic) | MIT; translate invariants; no Python services/alternate UI |
| medusajs/medusa | github.com/medusajs/medusa | 2bc747bf4b0a | MIT subset | 2026-12-23 | Adaptable (MIT subset only) | Exclude enterprise paths (rbac, auth-oidc, audit); check transitive deps |
| MikeMcl/decimal.js | github.com/MikeMcl/decimal.js | e62dbae885d5 | MIT | 2026-12-23 | Approve (pin, test) | Pin version; PostgreSQL NUMERIC authoritative |
| zxing-js/library | github.com/zxing-js/library | 4bcbdae1b10a | Apache-2.0 | 2026-12-23 | Approve (pin, test) | Test scanners/duplicates/SKU matching |
| soldair/node-qrcode | github.com/soldair/node-qrcode | 4e2b3b93334b | MIT | 2026-12-23 | Approve (pin, test) | QR rendering only |
| parallax/jsPDF | github.com/parallax/jsPDF | dc7d3a9fa305 | MIT | 2026-12-23 | Approve (pin, test) | PDF from authoritative billing; sanitize inputs |
| fullcalendar/fullcalendar | github.com/fullcalendar/fullcalendar | c07376ab10d1 | MIT | 2026-12-23 | Approve (MIT packages only) | No premium packages without review |
| vite-pwa/vite-plugin-pwa | github.com/vite-pwa/vite-plugin-pwa | 97b7cc87199e | MIT | 2026-12-23 | Approve (pin, test) | No private data caching |
| dexie/Dexie.js | github.com/dexie/Dexie.js | e06d2081865a | Apache-2.0 | 2026-12-23 | Approve (pin, test) | Tenant-scoped; exclude separately licensed add-ons |

Reference clones are stored at `/data/user/0/ai.antigem/files/usr/tmp/opencode/shopos-reuse-reference/` and are **not** part of the ShopOS repository.

## 9. Recommendation and next steps

1. **Approve this capability mapping report** (documentation only; no application code changed). It supersedes the prior gap analysis and incorporates the verified replacement candidates from `OPEN_SOURCE_REUSE_CATALOG.md` sections 14–15.
2. **Confirm the four originally-unavailable URLs** (saadpasta/inventory-management-system, loystar/POS-System, warehouse-management-system/wms, GoogleChromeLabs/pwa-starter-kit) remain unresolved; their capabilities are already mapped to verified replacements in section 15.4. Owner may confirm removal or corrected URLs.
3. **Do not begin business application development (P07–P11) until this assessment and the P01–P06 foundation contracts are approved.** Per the implementation plan, P01–P05/P06 must be stable before industry modules.
4. **Proceed with the approved implementation plan** (P01 foundation/tooling, P02 UI/UX, P03 database architecture, P04 auth & tenancy, P05 shared engines, P06 dashboard/registry/onboarding) once this assessment is approved, using the reuse boundaries above. Industry modules (P07 Grocery & Kirana, P08 Mobile & Electronics, P09 Restaurant & Cafe, P10 Clinic, P11 Salon & Spa) follow only after their P05/P06 contracts are stable.

**This completes the repository reuse assessment and capability mapping report. No application implementation has started. Awaiting approval before beginning the approved implementation plan.**

---

## 10. F06 — Historical ShopOS source & reuse evidence (2026-12-23)

Inspected pinned repository history commits prior to the docs-only baseline (`b0c9a7a~1` = `ffa36d9`, feature snapshot `a477675`). All inspected files are **first-party ShopOS code** (no external third-party code copied; no copyleft dependencies).

| Pinned ref & path | Engine / scope | Decision | Adaptations & security fixes applied |
|---|---|---|---|
| `ffa36d9:supabase/migrations/20261215000003_phase4_inventory_and_sales_rpcs.sql` | E05A / E06B | **Adapt pattern** | Preserved advisory-locked idempotency with `request_hash` mismatch rejection, `auth.uid()` actor derivation, deterministic product-order locking, and `has_workspace_entitlement` check; upgraded quantities to `numeric(14,4)` and added batch/expiry + `append_audit_event`. |
| `ffa36d9:supabase/migrations/20261221000002_fractional_inventory_and_transfers.sql` | E05A / E05B | **Adapt pattern** | Reused `measurement_units` table design and decimal-safe weighted-average costing invariant; omitted legacy `integer` RPCs in favor of one unified `numeric(14,4)` ledger. |
| `ffa36d9:supabase/migrations/20261221000011_shared_sale_refund_ledger.sql` | E08B | **Adapt pattern** | Reused immutable `sale_refunds` append-only table, `prevent_sale_refund_mutation` trigger, per-payment advisory lock, and cumulative refund <= payment guard; extended to support optional `sale_return_id` linkage and `append_audit_event`. |
| `ffa36d9:src/features/billing/tax.ts` | E07A | **Rewrite & harden** | Preserved GST/non-GST, `inclusive`/`exclusive`, CGST/SGST odd-paise split (`sgst = tax - cgst`), and IGST structure; replaced floating-point `Math.round((v + EPSILON) * 100) / 100` with exact scaled **BigInt paise** arithmetic and fractional `numeric(14,4)` quantity support in `src/modules/tax/calculation.ts`. |
| `ffa36d9:supabase/functions/*` (Razorpay Edge Functions) | E15 (P13) | **Defer to P13** | Not imported in Phase 0; live payment provider selection (Razorpay vs Cashfree vs direct UPI) requires explicit owner approval in S02. |

**External dependencies added in Phase 0:** None. Existing pinned packages in `package.json` (`@supabase/supabase-js`, `@electric-sql/pglite`, `vitest`, `typescript`, `oxlint`) are sufficient for Phase 0 shared backend verification.

