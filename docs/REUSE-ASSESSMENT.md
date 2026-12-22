# Open-Source Reuse Assessment & Gap Analysis — UDBHAV.AI ShopOS

| Field | Value |
|---|---|
| Product | UDBHAV.AI ShopOS (Universal Business OS) |
| Repository | v0786/ShopOS, branch `main` |
| Status | Documentation-only baseline; 0% accepted implementation progress |
| Assessment date | 22 December 2026 |
| Assessed by | Orchestrator agent (backend/frontend/QA coordination) |
| Reference clones | `/data/user/0/ai.antigem/files/usr/tmp/opencode/shopos-reuse-reference/` (outside ShopOS source tree) |
| Source catalogue | `docs/OPEN_SOURCE_REUSE_CATALOG.md` |

## 1. Purpose and method

This document records the outcome of task F01 ("Evaluate reuse catalog and initialize tooling"). It is the reuse assessment and gap analysis requested by the owner. It:

1. Reads the entire open-source reuse catalogue (all candidates in sections 3 and 4).
2. Clones each useful candidate exactly once into a reference directory **outside** the ShopOS source tree.
3. Analyzes source, architecture, database/API surface, components, features, dependencies, license and security of each clone.
4. Classifies every candidate as **Adopt / Adapt / Integrate as separate service / Reference only / Reject**.
5. Maps reusable functionality against the 18 shared engines (E01-E18), the industry modules and the 16 development workstreams (P01-P16).
6. Estimates reusable feature coverage per engine and per industry application, supported by repository evidence.
7. Produces a gap analysis (available / requires adaptation / from scratch) and an integration strategy.

**No application code was written, no dependency was installed into ShopOS, no untrusted script was executed, no hosted database was modified, and no external project was copied into ShopOS.** Nothing in this document claims an external feature is implemented in ShopOS.

## 2. Scope rule applied

ShopOS is a modular monolith: React 19, TypeScript, Vite, Tailwind CSS, Supabase Auth, PostgreSQL with RLS, Vitest/PGlite. Per `docs/RULES.md` and `docs/ARCHITECTURE.md`, we do not replace the stack, introduce microservices or a second authentication system, and do not import another project's UI or database schema. Reuse is therefore limited to isolated algorithms, components, data-model patterns and integration concepts that can be wrapped behind ShopOS module/service contracts. Candidate platforms written in Go, Python, Clojure, C++ or PHP cannot be linked into the TypeScript/Supabase monolith and are at most reference material or separate services.

## 3. Repositories evaluated

Every catalogue entry was reviewed. Candidates whose domain does not overlap a business OS (LMS/clones, media/streaming clones, ride-hailing clones, real-estate, gaming, email clients, newsletters, portfolio/photo/Figma clones, meme generator, wiki, forum, password manager, 2FA app, TensorFlow examples, recommendation/sentiment tools, travel/map tools, Kepler.gl, CMS, documentation site, chatbot) were rejected at first pass as **domain mismatch / tutorial clone / no business-OS overlap** and were not cloned.

The candidates with genuine domain overlap were cloned once each for deep analysis:

| # | Repository | Catalogue priority | Cloned? | License | Stack | Maintenance signal | Decision |
|---|---|---|---|---|---|---|---|
| 1 | saadpasta/inventory-management-system | P1 (inventory) | **No — 404** | n/a | n/a | URL dead | Unavailable; confirm correct URL or drop |
| 2 | loystar/POS-System | P1 (POS) | **No — 404** | n/a | n/a | URL dead | Unavailable; confirm correct URL or drop |
| 3 | cortezaproject/corteza-server | P1 (CRM) | Yes | Apache 2.0 | Go + TypeScript | Commit 2026-12-15 (active) | Reference only / separate service |
| 4 | warehouse-management-system/wms | P1 (warehouse) | **No — 404** | n/a | n/a | URL dead | Unavailable; confirm correct URL or drop |
| 5 | apache/superset | P1 (analytics/BI) | Yes | Apache 2.0 | Python + TypeScript | Commit 2026-12-22 (active) | Reference only / separate BI service |
| 6 | metabase/metabase | P1 (business intelligence) | Yes | AGPL v3 | Clojure + JS | Active | **Reject for code reuse** (AGPL copyleft); reference only |
| 7 | GoogleChromeLabs/pwa-starter-kit | P1 (PWA/offline) | **No — 404** | n/a | n/a | Upstream (Polymer/pwa-starter-kit) archived Oct 2025, "no longer under development" | Reject (unmaintained); Vite PWA tooling is the approved path |
| 8 | VROOM-Project/vroom | P2 (delivery routing) | Yes | BSD 2-clause | C++20 | Commit 2026-12-09 (active) | Reference only / separate service (future) |
| 9 | sahat/hackathon-starter | P2 (auth reference) | Yes | MIT | Node.js | Commit 2026-12-17 (active) | Reference only (auth patterns); ShopOS uses Supabase Auth |
| 10 | strapi/strapi | P2 (CMS) | No | n/a | n/a | n/a | Not required for current business operations |
| 11 | facebook/docusaurus | P2 (docs site) | No | n/a | n/a | n/a | Separate developer/help site, not a runtime dependency |
| 12 | botpress/botpress | P2 (chatbot) | No | n/a | n/a | n/a | Future optional integration only |

## 4. Deep-analysis findings (cloned repositories)

### 4.1 cortezaproject/corteza-server — CRM / low-code platform
- **License:** Apache 2.0 (permissive, compatible).
- **Stack:** Go backend, TypeScript client (`server/`, `client/web`). Docker-based deployment.
- **Maintenance:** Active — latest commit `be308238` 2026-12-15. Security policy + DISCORD community present.
- **Architecture:** Standalone low-code platform for CRM, business-process and structured-data apps. Multi-organisation, flattened RBAC, privacy/GDPR features, API-centric, automation engine. Contains `server/auth` (OAuth2, SAML, external auth), `server/store`, `system`, `automation`.
- **Reusable elements (reference only):** organisation/tenant model, RBAC role/permission structure, CRM data-model concepts, audit-style automation, multi-tenant isolation concepts.
- **ShopOS mapping:** E01-E03 (auth/tenancy/roles) and E09 (CRM) reference patterns. corteza is a complete platform, not an embeddable library; importing it would create a second authentication system and a second tenant source of truth, violating the non-negotiable rules.
- **Decision:** **Reference only.** Do not adopt code. Use as a pattern reference for E02/E03 organisation-role boundaries and E09 CRM data modelling.
- **Provenance:** cloned 2026-12-22, commit `be30823831ad1e2457867ee23d7e67df237bf261`, Apache 2.0, inspected `server/auth`, `server/store`, README, SECURITY.md.

### 4.2 apache/superset — analytics / BI platform
- **License:** Apache 2.0 (permissive, compatible).
- **Stack:** Python backend (`superset-core`, `superset`), TypeScript frontend (`superset-frontend`), embedded SDK (`superset-embedded-sdk`). Helm/docker deployment.
- **Maintenance:** Active — latest commit `6e0e8258` 2026-12-22. ASF security process, CodeCov, releases.
- **Architecture:** Standalone BI/analytics product: dashboards, charts/visualizations, SQL Lab, datasets, alerts, embedded analytics SDK.
- **Reusable elements (reference only):** embedded analytics SDK, chart/visualization component concepts, dashboard filter semantics, row-level security concepts, data-masking.
- **ShopOS mapping:** E14 (reports and analytics) reference for embedded dashboards and visualizations. Not embeddable wholesale into the monolith; would be a separate BI service if ShopOS ever needs embedded analytics beyond its own PostgreSQL reporting.
- **Decision:** **Reference only.** At most a separate service integration in a future phase (P08/P14), never merged into core.
- **Provenance:** cloned 2026-12-22, commit `6e0e8258f1e525fe7eccc46026c75d5f8d209155`, Apache 2.0, inspected `superset-frontend`, `superset-embedded-sdk`, SECURITY.md.

### 4.3 metabase/metabase — business intelligence
- **License:** **GNU AGPL v3** (`LICENSE-AGPL.txt`), plus `LICENSE-EMBEDDING.txt` and `LICENSE-MCL.txt`.
- **Stack:** Clojure backend, JS frontend. Docker/Cloud deployment.
- **Maintenance:** Active.
- **Architecture:** Standalone BI product with embedding, dashboards, SQL editor, alerts, permissions, multi-tenant ("tenants") embedding.
- **License assessment:** AGPL v3 is a strong copyleft license for network/server software. Incorporating Metabase code into ShopOS would obligate ShopOS to be AGPL-licensed and to disclose source, which is incompatible with ShopOS's intended proprietary SaaS distribution. Per the non-negotiable rule ("Reject incompatible, insecure, unmaintained or improperly licensed code"), Metabase code is **rejected for reuse**.
- **Reusable elements (reference only):** embedding architecture, multi-tenant analytics, dashboard permissions — concepts only, no code.
- **Decision:** **Reject for code reuse (AGPL incompatibility); reference only for concepts.**
- **Provenance:** cloned 2026-12-22, AGPL v3, inspected LICENSE-*, docs/embedding, README, SECURITY.md.

### 4.4 sahat/hackathon-starter — auth boilerplate
- **License:** MIT (permissive, compatible).
- **Stack:** Node.js/Express boilerplate (`app.js`, `controllers/`, `models/`, `config/passport.js`, `config/token-revocation.js`).
- **Maintenance:** Active — latest commit `45829bbb` 2026-12-17. PROD_CHECKLIST.md present.
- **Architecture:** Generic Node.js web-app boilerplate with Passport OAuth strategies (Google, Facebook, etc.), sessions, password reset, WebAuthn, token revocation, AI-agent features.
- **Reusable elements (reference only):** OAuth strategy wiring, password-reset flow, email verification, WebAuthn registration, token revocation patterns.
- **ShopOS mapping:** E01 (authentication) reference only. ShopOS has committed to Supabase Auth (PRD/ARCHITECTURE); adopting this would create a second authentication system and an Express/Node backend conflicting with the Supabase/PostgREST boundary. Not adopted.
- **Decision:** **Reference only.** Do not adopt. Use as a pattern reference for OAuth/password-reset/WebAuthn concepts if Supabase Auth is ever extended.
- **Provenance:** cloned 2026-12-22, commit `45829bbb98dfd3468163cecfcac7712d79a447a5`, MIT, inspected `controllers/`, `models/`, `config/`, package.json, SECURITY.md.

### 4.5 VROOM-Project/vroom — vehicle routing optimization
- **License:** BSD 2-clause (permissive, compatible).
- **Stack:** C++20 standalone engine (`src/algorithms`, `src/routing`, `src/structures`, `main.cpp`). Command-line / library.
- **Maintenance:** Active — latest commit `3408457e` 2026-12-09, maintained by Verso. CHANGELOG, CONTRIBUTING.
- **Architecture:** Solves VRP variants (TSP, CVRP, VRPTW, multi-depot, pickup-and-delivery) with vehicles/jobs. C++20, rapidjson, polyline encoder.
- **Reusable elements (reference only / separate service):** VRP optimisation algorithm; could be exposed as a separate routing service called via API if delivery routing becomes an approved industry capability.
- **ShopOS mapping:** Future delivery routing (not in current PRD scope; P2/future). C++ cannot be linked into the TypeScript monolith; would require a separate service and runtime infrastructure (not currently justified).
- **Decision:** **Reference only / separate service (future).** Not adopted now.
- **Provenance:** cloned 2026-12-22, commit `3408457e6aab65448edfe74ee575255279869401`, BSD 2-clause, inspected `src/`, `include/`, README, AGENTS.md.

## 5. Unavailable repositories (could not clone)

| Repository | Intended capability | Result | Assessment |
|---|---|---|---|
| saadpasta/inventory-management-system | Inventory workflows | `git clone` → 404 "Repository not found" | Cannot verify existence, license, quality or maintenance. Treat as unavailable. Owner to confirm the correct URL or drop the candidate. |
| loystar/POS-System | POS workflows | `git clone` → 404 | Loystar is a commercial Nigerian POS (loystar.co); the catalogue GitHub URL does not exist. Unavailable. |
| warehouse-management-system/wms | Warehouse operations | `git clone` → 404 | No repository matches this org/repo. Unavailable. |
| GoogleChromeLabs/pwa-starter-kit | PWA/offline patterns | `git clone` → 404 | Upstream `Polymer/pwa-starter-kit` is archived (Oct 2025) and explicitly "no longer under development". Reject as unmaintained; ShopOS already targets Vite PWA tooling (PRD §15). |

## 6. First-pass rejections (not cloned — reviewed from catalogue)

The remaining ~48 catalogue entries were reviewed by title/category and rejected at first pass because they do not overlap ShopOS's business-OS domain or are tutorial/clone projects with no reusable business engine:

- Learning management systems: next13-lms-platform, MERN-Stack-Course, student-management-system, quiz-app, freeCodeCamp
- Media/entertainment: netflix-clone, youtube-clone, spotify-clone-client, mini-player, zoom-clone, realworld (Medium), podcast-app
- Transportation/travel: uber-clone, car-rental-system, project_travel_advisor, uber-clone (alex996)
- Real estate: real-estate-app (safak), property-management-system/pms, real-estate-app (machadop1407)
- Gaming: iptv, project_corona_tracker, lila, tic-tac-toe-multiplayer
- Email/messaging: gmail-clone, TryGhost/Ghost, plivo-examples-node
- Creative/design: gatsby-simplefolio, instagram-clone, tldraw/tldraw, Meme_Api
- AI/ML: botpress (covered above), tfjs-examples, NicolasHug/Surprise, vivekn/sentiment
- Maps/location: project_travel_companion, kepler.gl
- Content management: strapi (covered above), Requarks/wiki, reddit-clone-mern-stack, docusaurus (covered above)

None of these provide inventory, POS, billing, GST, appointments, clinic, restaurant, salon, or multi-tenant SaaS engine logic relevant to ShopOS, and several are framework clones/tutorials rather than production libraries.

## 7. Coverage estimates per shared engine (E01-E18)

Estimates are **evidence-based judgements from repository inspection**, not implemented capability. "Direct reuse" means code or module copied/adapted into ShopOS; "Reference value" means patterns/data models usable for design only. ShopOS builds engines from its own Supabase/PostgreSQL contracts, so direct reuse is near zero across the board.

| Engine | Capability | Direct reuse | Adaptable | Reference only | From scratch | Evidence |
|---|---|---|---|---|---|---|
| E01 | Authentication & authorization | 0% | 0% | 30% | 70% | Supabase Auth is the selected system (PRD/ARCH). hackathon-starter (MIT) = OAuth/password-reset/WebAuthn patterns only. corteza (Apache 2.0) = RBAC/org model reference. |
| E02 | Tenant & branch management | 0% | 0% | 20% | 80% | corteza organisation/multi-org model reference. No cloned repo matches ShopOS org/branch/store model. |
| E03 | Employee & role management | 0% | 0% | 20% | 80% | corteza flattened RBAC reference. hackathon-starter role/session patterns reference. |
| E04 | Product & service catalog | 0% | 0% | 10% | 90% | No usable inventory/catalog clone (saadpasta repo dead). corteza structured-data apps = loose reference. |
| E05 | Inventory & stock management | 0% | 0% | 10% | 90% | saadpasta inventory repo dead. WMS repo dead. Reference only from WMS alternatives found via search (not cloned, different stacks). |
| E06 | POS & sales | 0% | 0% | 10% | 90% | loystar/POS-System dead. opensourcepos/opensourcepos (PHP/CodeIgniter) exists but is a different stack; reference only. |
| E07 | Billing, invoices & GST | 0% | 0% | 0% | 100% | No clone handles GST/CGST/SGST/IGST, HSN/SAC, Indian tax rules, or thermal/PDF invoicing. Must be built from scratch (India-first, no invented rates — PRD §12). |
| E08 | Payments, refunds & returns | 0% | 0% | 0% | 100% | Payment route/settlement is an open decision (PRD §15/§16). Razorpay/Cashfree/direct UPI not selected. No clone reused. |
| E09 | Customer relationship management | 0% | 0% | 30% | 70% | corteza CRM concepts/data model = strongest reference. No embeddable CRM library cloned. |
| E10 | Supplier & purchasing | 0% | 0% | 10% | 90% | WMS alternatives (not cloned) = receiving/purchase concepts reference only. |
| E11 | Finance & accounting | 0% | 0% | 0% | 100% | No accounting engine cloned. Must be built from scratch. |
| E12 | Appointments & reservations | 0% | 0% | 0% | 100% | No appointment/scheduling clone in catalogue. |
| E13 | Notifications & communication | 0% | 0% | 5% | 95% | hackathon-starter nodemailer/email patterns = loose reference only. WhatsApp/SMS providers are open decisions. |
| E14 | Reports & analytics | 0% | 0% | 40% | 60% | superset (Apache 2.0) embedded SDK + charts = strongest reference. metabase (AGPL) = concepts only, code rejected. |
| E15 | Subscription & entitlements | 0% | 0% | 0% | 100% | No subscription/entitlement clone. Plan/tier pricing is an open decision. |
| E16 | Audit logs & activity | 0% | 0% | 10% | 90% | corteza automation/audit concepts = loose reference. |
| E17 | Files & document management | 0% | 0% | 0% | 100% | No file-storage clone relevant to Supabase Storage tenant-scoped files. |
| E18 | Integration & automation | 0% | 0% | 15% | 85% | corteza automation engine = reference only. Adapters must be built per ShopOS integration rule (RULES §12). |

**Engine-level summary:** Direct reusable coverage ≈ 0% for all 18 engines. Highest reference value: E01 (30%), E09 (30%), E14 (40%). Every engine must be built from scratch against ShopOS's own Supabase/PostgreSQL/RLS contracts.

## 8. Coverage estimates per industry application

| Industry application | Primary workflows | Direct reuse | Reference only | From scratch | Evidence |
|---|---|---|---|---|---|
| Grocery / Kirana | POS, barcode, loose items, units, expiry, batches, purchases | 0% | 15% | 85% | POS/inventory clones dead or different stack; reference from WMS/opensourcepos concepts. |
| Grain / Multigrain | Weight-based billing, KG/quintal, wholesale/retail, batches | 0% | 10% | 90% | No weight-billing clone found; units/batch concepts from inventory reference only. |
| Mobile shop | IMEI/serial, devices, accessories, warranty, repairs | 0% | 5% | 95% | ShopOS preserves existing mobile-retail workflows; no serial/IMEI clone in catalogue. |
| Salon / Spa | Appointments, services, staff, commissions, packages | 0% | 5% | 95% | No appointment/commission clone in catalogue. |
| Doctor / Clinic | Patients, appointments, availability, queue, prescriptions | 0% | 5% | 95% | corteza structured-data apps = loose patient-record reference; regulatory/consent scope is an open decision (PRD §8.5). |
| Restaurant / Cafe | Menu, tables, POS, kitchen tickets/display, takeaway, delivery | 0% | 10% | 90% | vroom = future delivery-routing reference only; no kitchen-table clone. |

**Industry-level summary:** Direct reusable coverage ≈ 0% for all five industry applications. All industry modules are built from scratch as ShopOS module adapters, with the shared engines providing catalog, inventory, billing and customer foundations.

## 9. Overall reuse classification

| Class | Count | Repositories |
|---|---|---|
| Adopt (copy/adapt into ShopOS) | 0 | — |
| Integrate as separate service | 0 (not now) | superset, metabase (concept), vroom (future) — future-phase decisions only |
| Reference only (patterns, no code) | 5 | corteza-server, superset, metabase (concepts), hackathon-starter, vroom |
| Reject | 4 | metabase (AGPL code), pwa-starter-kit (unmaintained/archived), + 3 dead URLs unavailable for verification |

**Key conclusion:** No external repository can be adopted or adapted into ShopOS without violating at least one non-negotiable rule (stack mismatch, second auth system, second tenant source of truth, AGPL copyleft, unmaintained/dead URL, GST/India-first gap). All 18 engines and all industry modules are built from scratch against ShopOS contracts. Reuse value is limited to design patterns, algorithms and architecture references.

## 10. Gap analysis

| Area | Available (external) | Requires adaptation | From scratch | Notes |
|---|---|---|---|---|
| Auth & tenancy (E01-E03) | Reference patterns (corteza, hackathon-starter) | None | Supabase Auth + org/membership/store RLS contracts | Supabase Auth already selected; no duplicate auth. |
| Catalog & inventory (E04-E05) | None usable (source repos dead/different stack) | None | Products, variants, units, branch stock, movements, RLS | Build per P05 contracts. |
| POS & sales (E06) | Reference only (dead POS repo; opensourcepos different stack) | None | POS flow, cart, line items, payment allocation | Build per P05 contracts. |
| Billing/invoice/GST (E07) | None (no GST-capable clone) | None | Tax config, CGST/SGST/IGST, HSN/SAC, invoice numbering, PDF/thermal | India-first; no invented rates (PRD §12, RULES §7). |
| Payments (E08) | None (provider route open) | None | Server-verified payment writes, idempotency, webhook signatures | Open decision: Razorpay/Cashfree/direct UPI (PRD §15/§16). |
| CRM (E09) | Reference (corteza) | None | Customers, ledgers, credit, communication history | Build per P05 contracts. |
| Supplier/purchasing (E10) | Reference (WMS concepts) | None | Suppliers, purchase orders, receiving, ledgers | Build per P05 contracts. |
| Finance & accounting (E11) | None | None | Income, expenses, reconciliation, P&L assumptions | Build per P05 contracts. |
| Appointments (E12) | None | None | Appointments, availability, queue, staff assignment | Industry modules (salon, clinic). |
| Notifications (E13) | Reference (email patterns) | None | WhatsApp/SMS adapters, payment reminders | Providers open (PRD §12). |
| Reports & analytics (E14) | Reference (superset, metabase concepts) | None | Dashboard widgets, SQL-based reports over PostgreSQL | Superset/metabase only as separate future BI service. |
| Subscriptions/entitlements (E15) | None | None | Trial, Startup plan, entitlement checks | Pricing/tier is open decision (PRD §16). |
| Audit logs (E16) | Reference (corteza) | None | Actor/scope/time/operation audit rows | Build per security rules. |
| Files (E17) | None | None | Supabase Storage tenant-scoped buckets | Build per storage rule. |
| Integrations/automation (E18) | Reference (corteza automation) | None | Replaceable adapters for payments/messaging/printing/accounting | Build per integration rule (RULES §12). |
| Industry modules (grocery, grain, mobile, salon, clinic, restaurant) | None usable | None | Module adapters over shared engines, registry-driven navigation | Configuration engine (P06) gates module visibility. |
| PWA / offline (P14) | Reference only (pwa-starter-kit unmaintained) | None | Vite PWA tooling, IndexedDB/Dexie draft queue, sync conflicts | Approved path per PRD §15/§13; no external PWA kit adopted. |
| Delivery routing (future) | Reference (vroom) | None | Separate service only if approved | Not in current scope. |

## 11. Integration strategy

No external code is imported into the ShopOS source tree. Reuse is confined to:

1. **Patterns only** — corteza organisation/RBAC and CRM data-model concepts inform E02/E03/E09 design; superset embedded-dashboard and chart concepts inform E14 design; hackathon-starter OAuth/password-reset/WebAuthn concepts inform E01 extension discussions; vroom VRP algorithm informs any future delivery-routing service (separate service, not monolith code).
2. **Separate services only** — superset/metabase (BI) and vroom (routing) would run outside ShopOS and be called through adapters if and when a product requirement and owner approval exist. Metabase code itself is rejected (AGPL).
3. **No UI import** — ShopOS keeps its own Tailwind design system and components; upstream screens are never imported (catalogue rule 2, RULES §10).
4. **No schema import** — ShopOS keeps its own organisations/memberships/stores foundation and additive migrations; no external database schema is adopted (RULES §6, ARCHITECTURE §5).
5. **No auth replacement** — Supabase Auth remains the single authentication system (catalogue rule 8, RULES §2).

Any future adoption of a reference pattern must pass the catalogue review checklist (section 5 of OPEN_SOURCE_REUSE_CATALOG.md): license verification, security review, compatibility check, isolated adapter boundary, tests, and documentation of provenance — and requires owner approval when it touches a security boundary, schema, or adds a major dependency.

## 12. Provenance record

| Repository | URL | Commit inspected | License | Date inspected | Decision | Obligations |
|---|---|---|---|---|---|---|
| corteza-server | github.com/cortezaproject/corteza-server | be30823831 (2026-12-15) | Apache 2.0 | 2026-12-22 | Reference only | Preserve license/attribution if any concept is used; no code copied |
| superset | github.com/apache/superset | 6e0e8258f (2026-12-22) | Apache 2.0 | 2026-12-22 | Reference only | ASF attribution; no code copied |
| metabase | github.com/metabase/metabase | HEAD (depth-1 clone) | AGPL v3 | 2026-12-22 | Reject (code); reference (concepts) | No code used due to copyleft incompatibility |
| hackathon-starter | github.com/sahat/hackathon-starter | 45829bbb9 (2026-12-17) | MIT | 2026-12-22 | Reference only | MIT copyright notice retained if any concept adapted; no code copied |
| vroom | github.com/VROOM-Project/vroom | 3408457e6 (2026-12-09) | BSD 2-clause | 2026-12-22 | Reference only / future service | BSD copyright retained; no code copied into monolith |
| inventory-management-system | github.com/saadpasta/inventory-management-system | — (404) | — | 2026-12-22 | Unavailable | Cannot verify; owner to confirm URL or drop |
| POS-System | github.com/loystar/POS-System | — (404) | — | 2026-12-22 | Unavailable | Cannot verify; Loystar is commercial; owner to confirm URL or drop |
| wms | github.com/warehouse-management-system/wms | — (404) | — | 2026-12-22 | Unavailable | Cannot verify; owner to confirm URL or drop |
| pwa-starter-kit | github.com/GoogleChromeLabs/pwa-starter-kit | — (404) | — | 2026-12-22 | Reject (unmaintained) | Upstream Polymer/pwa-starter-kit archived Oct 2025 |

Reference clones are stored at `/data/user/0/ai.antigem/files/usr/tmp/opencode/shopos-reuse-reference/` and are **not** part of the ShopOS repository.

## 13. Recommendation and next steps

1. Approve this reuse assessment and gap analysis (no code changes to ShopOS beyond this documentation).
2. Record the four dead/unstable catalogue URLs for owner decision: confirm correct URLs or remove them from OPEN_SOURCE_REUSE_CATALOG.md.
3. Proceed to implementation workstreams P01-P05 using ShopOS's own contracts; all 18 engines and industry modules are built from scratch, guided by the reference patterns above.
4. Revisit superset/metabase/vroom only if a future BI or delivery-routing requirement is approved and owner signs off on a separate-service integration.

**This completes the reuse assessment. No application implementation has started. Awaiting owner approval before beginning application implementation.**
