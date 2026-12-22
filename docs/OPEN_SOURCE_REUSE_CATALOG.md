# Open-Source Repository Reuse Catalog

| Field | Value |
|---|---|
| Product | UDBHAV.AI — ShopOS |
| Status | Candidate research backlog; initial assessment completed; 30-repository shortlist availability checked; source/license review pending; no external repository is approved or integrated yet |
| Branch updated | `main` |
| Purpose | Evaluate selected public repositories as implementation references, reusable components, or optional integrations |

## 1. Objective

Use proven open-source work to accelerate ShopOS without rebuilding working features. Repositories in this catalog were supplied by the product owner in reference screenshots. Their presence here means **candidate for evaluation only**. It does not mean the project has been cloned, audited, tested, licensed for our use, or integrated.

The goal is to reuse useful domain logic, algorithms, libraries, and isolated components where technically and legally appropriate. ShopOS remains one coherent product with its own architecture, database model, security model, workflows, and visual identity.

## 2. Non-negotiable integration rules

1. **Our product owns the experience.** Keep the existing ShopOS UI/UX, design tokens, navigation, responsive behavior, accessibility, and interaction patterns. Do not import another project's screens or visual design as the product design.
2. **Inspect before adopting.** Check repository activity, maintainers, release history, open issues, dependency health, framework/runtime compatibility, tests, security posture, architecture, and actual code quality.
3. **Check the license first.** Record the exact license and obligations for the repository and any bundled assets/dependencies. Do not copy code until the license is verified and compatible with our intended distribution and SaaS use. Escalate unclear, missing, or restrictive licensing; do not assume public GitHub means unrestricted reuse.
4. **No blind merges.** Do not merge whole repositories, overwrite ShopOS files, or replace our stack to accommodate a candidate. Prefer a small isolated adapter, package, or clearly bounded module.
5. **Preserve the modular monolith.** Keep the current React + TypeScript + Vite + Tailwind + Supabase/PostgreSQL foundation unless an approved architecture decision explicitly changes it. Do not introduce microservices just because a source project uses them.
6. **Preserve tenant and branch security.** All tenant-owned data must follow our organization/branch model, trusted authorization, PostgreSQL constraints, and RLS. Never trust client-supplied tenant IDs or roles.
7. **Preserve business correctness.** Shared engines remain authoritative for products, customers, inventory, billing, sales, returns, payments, tax, and audit history. Avoid duplicate sources of truth and duplicate business calculations.
8. **Use additive changes.** Prefer backward-compatible code changes and additive migrations. Never delete or rewrite existing ShopOS data/schema to fit an external project.
9. **Prove the integration.** Add unit/integration/security tests, run the repository checks, and document what was reused, adapted, rejected, and why.
10. **Keep provenance.** Record upstream URL, commit/tag/version, license, date inspected, files or concepts reused, local modifications, and update/attribution obligations.

## 3. Highest-priority candidates for ShopOS

These candidates appear closest to our current product needs. This is a preliminary relevance ranking from the project names and links in the supplied screenshots, not a code-quality or security verdict.

| Priority | ShopOS capability | Candidate repository | Intended investigation |
|---|---|---|---|
| P1 | Inventory workflows | https://github.com/saadpasta/inventory-management-system | Inspect stock, product, adjustment, and inventory workflow patterns; map to our existing inventory engine before considering reuse. |
| P1 | POS workflows | https://github.com/loystar/POS-System | Inspect cart, checkout, receipt, and POS workflow patterns; do not replace existing sales/payment logic. |
| P1 | CRM/customer operations | https://github.com/cortezaproject/corteza-server | Evaluate CRM concepts, data model, and integration boundaries. It may be a large standalone platform rather than reusable application code. |
| P1 | Warehouse operations | https://github.com/warehouse-management-system/wms | Inspect receiving, put-away, picking, dispatch, and stock-location concepts; verify repository identity and maturity. |
| P1 | Analytics/visualization | https://github.com/apache/superset | Evaluate as an optional analytics product/integration, not something to embed wholesale in the core application. |
| P1 | Business intelligence | https://github.com/metabase/metabase | Evaluate embedded analytics or a separate BI integration; review licensing and deployment/security implications. |
| P1 | PWA/mobile foundation | https://github.com/GoogleChromeLabs/pwa-starter-kit | Inspect installability, caching, and offline patterns; adapt only what fits our Vite application. |
| P2 | Delivery route optimization | https://github.com/VROOM-Project/vroom | Evaluate as an optional routing engine for delivery businesses; isolate as an integration and assess hosting/runtime needs. |
| P2 | Authentication reference | https://github.com/sahat/hackathon-starter | Use only for general auth/security patterns if relevant. Do not replace Supabase Auth or copy an incompatible auth stack. |
| P2 | CMS/content services | https://github.com/strapi/strapi | Consider only if ShopOS later needs a separate content-management service; not required for current business operations. |
| P2 | Documentation site | https://github.com/facebook/docusaurus | Consider for a separate developer/help documentation site; not a runtime dependency of ShopOS. |
| P2 | Chatbot platform | https://github.com/botpress/botpress | Evaluate only for a future optional customer-support/automation integration; not part of the transactional core. |
| P3 | Map visualization | https://github.com/uber/kepler.gl | Optional map/report visualization reference if a real location analytics requirement appears. |
| P3 | Analytics library | https://github.com/keen/keen-js | Compare with existing reporting needs; avoid adding a second analytics stack without a concrete requirement. |

### Priority interpretation

- **P1:** Inspect first because the domain overlaps with ShopOS. Reuse is still conditional.
- **P2:** Useful for a future capability or separate service; do not block current core work.
- **P3:** Keep as a reference until a clear product requirement exists.

## 4. Full candidate list from supplied screenshots

### Learning management systems

| Project | Repository |
|---|---|
| LMS Platform (Udemy Clone) | https://github.com/antonioerdeljac/next13-lms-platform |
| Online Course Platform | https://github.com/PacktPublishing/MERN-Stack-Course |
| Student Portal System | https://github.com/mkkhedawat/student-management-system |
| Quiz Application | https://github.com/safak/youtube/tree/quiz-app |
| Code Learning Platform | https://github.com/freeCodeCamp/freeCodeCamp |

### Media and entertainment

| Project | Repository |
|---|---|
| Netflix Clone | https://github.com/karlhadwen/netflix-clone |
| YouTube Clone | https://github.com/manikandanraji/youtube-clone |
| Spotify Clone | https://github.com/JL978/spotify-clone-client |
| Music Streaming App | https://github.com/muhammederdem/mini-player |
| Video Conferencing App (Zoom Clone) | https://github.com/CleverProgrammers/zoom-clone |
| Blog Platform (Medium Clone) | https://github.com/gothinkster/realworld |
| Podcast Platform | https://github.com/johndoe/podcast-app |

### Transportation and travel

| Project | Repository |
|---|---|
| Uber Clone | https://github.com/CleverProgrammers/uber-clone |
| Car Rental System | https://github.com/zeeshanhani/car-rental-system |
| Travel Planner App | https://github.com/adrianhajdin/project_travel_advisor |
| Ride Sharing App | https://github.com/alex996/uber-clone |

### Real estate

| Project | Repository |
|---|---|
| Real Estate Listing Platform | https://github.com/safak/youtube/tree/real-estate-app |
| Property Management System | https://github.com/property-management-system/pms |
| House Rental Platform | https://github.com/machadop1407/real-estate-app |

### Gaming and entertainment

| Project | Repository |
|---|---|
| Gaming Platform | https://github.com/iptv-org/iptv |
| Quiz Game Multiplayer | https://github.com/adrianhajdin/project_corona_tracker |
| Chess Game Online | https://github.com/lichess-org/lila |
| Tic-Tac-Toe Multiplayer | https://github.com/coding-garden/tic-tac-toe-multiplayer |

### Email and messaging

| Project | Repository |
|---|---|
| Email Client (Gmail Clone) | https://github.com/CleverProgrammers/gmail-clone |
| Newsletter Platform | https://github.com/TryGhost/Ghost |
| SMS Marketing Platform | https://github.com/plivo/plivo-examples-node |

### Inventory and CRM

| Project | Repository |
|---|---|
| Inventory Management System | https://github.com/saadpasta/inventory-management-system |
| CRM Application | https://github.com/cortezaproject/corteza-server |
| Warehouse Management | https://github.com/warehouse-management-system/wms |
| Point of Sale (POS) System | https://github.com/loystar/POS-System |

### Mobile-first applications

| Project | Repository |
|---|---|
| Progressive Web App (PWA) Store | https://github.com/GoogleChromeLabs/pwa-starter-kit |
| Weather Application | https://github.com/adrianhajdin/project_weather_app |
| News Aggregator | https://github.com/machadop1407/News-App-Full-Stack |
| Job Board Platform | https://github.com/safak/youtube/tree/job-board |

### Creative and design

| Project | Repository |
|---|---|
| Portfolio Builder | https://github.com/cobidev/gatsby-simplefolio |
| Photo Sharing Platform (Instagram Clone) | https://github.com/safak/youtube/tree/instagram-clone |
| Design Collaboration Tool (Figma Clone) | https://github.com/tldraw/tldraw |
| Meme Generator | https://github.com/R313nt13ss/Meme_Api |

### Analytics and dashboards

| Project | Repository |
|---|---|
| Admin Dashboard | https://github.com/flatlogic/sing-app-react |
| Analytics Platform | https://github.com/keen/keen-js |
| Data Visualization Dashboard | https://github.com/apache/superset |
| Business Intelligence Tool | https://github.com/metabase/metabase |

### Authentication and security

| Project | Repository |
|---|---|
| Authentication System (OAuth) | https://github.com/sahat/hackathon-starter |
| Password Manager | https://github.com/bitwarden/server |
| Two-Factor Authentication System | https://github.com/google/google-authenticator |

### AI and machine learning

| Project | Repository |
|---|---|
| Chatbot Platform | https://github.com/botpress/botpress |
| Image Recognition App | https://github.com/tensorflow/tfjs-examples |
| Recommendation System | https://github.com/NicolasHug/Surprise |
| Sentiment Analysis Tool | https://github.com/vivekn/sentiment |

### Maps and location

| Project | Repository |
|---|---|
| Location-Based Service | https://github.com/adrianhajdin/project_travel_companion |
| Map Visualization Tool | https://github.com/uber/kepler.gl |
| Delivery Route Optimizer | https://github.com/VROOM-Project/vroom |

### Content management

| Project | Repository |
|---|---|
| CMS Platform (WordPress Alternative) | https://github.com/strapi/strapi |
| Wiki System | https://github.com/Requarks/wiki |
| Forum Platform (Reddit Clone) | https://github.com/levblanc/reddit-clone-mern-stack |
| Documentation Platform | https://github.com/facebook/docusaurus |

## 5. Candidate evaluation checklist

For every candidate, create a short review record before any code is copied or dependency is added:

- [ ] Confirm the repository exists and the URL points to the intended project.
- [ ] Inspect README, source tree, package manifests, architecture, and setup instructions.
- [ ] Record latest meaningful commit/release and maintenance signals.
- [ ] Identify language, framework, runtime, database, and deployment requirements.
- [ ] Verify the repository license and relevant dependency/asset licenses.
- [ ] Review dependency vulnerabilities and security-sensitive code paths.
- [ ] Run the project locally in an isolated environment where feasible.
- [ ] Identify exactly which package, algorithm, component, or workflow is reusable.
- [ ] Map it to an existing ShopOS module and identify duplicate functionality.
- [ ] Define tenant/branch isolation, authorization, audit, and data migration impact.
- [ ] Estimate maintenance burden and upstream update strategy.
- [ ] Make an explicit decision: Adopt, Adapt, Integrate as a separate service, Reference only, or Reject.

No candidate is approved until this review is recorded.

## 6. Required integration workflow for the coding agent

For each approved candidate:

1. Read `AGENTS.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/RULES.md`, `docs/design.md`, and the relevant implementation/database/security documentation.
2. Inspect the current ShopOS module and tests. Identify what already exists so no duplicate engine is created.
3. Review the upstream repository in a separate temporary workspace or isolated branch. Never copy files directly into the working tree before inspection.
4. Produce a brief assessment: purpose, license, relevant files, compatibility, risks, proposed reuse boundary, and rejection reasons for anything unsuitable.
5. Wait for explicit approval if licensing is unclear, a new service/major dependency is required, an existing schema or architecture must change, or a security boundary is affected.
6. Implement the smallest useful adaptation behind existing ShopOS module/service contracts.
7. Keep all UI aligned with the ShopOS design system. Rebuild the presentation layer using our components rather than importing upstream screens.
8. Add tests for normal behavior, edge cases, tenant isolation, branch permissions, retries/idempotency, and financial/inventory invariants as applicable.
9. Run `typecheck`, `lint`, `test`, and `build` using the repository's actual scripts. Report exact results; do not claim checks that were not run.
10. Update implementation status, architecture decisions, provenance, and this catalog. Commit only the scoped change.

## 7. Initial evaluation order

1. Inventory candidate — compare against the existing inventory engine; likely reuse is limited to workflow patterns or isolated utilities.
2. POS candidate — compare against existing sales, returns, payment allocation, and billing before considering any checkout component.
3. Warehouse candidate — determine whether warehouse/location management is a new shared capability or an extension of inventory.
4. CRM candidate — inspect whether it can be integrated cleanly or is better treated as a separate product/service.
5. PWA candidate — extract only compatible installability/offline patterns for the current Vite application.
6. BI/analytics candidates — choose at most one direction after defining reporting and embedded analytics requirements.
7. VROOM — evaluate only when delivery routing becomes an approved industry capability.

This order is a review queue, not permission to begin wholesale integration.

## 8. Current implementation boundary

As of 2026-12-23, `main` is a documentation-only fresh-start baseline with 0% accepted implementation progress (see `docs/FAST-CONTEXT.md` and `docs/implementation-plan.md`). Historical code is available in Git history for reviewed reuse; do not assume it is present on `main`. The target remains a modular monolith with shared business engines and industry-specific modules, unified UI/UX, React/TypeScript/Vite/Tailwind, Supabase/PostgreSQL, RLS, and organization/branch boundaries. Inspect the current baseline and relevant historical modules before deciding what to reuse.

**Do not:** replace the application with a clone, merge multiple standalone platforms into one runtime, install all candidates, import their UI, change the database to match an upstream schema, or mark a repository as integrated merely because it appears in this catalog.

## 9. Scope note

The supplied screenshots show selected entries numbered 14–25 and 53–96. Entries 1–13 and 26–52 were not present in the supplied images and are intentionally not inferred or invented here.

## 10. Evaluation results and reuse decisions

All candidates in the initial catalogue batch were reviewed historically; this does not cover the new intake in section 14. Candidates outside the business-OS domain (LMS/clones, media/streaming clones, ride-hailing, real-estate, gaming, email, portfolio/photo/Figma clones, meme generator, wiki, forum, password manager, 2FA, TensorFlow examples, recommendation/sentiment tools, travel/map tools, Kepler.gl, CMS, documentation site, chatbot) were rejected at first pass as domain mismatch / tutorial clone / no business-OS overlap and were not cloned.

Candidates with domain overlap were cloned once each into a reference directory **outside** the ShopOS source tree (`/data/user/0/ai.antigem/files/usr/tmp/opencode/shopos-reuse-reference/`) and analyzed for source, architecture, schema/API surface, components, features, dependencies, license and security:

| Repository | Catalogue priority | Cloned? | License | Stack | Decision | Basis |
|---|---|---|---|---|---|---|
| cortezaproject/corteza-server | P1 (CRM) | Yes | Apache 2.0 | Go + TypeScript | Reference only / separate service | Standalone low-code platform; second tenant/auth source if imported |
| apache/superset | P1 (analytics/BI) | Yes | Apache 2.0 | Python + TypeScript | Reference only / separate service | Standalone BI product with embedded SDK |
| metabase/metabase | P1 (business intelligence) | Yes | AGPL v3 | Clojure + JS | **Reject for code reuse**; reference only | AGPL copyleft incompatible with ShopOS SaaS |
| VROOM-Project/vroom | P2 (delivery routing) | Yes | BSD 2-clause | C++20 | Reference only / future service | C++ engine; separate service only if routing is approved |
| sahat/hackathon-starter | P2 (auth reference) | Yes | MIT | Node.js | Reference only | ShopOS uses Supabase Auth; no duplicate auth system |
| saadpasta/inventory-management-system | P1 (inventory) | **No — 404** | — | — | Unavailable | Repository not found at catalogue URL |
| loystar/POS-System | P1 (POS) | **No — 404** | — | — | Unavailable | Repository not found at catalogue URL |
| warehouse-management-system/wms | P1 (warehouse) | **No — 404** | — | — | Unavailable | Repository not found at catalogue URL |
| GoogleChromeLabs/pwa-starter-kit | P1 (PWA/offline) | **No — 404** | — | — | Reject (unmaintained) | Upstream archived Oct 2025, "no longer under development" |
| strapi/strapi | P2 (CMS) | No | — | — | Not required | Not needed for current business operations |
| facebook/docusaurus | P2 (docs site) | No | — | — | Separate site | Not a runtime dependency |
| botpress/botpress | P2 (chatbot) | No | — | — | Future only | Not part of transactional core |

**No candidate was adopted or adapted into ShopOS.** Every rejection is consistent with the non-negotiable integration rules (section 2): no second authentication system, no second tenant source of truth, no stack replacement, no AGPL/copyleft code, no unmaintained or unverifiable code, and no import of external UI or database schemas.

Full per-repository evidence, engine/industry coverage estimates, gap analysis, integration strategy and the provenance record are in `docs/REUSE-ASSESSMENT.md`.

## 11. Dead or unavailable catalogue URLs

The following four URLs in the initial catalogue evaluation returned `404 Repository not found` on clone and could not be verified. The owner should confirm the correct repository URL or remove each candidate:

- https://github.com/saadpasta/inventory-management-system (P1 inventory)
- https://github.com/loystar/POS-System (P1 POS)
- https://github.com/warehouse-management-system/wms (P1 warehouse)
- https://github.com/GoogleChromeLabs/pwa-starter-kit (P1 PWA/offline; upstream `Polymer/pwa-starter-kit` archived Oct 2025, unmaintained)

## 12. Coverage estimates (summary)

Direct reusable code coverage is approximately **0%** across all 18 shared engines (E01-E18) and all five industry applications, because ShopOS builds every engine against its own Supabase/PostgreSQL/RLS contracts and no clone shares that stack. Reference value is highest for E01 auth patterns (~30%), E09 CRM concepts (~30%) and E14 analytics/embedded dashboards (~40%). See `docs/REUSE-ASSESSMENT.md` sections 7-8 for the full per-engine and per-industry coverage tables.

## 13. Integration strategy

No external code is imported into ShopOS. Reuse is limited to (a) design/architecture patterns (corteza org/RBAC/CRM, superset dashboards, hackathon-starter auth flows, vroom routing algorithm) and (b) optional separate services (superset/metabase BI, vroom routing) only under a future approved requirement and owner approval. ShopOS keeps Supabase Auth, its own organisations/memberships/stores schema, additive migrations, its Tailwind design system, and additive, backward-compatible changes only. Any future adoption must pass the catalogue review checklist (section 5) and requires owner approval when it touches a security boundary, schema, or adds a major dependency.

## 14. Verified ShopOS shortlist — 2026-12-23

Source: product-owner screenshot discussion and subsequent 30-repository shortlist. GitHub repository metadata was rechecked for **all 30 unique exact owner/repository URLs** on 2026-12-23. Two old URLs returned permanent redirects; the canonical repository names were resolved by matching GitHub repository IDs and rechecking their metadata. Availability is not code quality, maintenance, license compatibility, or integration approval. GitHub's reported license identifiers are metadata only and require actual license-file review.

| Result | Count |
|---|---:|
| URLs checked | 30 |
| Resolved public, not archived | 15 |
| Resolved public, archived | 1 |
| Unresolved (GitHub API 404) | 14 |
| Recommended reference shortlist | 6 |
| Available but deferred, rejected for direct reuse, or archived | 10 |
| Newly approved for code reuse / integrated | 0 |

The 14 unavailable URLs are quarantined below and must not be cloned or counted as implementation coverage. This section is authoritative for current availability and active shortlist eligibility for these 30 entries; prior catalogue entries, rejection decisions and clone evidence in sections 3–13 remain historical records. The broader catalogue outside these 30 was not rechecked.

### 14.1 Verified shortlist — relevant references for ShopOS

Only these six candidates from the 30 are recommended for current scoped reference review. Existing catalogue verdicts are retained; no source code was newly reviewed by this availability pass. None is approved for direct copying or installation.

| Verified repository | Canonical workstream / engine | GitHub license metadata | Availability | Reuse decision |
|---|---|---|---|---|
| [invoiceninja/invoiceninja](https://github.com/invoiceninja/invoiceninja) | P05 · E07/E08 | Not identified (`NOASSERTION`) | Public; not archived | Reference review: invoice/quote/payment logic; upstream is source-available and license terms must be verified before any reuse. |
| [basir/amazona](https://github.com/basir/amazona) | P05 · E04/E06 | Not reported | Public; not archived | Reference review: catalog/cart/order concepts only; MERN tutorial, no reported license. |
| [cortezaproject/corteza](https://github.com/cortezaproject/corteza) (formerly `cortezaproject/corteza-server`) | P05 · E09 | Apache-2.0 | Public; not archived | Retain prior CRM/tenant workflow reference verdict; standalone Go + TypeScript platform, no second tenant or auth system. |
| [apache/superset](https://github.com/apache/superset) | P05 · E14 | Apache-2.0 | Public; not archived | Retain prior analytics reference / optional separate service verdict; do not import wholesale. |
| [flatlogic/sing-app-react](https://github.com/flatlogic/sing-app-react) | P06 | MIT | Public; not archived | Dashboard architecture reference only; preserve Udbhav design; no external screens or assets. |
| [sahat/hackathon-starter](https://github.com/sahat/hackathon-starter) | P04 · E01 | MIT | Public; not archived | Retain prior auth-pattern reference verdict; do not replace Supabase Auth. |

### 14.2 Available but not shortlisted for current core work

| Verified repository | Canonical workstream / engine | GitHub license metadata | Availability | Reuse decision |
|---|---|---|---|---|
| [adrianhajdin/project_chat_application](https://github.com/adrianhajdin/project_chat_application) | P05 · E13 | Not reported | Public; not archived | Optional chat-pattern reference only; tutorial and no reported license; not core. |
| [metabase/metabase](https://github.com/metabase/metabase) | P05 · E14 | Not identified (`NOASSERTION`) | Public; not archived | Prior verdict: reject direct code reuse; alternative BI reference only; no duplicate analytics stack. |
| [keen/keen-js](https://github.com/keen/keen-js) | P05 · E14 | MIT | Public; not archived | Deferred: optional event analytics SDK; avoid second analytics stack. |
| [google/google-authenticator](https://github.com/google/google-authenticator) | P04 · E01 | Apache-2.0 | Archived | Archived; exclude from active reuse queue; preserve Supabase Auth. |
| [botpress/botpress](https://github.com/botpress/botpress) | P14 · E18 | MIT | Public; not archived | Deferred: optional AI/automation service only, not transactional core. |
| [NicolasHug/Surprise](https://github.com/NicolasHug/Surprise) | P14 · E18 | BSD-3-Clause | Public; not archived | Prior rejection from core scope; optional recommendation research only if later approved. |
| [vivekn/sentiment](https://github.com/vivekn/sentiment) | P14 · E18 | BSD-2-Clause | Public; not archived | Prior rejection from core scope; optional feedback research only if later approved. |
| [plivo/plivo-examples-node](https://github.com/plivo/plivo-examples-node) | P05 · E13 | Not reported | Public; not archived | Deferred: optional SMS adapter examples; verify license before copying. |
| [VROOM-Project/vroom](https://github.com/VROOM-Project/vroom) | P14 · E18 | BSD-2-Clause | Public; not archived | Retain prior reference / future separate service verdict, only if delivery routing approved. |
| [meta/docusaurus](https://github.com/meta/docusaurus) (formerly `facebook/docusaurus`) | P01 | MIT | Public; not archived | Deferred standalone documentation site; not a runtime dependency. |

### 14.3 Unavailable or unresolved — excluded from clone queue

These exact URLs returned HTTP 404 on this pass. This does not establish whether a repository was deleted, renamed, private, or entered incorrectly. Require a corrected publicly accessible URL and a separate verification before reinstatement; do not silently substitute unrelated repositories.

| Original candidate URL | Canonical workstream / engine | Proposed capability | Result |
|---|---|---|---|
| https://github.com/machadop1407/Expense-Tracker-Fullstack | P05 · E11 | Expense recording/reporting | HTTP 404; excluded |
| https://github.com/6pm-tech/multi-vendor-ecommerce | P05 · E10 | Supplier/vendor workflows; marketplace features out of scope unless approved | HTTP 404; excluded |
| https://github.com/shakyShane/grocery-app | P07 | Grocery catalog and ordering | HTTP 404; excluded |
| https://github.com/shakyShane/foodordering-mernstack | P09 | Food order and fulfillment workflows | HTTP 404; excluded |
| https://github.com/ipenywis/restaurant-webapp | P09 | Menus and ordering workflows | HTTP 404; excluded |
| https://github.com/machadop1407/recipe-site | P09 | Recipe/ingredient model reference | HTTP 404; excluded |
| https://github.com/shubhammehra4/Hospital-Management-System | P10 | Patient and clinical operations reference | HTTP 404; excluded |
| https://github.com/CodAffection/Hospital-Management-System | P10 | Appointment and clinic workflow reference | HTTP 404; excluded |
| https://github.com/shuvooa787/pharmacy-management-system | P10 · E05 | Medicine inventory reference; pharmacy scope subject to PRD | HTTP 404; excluded |
| https://github.com/simple-online-healthcare/telemedicine-platform | P10 | Consultation workflow reference; telemedicine not approved by this entry | HTTP 404; excluded |
| https://github.com/loystar/POS-System | P05 · E06/E08 | POS checkout, sales, refunds | HTTP 404; excluded |
| https://github.com/saadpasta/inventory-management-system | P05 · E04/E05 | Inventory and stock workflows | HTTP 404; excluded |
| https://github.com/warehouse-management-system/wms | P05 · E05/E10 | Warehouse receiving and stock locations | HTTP 404; excluded |
| https://github.com/GoogleChromeLabs/pwa-starter-kit | P14 | PWA/offline reference | HTTP 404; excluded |

### 14.4 Agent instructions

- Use the verified canonical URLs in 14.1 for further scoped reference inspection. Do not repeatedly clone previously assessed repositories unless a specific review requires it. Keep all external code out of ShopOS until license and security review, provenance and an explicit reuse decision are recorded.
- Two canonical URL corrections: `cortezaproject/corteza-server` → `cortezaproject/corteza` (repository ID 187904985), and `facebook/docusaurus` → `meta/docusaurus` (repository ID 94911145). These are the same repositories, not additional candidates.
- Do not adopt a second auth, tenant model, database, POS, billing engine, analytics platform or external UI system. Retain the documented React/TypeScript/Vite/Tailwind/Supabase stack, tenant RLS, shared backend, unified dashboard and design system. Historical rejection decisions remain in effect.
- Prioritize missing domain-specific candidates for Grocery/Kirana (P07), Restaurant/Cafe (P09) and Clinic (P10): none of their dedicated URLs in this batch resolved. Mobile/Electronics (P08) and Salon/Spa (P11) also have no dedicated verified candidate in this batch. This is a research gap, not permission to add out-of-scope features.
- Preserve existing PRD scope; optional pharmacy, telemedicine, marketplace, chat, AI and routing require relevant approved requirements. Record any subsequent actual source assessment in `docs/REUSE-ASSESSMENT.md`; do not claim implementation coverage from availability.
