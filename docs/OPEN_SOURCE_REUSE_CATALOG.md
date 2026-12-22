# Open-Source Repository Reuse Catalog

| Field | Value |
|---|---|
| Product | UDBHAV.AI — ShopOS |
| Status | Candidate research backlog; initial assessment completed; 30-repository shortlist availability checked; verified replacement and package reuse candidates added; source/security approval pending; no external repository is approved or integrated yet |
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

## 15. Verified replacement projects and actionable reuse candidates — 2026-12-23

This intake responds to the 14 unavailable URLs and implementation gaps documented in section 14. **32 additional unique public, non-archived GitHub repositories** were verified, comprising **13 domain/project candidates**, **7 reusable library candidates**, and **12 restricted/deferred reference leads**. All are separate from existing catalogue entries. GitHub repository metadata, root trees and license-file contents were inspected for the 20 active candidates. Relevant subdirectories were checked for the top application candidates. These are candidates for selective reuse, not cloned, integrated, security-audited or runtime-tested software. This section does not overturn historic rejections of the original URLs.

### 15.1 Domain projects — inspect and adapt bounded logic

| Repository / source | Workstream | Priority | Root license evidence | Exact starting points to inspect | Reuse boundary |
|---|---|---|---|---|---|
| [mateopiza/ai-point-of-sale](https://github.com/mateopiza/ai-point-of-sale) | P05 E04–E08, P07/P09 | HIGH | MIT ([LICENSE](https://github.com/mateopiza/ai-point-of-sale/blob/main/LICENSE), blob `cd560fb29b6a`) | `src/modules/pos`, `inventory`, `products`, `sales`, `cash`, `suppliers`, `tables`, `kds`; `supabase/migrations` | Extract pure sales/stock functions and contracts; rewrite tenant/RLS policies, locale/tax and offline confirmation rules; no AI or other scope expansion. |
| [SunilBB07/mobile-repair-shop](https://github.com/SunilBB07/mobile-repair-shop) | P08 | HIGH | MIT ([LICENSE](https://github.com/SunilBB07/mobile-repair-shop/blob/main/LICENSE), blob `01a4588b3e3b`) | `src/lib/types.ts`, `validation.ts`, `data.ts`; `src/pages/Jobs.tsx`, `JobNew.tsx`, `Inventory.tsx`, `Pos.tsx`; `supabase/migrations` | Adapt repair/accessory/part workflows to P08 if in PRD. Single-shop upstream: enforce own multi-tenant/branch model; never import real device unlock secrets or demo data. |
| [goderehq/chefcito](https://github.com/goderehq/chefcito) | P09 | HIGH | MIT ([LICENSE](https://github.com/goderehq/chefcito/blob/main/LICENSE), blob `a00e652f5220`) | `src/lib/consolidated-split-bill-calculator.ts`, `src/models/Order.ts`, `Payment.ts`, `MenuItem.ts`, `Workstation.ts`; `src/__tests__` | Evaluate split-payment arithmetic and order/KDS state transitions; rewrite MongoDB adapters and preserve ShopOS totals and audit. |
| [clawnify/OpenSalon](https://github.com/clawnify/OpenSalon) | P11/P05 E12 | HIGH | MIT ([LICENSE](https://github.com/clawnify/OpenSalon/blob/main/LICENSE), blob `fecec78652dd`) | `src/server/scheduling.ts`, `scheduling.test.ts`, `appointments.test.ts`, `schema.sql` | Extract availability/overlap algorithms and tests into E12; adapt SQLite model to RLS; no upstream UI/auth or bundled db/demo records. |
| [dhruvpatel16120/clinic-management-system](https://github.com/dhruvpatel16120/clinic-management-system) | P10 | HIGH | MIT ([LICENSE](https://github.com/dhruvpatel16120/clinic-management-system/blob/main/LICENSE), blob `8e65c470f105`) | `src/pages/doctor`, `src/pages/receptionist`, `src/utils`, `src/hooks` | Extract appointment, encounter and administrative prescription record patterns; do not import Firebase/auth or medical recommendation logic. Protect patient data; use synthetic tests. |
| [medplum/medplum](https://github.com/medplum/medplum) | P10 | HIGH | Apache-2.0 ([LICENSE.txt](https://github.com/medplum/medplum/blob/main/LICENSE.txt), blob `0e52542130a7`) | `packages/fhirtypes`, `packages/core`, `packages/react-scheduling` | Evaluate FHIR data types and bounded scheduling/reference utilities; no full server/auth, no clinical decision automation, no implied compliance. |
| [inventree/InvenTree](https://github.com/inventree/InvenTree) | P05 E04/E05/E10, P08 | HIGH | MIT ([LICENSE](https://github.com/inventree/InvenTree/blob/master/LICENSE), blob `3a4626c1c4cd`) | `src/backend/InvenTree`, `src/frontend` | Inspect stock movements, serial/batch item lifecycle, purchasing and traceability. Translate domain invariants; do not import Python services or alternate UI. |
| [medusajs/medusa](https://github.com/medusajs/medusa) | P05 E04–E08, P07/P08 | HIGH (MIT subset only) | MIT subset; enterprise excluded ([LICENSE](https://github.com/medusajs/medusa/blob/develop/LICENSE), blob `2bc747bf4b0a`) | `packages/modules/product`, `inventory`, `stock-location`, `cart`, `order`, `pricing`, `payment`, `tax`, `customer` | Inspect and selectively adapt MIT-covered module logic only. Exclude enterprise paths below and all alternate auth/tenant/runtime; compare with POS candidate before reuse. |
| [tastyigniter/TastyIgniter](https://github.com/tastyigniter/TastyIgniter) | P09 | SECONDARY | MIT ([LICENSE.md](https://github.com/tastyigniter/TastyIgniter/blob/4.x/LICENSE.md), blob `b54d565a975e`) | `app`, `database`, `tests`, `routes`; inspect separately distributed extensions and licenses | Menus, reservations, restaurant ordering reference or isolated logic adaptation; PHP/Laravel not part of our runtime. |
| [saleor/saleor](https://github.com/saleor/saleor) | P05 E04–E08 | SECONDARY | BSD-3-Clause ([LICENSE](https://github.com/saleor/saleor/blob/main/LICENSE), blob `715b42cd6fe5`) | `saleor`, `docs`, `pyproject.toml` | Compare inventory, checkout and refund invariants with Medusa; choose only one source per overlapping capability. No Python API service. |
| [yughoz/OpenPOS](https://github.com/yughoz/OpenPOS) | P05 E04–E08, P07 | SECONDARY | MIT ([LICENSE](https://github.com/yughoz/OpenPOS/blob/master/LICENSE), blob `499286c8d4c2`) | `src`, `pb_hooks`, `docs` | Fallback retail workflow and calculation reference; don't copy PocketBase auth/db or Svelte screens. |
| [elyse502/prescripto](https://github.com/elyse502/prescripto) | P10 | SECONDARY | MIT ([LICENSE](https://github.com/elyse502/prescripto/blob/main/LICENSE), blob `1fdb84e76a1b`) | `backend`, `clientside`, `admin` | Appointment flow fallback; tutorial-quality code needs validation, no MongoDB/third-party session system. |
| [actualbudget/actual](https://github.com/actualbudget/actual) | P05 E11 | SECONDARY | MIT ([LICENSE.txt](https://github.com/actualbudget/actual/blob/master/LICENSE.txt), blob `3898f370d3ce`) | `packages` and associated tests | Expense categorization and transaction import/ledger concepts only; no whole personal-finance app, not GST accounting. |

### 15.2 Libraries — prefer package integration over copying complete apps

| Repository / source | Workstream | Priority | Root license evidence | Proposed reusable unit |
|---|---|---|---|---|
| [MikeMcl/decimal.js](https://github.com/MikeMcl/decimal.js) | P05 E05/E06/E07/E08/E11 | HIGH | MIT ([LICENCE.md](https://github.com/MikeMcl/decimal.js/blob/master/LICENCE.md), blob `e62dbae885d5`) | Use pinned package for precise decimal and fractional-quantity calculations; PostgreSQL NUMERIC and server invariants remain authoritative. |
| [zxing-js/library](https://github.com/zxing-js/library) | P05 E04/E05/P07 | HIGH | Apache-2.0 ([LICENSE](https://github.com/zxing-js/library/blob/master/LICENSE), blob `4bcbdae1b10a`) | Use bounded barcode scanner decoding; test physical scanners, duplicate scans and SKU matching. |
| [soldair/node-qrcode](https://github.com/soldair/node-qrcode) | P05 E06/P09 | HIGH | MIT ([license](https://github.com/soldair/node-qrcode/blob/master/license), blob `4e2b3b93334b`) | Use QR rendering for item/receipt/order links; does not validate payment or create a gateway. |
| [parallax/jsPDF](https://github.com/parallax/jsPDF) | P05 E07/E17 | HIGH | MIT ([LICENSE](https://github.com/parallax/jsPDF/blob/master/LICENSE), blob `dc7d3a9fa305`) | Use PDF rendering only; generate invoice fields from authoritative billing engine and sanitize inputs. |
| [fullcalendar/fullcalendar](https://github.com/fullcalendar/fullcalendar) | P05 E12/P06 | HIGH | MIT ([LICENSE.md](https://github.com/fullcalendar/fullcalendar/blob/main/LICENSE.md), blob `c07376ab10d1`) | Use selected MIT calendar packages only, no premium/resource scheduler packages without explicit license review; style with Udbhav components. |
| [vite-pwa/vite-plugin-pwa](https://github.com/vite-pwa/vite-plugin-pwa) | P14 | HIGH | MIT ([LICENSE](https://github.com/vite-pwa/vite-plugin-pwa/blob/main/LICENSE), blob `97b7cc87199e`) | Vite installability/service worker; no caching private financial or patient data; test update behavior. |
| [dexie/Dexie.js](https://github.com/dexie/Dexie.js) | P14 | HIGH | Apache-2.0 ([LICENSE](https://github.com/dexie/Dexie.js/blob/master/LICENSE), blob `e06d2081865a`) | Use IndexedDB for minimal offline drafts/queue, with tenant scoping and safe logout cleanup; not authoritative inventory/payment confirmation; exclude separately licensed add-ons. |

### 15.3 Restricted or license-unclear references (not in direct-reuse queue)

| Repository / source | Workstream | GitHub reported metadata | Restriction |
|---|---|---|---|
| [opensourcepos/opensourcepos](https://github.com/opensourcepos/opensourcepos) | P05 E04–E11, P07 | NOASSERTION | Root license includes MIT text plus mandatory visible unmodified footer on every page; reference only unless terms expressly reconciled with Udbhav design. |
| [iamchandira/nextera-pos-system](https://github.com/iamchandira/nextera-pos-system) | P05 E04–E08, P07 | Not reported | No root license found; same-stack POS and weight-based workflow lead; no code copying. |
| [andrewhilario/grocery-genius-pos](https://github.com/andrewhilario/grocery-genius-pos) | P07 | Not reported | README states MIT but root license file and API license metadata absent; clarify scope and third-party rights; no copying until verified. |
| [himanshuawasthi/medicare-clinic](https://github.com/himanshuawasthi/medicare-clinic) | P10 | Not reported | No root license located; India-oriented React/Vite/Supabase patient/pharmacy workflow reference; no code copying. |
| [elitale/restro](https://github.com/elitale/restro) | P09 | AGPL-3.0 | AGPL-3.0 metadata; restaurant recipe depletion, KDS, table/billing reference only under current ShopOS policy; no direct incorporation. |
| [Raktim94/orderrestro](https://github.com/Raktim94/orderrestro) | P09 | AGPL-3.0 | AGPL-3.0 metadata; restaurant KDS, reservations, India POS reference only; no direct incorporation. |
| [openemr/openemr](https://github.com/openemr/openemr) | P10 | GPL-3.0 | GPL-3.0 metadata; clinical operations reference only; do not incorporate direct code under current reuse policy. |
| [openmrs/openmrs-core](https://github.com/openmrs/openmrs-core) | P10 | NOASSERTION | License metadata NOASSERTION; clinical data model reference only until exact terms are reviewed. |
| [effuselabs/lumina](https://github.com/effuselabs/lumina) | P11 | AGPL-3.0 | AGPL-3.0 metadata; booking/workforce reference only, not a primary candidate. |
| [akaunting/akaunting](https://github.com/akaunting/akaunting) | P05 E11 | NOASSERTION | License metadata NOASSERTION; finance/expenses reference only until license review. |
| [devil359/restaurant-management-system-react-supabase](https://github.com/devil359/restaurant-management-system-react-supabase) | P09 | Not reported | License metadata absent; same-stack KDS/POS lead only; no code copying. |
| [srivarshini-21/Front_Desk_Clinic](https://github.com/srivarshini-21/Front_Desk_Clinic) | P10 | Not reported | README claims MIT; root license and API metadata absent; booking/queue reference only unless clarified. |

### 15.4 Replacement mapping (no dead URL silently substituted)

| Missing capability / original 404 group | Recommended verified replacement(s) |
|---|---|
| POS / inventory / warehouse | `mateopiza/ai-point-of-sale`, `inventree/InvenTree`, MIT-covered `medusajs/medusa` modules |
| Expense and vendor management | `actualbudget/actual`, `mateopiza/ai-point-of-sale` expenses/suppliers, `inventree/InvenTree` purchasing |
| Grocery / Kirana | `mateopiza/ai-point-of-sale` + `decimal.js` + barcode library; `yughoz/OpenPOS` fallback; add Indian fractional sales, tax, stock and returns tests |
| Restaurant / Cafe (food ordering, menus, recipes) | `goderehq/chefcito`, `mateopiza/ai-point-of-sale` KDS/tables, `tastyigniter/TastyIgniter` ordering/reservations; implement verified recipe stock depletion and KOT invariants, no AGPL imports |
| Clinic (hospital, appointment, pharmacy) | `dhruvpatel16120/clinic-management-system`, `medplum/medplum`, `elyse502/prescripto`; medicine stock via E05/E07/E08; licensed/admin workflow only, no unapproved telemedicine |
| Mobile & Electronics | `SunilBB07/mobile-repair-shop` + `inventree/InvenTree`; verify IMEI/serial uniqueness, warranty/repair scope and accessories |
| Salon & Spa | `clawnify/OpenSalon` + selected MIT FullCalendar packages; adapt appointment availability and staff/service contracts |
| PWA / offline | `vite-pwa/vite-plugin-pwa`, `dexie/Dexie.js`; isolate draft workflows, sync rules and tenant scoping |

### 15.5 License and integration gates

- The root license checks above are preliminary evidence, not blanket approval of all packages, assets, dependency licenses or later commits. Preserve required copyright notices and attribution, review exact file-level terms, pin the inspected commit/version, review dependencies/security, and record provenance in `docs/REUSE-ASSESSMENT.md` before importing code.
- **Medusa exception:** its root LICENSE explicitly excludes enterprise material. The separate [ENTERPRISE-LICENSE.md](https://github.com/medusajs/medusa/blob/develop/ENTERPRISE-LICENSE.md) identifies `packages/modules/rbac/`, `packages/modules/providers/auth-oidc/`, and `packages/modules/audit/` (and generated or transformed versions). Do not reuse these paths or introduce enterprise dependencies without separate permission. Check each transitive dependency for enterprise material.
- **OSPOS exception:** its [LICENSE](https://github.com/opensourcepos/opensourcepos/blob/master/LICENSE) contains additional mandatory footer conditions. Keep reference-only under current design constraints.
- All non-permissive or unclear-license entries are intentionally excluded from direct code reuse. No copying to evade licensing. Do not treat public GitHub availability as permission.
- One ShopOS modular monolith, Postgres/RLS backend, auth, tenant/branch contract, design system and dashboard. Shared engines own transactions; industry modules call them. Reuse code only behind those contracts; no vendor dashboards, duplicate engine, duplicate runtime or imported migration history.
- Coding agent: first review the high-priority candidates and choose a single implementation per overlapping engine. Libraries should be pinned and tested; domain adaptations should extract minimal pure functions/tests or reimplement documented behavior with permitted provenance. Inspect source in an isolated workspace, never merge another repository wholesale.
- Required QA: tenant isolation, roles, transactional stock & finance invariants, fractional quantities, returns/payment allocation, idempotency, scheduling collisions, sensitive clinical/repair data handling, and genuine end-to-end tests. Do not claim functionality, compliance, or implementation progress merely from a README or a license.
- No application code changed by this catalogue intake. The broader historical catalogue remains intact; exact candidate clone/source approval still follows sections 2, 5 and 6 and canonical workstream plan.
