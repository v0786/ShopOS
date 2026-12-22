# UDBHAV ShopOS — Repository Adoption and Integration Plan

**Product rule:** One UDBHAV ShopOS product, one codebase, one UDBHAV-owned UI/UX system.  
**Branch:** `rebuild/clean-foundation`  
**Decision status:** Initial source verification; no third-party source code imported by this document.

## 1. Non-negotiable product architecture

All adopted functionality must become part of the same ShopOS product experience.

- One application shell, navigation, design system, typography, spacing, colors, components, responsive behavior and accessibility standard.
- One authenticated user session and one organization/branch context.
- One ShopOS permission model and one tenant/branch security boundary.
- One shared PostgreSQL business data model and authoritative shared engines.
- Industry modules are features/workspaces inside ShopOS, not separate cloned products.
- Upstream UI screens, themes, navigation, branding and user flows are not imported. Rebuild every adopted capability using UDBHAV UI components.
- Never run two competing implementations of products, inventory, sales, customers, payments, returns, tax or audit history.
- External services may be integrated only behind a ShopOS-owned adapter and only when a genuine product requirement justifies the operational cost.

## 2. What "clone once" means

For every candidate that passes the initial review:

1. Create one isolated upstream clone or source snapshot, pinned to a specific commit/tag.
2. Record the upstream URL, commit, license, date, and file/package provenance.
3. Inspect the source and run its tests/build in isolation where feasible.
4. Identify the smallest reusable package, algorithm, domain workflow or data transformation.
5. Adapt it into a ShopOS-owned module or adapter. Do not keep a second complete application inside ShopOS.
6. Rebuild its presentation in the UDBHAV design system.
7. Add tenant, branch, role, audit, idempotency and financial/inventory tests as applicable.
8. Keep a single upstream provenance record and update path. Do not repeatedly clone the same repository for separate agents or features.

A clone is an inspection workspace, not permission to copy or redistribute code. Confirm license obligations before importing any source or assets.

## 3. Initial candidate verification

The URLs below come from the existing owner-provided `docs/OPEN_SOURCE_REUSE_CATALOG.md`. Repository availability and metadata were checked through GitHub on 2026-12-22.

| Candidate from supplied list | Initial finding | ShopOS decision |
|---|---|---|
| `saadpasta/inventory-management-system` | Exact repository URL returned GitHub API 404 during this check. | Blocked: resolve the intended upstream URL before cloning. |
| `loystar/POS-System` | Exact repository URL returned GitHub API 404 during this check. | Blocked: resolve the intended upstream URL before cloning. |
| `cortezaproject/corteza-server` | Exact repository path could not be verified. The current `cortezaproject/corteza` repository is an Apache-2.0 licensed Go/Vue low-code platform, not a small CRM component. | Reference only for CRM/workflow concepts. Do not embed or deploy as ShopOS CRM. |
| `warehouse-management-system/wms` | Exact repository URL returned GitHub API 404 during this check. | Blocked: resolve the intended upstream URL before cloning. |
| `apache/superset` | Active Python analytics platform; Apache-2.0 metadata. | Optional external BI integration only, not part of the transactional core. Defer until reporting requirements are defined. |
| `metabase/metabase` | Active BI product; repository API returned license `NOASSERTION`, so metadata alone does not establish a compatible license. | Hold. Inspect exact license and embedding/redistribution obligations before any use. |
| `GoogleChromeLabs/pwa-starter-kit` | Exact repository URL returned GitHub API 404 during this check. | Blocked: resolve intended repository. PWA patterns can be implemented natively in our Vite app after architecture is chosen. |
| `VROOM-Project/vroom` | Active C++ vehicle-routing engine; BSD-2-Clause metadata. | Optional future delivery-routing adapter only. Not needed for ShopOS foundation. |
| `sahat/hackathon-starter` | Active JavaScript/Node starter; MIT metadata. | Reference only. Do not replace Supabase Auth or import its application scaffold. |
| `strapi/strapi` | Active TypeScript CMS; repository API returned license `NOASSERTION`. | Defer; CMS is not a current ShopOS operational requirement. Verify license if reconsidered. |
| `botpress/botpress` | Active TypeScript AI agent platform; MIT metadata. | Optional customer-support integration only. Keep outside transactional core; defer. |
| `uber/kepler.gl` | Repository metadata was not fully resolved in this check. | Reference only until a concrete geospatial analytics requirement exists and license is verified. |
| `keen/keen-js` | MIT metadata, but latest repository push reported as 2019-06-18. | Reject for new core integration due to stale maintenance signal; retain as historical reference only. |

**Important:** A GitHub API 404 means the exact URL was not available to this check. It does not prove that the project never existed. The owner-provided catalog should be corrected with the intended canonical URL before those candidates are reconsidered.

## 4. Initial adoption decisions

### Adopt now
No upstream repository is approved for source-code adoption yet. This is deliberate: the most relevant inventory, POS, warehouse and PWA URLs in the catalog could not be resolved, while the remaining candidates are optional platforms or references rather than drop-in ShopOS modules.

### Reference only
- Corteza CRM/workflow concepts.
- Hackathon Starter authentication patterns, without replacing Supabase Auth.
- Kepler.gl concepts, pending license verification and a real requirement.

### Optional integrations later
- Apache Superset for BI, only if ShopOS reporting cannot meet a defined need.
- VROOM for delivery routing, only when delivery operations are in scope.
- Botpress for support automation, only when a support workflow is approved.

### Hold for legal/technical verification
- Metabase.
- Strapi.
- Kepler.gl.

### Resolve owner-provided links
- Inventory Management System.
- POS System.
- Warehouse Management.
- PWA Starter Kit.

## 5. ShopOS integration contracts

All future adopted code must fit these ShopOS-owned boundaries:

| Capability | ShopOS source of truth | Reuse boundary |
|---|---|---|
| Authentication and sessions | Supabase Auth | Do not import another identity provider or session system. |
| Tenant, branch, membership and permissions | ShopOS core + PostgreSQL RLS | Never trust upstream tenant IDs or role claims. |
| Product and service catalog | Shared catalog engine | Import only parsers, validation helpers or domain algorithms. |
| Inventory and stock ledger | Shared inventory engine | Import workflow ideas or isolated algorithms; no duplicate stock ledger. |
| Sales, POS and invoices | Shared sales engine | POS is a ShopOS workspace over the shared sales API. |
| Customers and CRM | Shared customer engine | CRM screens and workflows use ShopOS customer records. |
| Payments, allocations and refunds | Shared payment engine | No upstream financial ledger or payment balance authority. |
| Purchasing and suppliers | Shared purchasing engine | Reuse bounded validation/workflow logic only. |
| Analytics and reports | ShopOS reporting contracts | Optional external BI reads through scoped, read-only access. |
| PWA and offline shell | ShopOS app shell | Reuse installability/caching patterns; preserve safe online-only financial posting. |
| UI/UX | UDBHAV design system | Rebuild all screens; no upstream design systems or visual assets without explicit approval. |

## 6. Required structure for future source reuse

Use a single provenance registry, for example:

```text
docs/reuse/
  REPOSITORY_ADOPTION_PLAN.md
  PROVENANCE.md
  decisions/
    <repository-name>.md
```

Temporary clones should stay outside the production application tree. Only approved, minimal adaptations should enter ShopOS source folders. Do not vendor a full upstream application or keep multiple complete app roots in this repository.

## 7. Implementation sequence

1. Resolve the four unavailable high-priority repository URLs from the owner's original source list.
2. Inspect and approve exact licenses for any candidates that remain relevant.
3. Select one best source per capability; do not combine competing inventory/POS/CRM products.
4. Clone each selected upstream repository once into an isolated review workspace and pin its commit.
5. Produce a file-level extraction map and dependency/security assessment.
6. Adapt the smallest reusable units to ShopOS shared-engine contracts.
7. Implement one UDBHAV UI/UX across all industry workspaces.
8. Test tenant isolation, branch access, permissions, idempotency, financial/inventory invariants, accessibility and regression behavior.
9. Record upstream provenance and exact test/build results.

## 8. Current branch constraint

The `rebuild/clean-foundation` branch is a documentation/database-migration baseline and intentionally has no runnable application package yet. There is no application shell or design-system implementation on this branch to wire third-party code into. Therefore the immediate next deliverable is a source adoption map and a ShopOS application/design-system foundation—not a blind code import into a repository with no runtime.

The preserved migration set is outside this task and remains unchanged.
