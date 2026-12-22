# ShopOS reuse-first execution plan

**Status:** planned; no candidate newly approved, cloned, imported or tested in this planning pass. Catalogue section 15 records 20 active candidates (13 domain projects + 7 libraries), 12 restricted references, and source/license evidence; previous catalogue verdicts remain in effect. Review `../OPEN_SOURCE_REUSE_CATALOG.md` and `../REUSE-ASSESSMENT.md` before working.

## R1. Prepare references without polluting main (F02/F06)

The updated assessment on main at `6e67bd6` already reports five historical deep-reviewed clones and a mapping for the new candidates. Preserve that report and reuse existing references; the 20 new active candidates have not all been cloned, security-audited or runtime-tested. Its provisional direct/adaptable percentage estimates and license-file blob hashes are not verified source commits or accepted coverage. Reconcile with real evidence; record the specific assessment approval requested by the report before new industry development. Do not treat the report's approval labels as permission to skip per-package/asset/source license and security gates. Existing reference-only verdicts override proposed isolated adaptation until re-reviewed.

1. Inspect current checkout and historical Git source; no destructive reset, no blind restore, no claims that historical application code exists on main. Check old implementations and tests against current contracts first.
2. Build a candidate manifest with exact GitHub canonical URL, upstream commit/tag, license file path/hash, purpose, code path, target engine, dependency runtime, potential risks, source review status and decision.
3. Clone each eligible domain candidate at most once into an isolated local reference folder **outside main's source tree**, e.g. a sibling `shopos-references/`. Libraries can be reviewed via pinned package/source instead of cloning unnecessarily. Reuse existing clean reference clones and verify pinned commit; do not clone 404, archived/rejected, restricted or unclear-license sources for incorporation. Never run untrusted scripts blindly or expose secrets/real customer data to upstream code.
4. Inspect exact source, tests, dependency manifests/locks, license/third-party assets and source security; check relevant advisories/maintenance and whether code actually solves the workflow. Test in isolated sandbox where safe, with synthetic data. Record exact commands/results or explicit untested limitation. Do not use upstream auth, production databases, default credentials, hosted provider accounts, branding, private data, or upstream UI wholesale.
5. Decide per candidate and unit: Adopt pinned package; Adapt permitted bounded logic (name exact files/tests); Reference behavior/design only; Separate service only if architecture approved; Reject/defer (why). Preserve required license notices and provenance. Review/apply the specific file and dependency licenses before copying; repository root license does not automatically cover every package.
6. For F02, complete the engine/industry coverage matrix, source fit or evidence-backed deferrals for all 20 active candidates, and original-work gaps. F06 records pinned source and historical reuse decisions; each consuming child task must pass its exact source review and QA. If candidate unavailable/unsuitable, document an original implementation route; do not halt unrelated work.

## R2. Priority domain candidates and task mappings

All links, licenses, license exceptions and suggested exact paths are in catalogue section 15; this table defines the implementation queue, not new approval.

| Candidate | Task targets | Proposed narrow unit | Decision to prove |
|---|---|---|---|
| [mateopiza/ai-point-of-sale](https://github.com/mateopiza/ai-point-of-sale) | E04/E05A/E06A/E08A/G01/G02/R02/R03 | POS cart, inventory/receiving, tables/KDS, expenses/supplier workflows | Prioritize same-stack logic; rewrite authorization, tax, server transactions, offline semantics |
| [SunilBB07/mobile-repair-shop](https://github.com/SunilBB07/mobile-repair-shop) | M01/M02/M03 | Repair jobs, item/part models, validation, billing flows | Adapt permitted functions; single-shop upstream not a tenant model |
| [goderehq/chefcito](https://github.com/goderehq/chefcito) | R02/R03/R04 | Order/KDS transitions and split-bill calculator/tests | Adapt pure logic; replace MongoDB, auth and UI; reconcile payment rounding |
| [clawnify/OpenSalon](https://github.com/clawnify/OpenSalon) | E12/L01/L02 | Slot overlap, availability and tests | Adapt scheduling only; server constraints validate conflicts |
| [dhruvpatel16120/clinic-management-system](https://github.com/dhruvpatel16120/clinic-management-system) | C02/C03/C04 | Patient booking/queue/clinical record flow | Adapt approved administrative workflows, no Firebase system or clinical automation |
| [medplum/medplum](https://github.com/medplum/medplum) | C01/C02/C03 | FHIR types and bounded scheduling utilities where justified | Package/contract fit; no full FHIR server or alternate auth, no compliance claim |
| [inventree/InvenTree](https://github.com/inventree/InvenTree) | E05A/E05B/E10/M01 | Serial/batch traceability, purchase/stock movements | Translate invariants into PostgreSQL; no Python runtime |
| [medusajs/medusa](https://github.com/medusajs/medusa) | E04/E05/E06A/E07A/E08A/E10 | MIT-covered product/inventory/cart/order/pricing modules | Verify file/dependencies outside enterprise directories; compare with POS candidate |
| [tastyigniter/TastyIgniter](https://github.com/tastyigniter/TastyIgniter) | R01/R02 | Menu, reservation and ordering patterns | PHP reference or isolated permitted adaptation; extensions individually licensed |
| [saleor/saleor](https://github.com/saleor/saleor) | E04/E05/E06/E08 | Alternative checkout, stock and returns rules | Compare with Medusa; never build duplicate engine |
| [yughoz/OpenPOS](https://github.com/yughoz/OpenPOS) | E06A/G02 | Alternative retail cart/checkout calculations | Reference/adapt permitted isolated logic, no Svelte/PocketBase |
| [elyse502/prescripto](https://github.com/elyse502/prescripto) | C02 | Appointment workflow fallback | Validate tutorial quality; no MongoDB or replacement auth |
| [actualbudget/actual](https://github.com/actualbudget/actual) | E11 | Expense categorization and ledger import patterns | Adapt bounded logic; not a substitute for GST accounting |

Medusa enterprise exclusion is mandatory: no `packages/modules/rbac/`, `packages/modules/providers/auth-oidc/`, `packages/modules/audit/` or generated/embedded enterprise materials without separate permission. Review transitive dependencies. OpenSourcePOS has additional mandatory footer terms, remains reference only under Udbhav design. AGPL/GPL or unclear-license candidates in catalogue 15.3 remain restricted for direct use; if an alternative is proposed, escalate terms before adoption. Do not remove branding/license notices to evade conditions.

## R3. Library integration queue

| Candidate | Task targets | Validation |
|---|---|---|
| [decimal.js](https://github.com/MikeMcl/decimal.js) | E05A/E06A/E07A/E08A/E11 | Pinned package, precise decimal operations consistent with PG NUMERIC and defined rounding; no float drift |
| [ZXing](https://github.com/zxing-js/library) | E04/G01/I01 | Camera and hardware scanner compatibility, duplicate detection, unknown barcode handling |
| [node-qrcode](https://github.com/soldair/node-qrcode) | E07B/R02/I01 | Safe QR payloads, correct size, no payment validation by QR alone |
| [jsPDF](https://github.com/parallax/jsPDF) | E07B/I01 | Invoice/receipt export from authoritative snapshots, sanitize inputs; verify INR/language font support |
| [FullCalendar](https://github.com/fullcalendar/fullcalendar) | E12/L01/C02 | Selected MIT packages only; accessibility, no premium scheduler packages unless approved, no client-only collision checks |
| [vite-plugin-pwa](https://github.com/vite-pwa/vite-plugin-pwa) | I03 | Cache/update policy, no private/financial/clinical caching, version migration and offline UX |
| [Dexie](https://github.com/dexie/Dexie.js) | I03/I04 | Tenant-scoped encrypted/minimized where appropriate drafts per approved threat model, logout cleanup, retry/conflict; no browser authority for posting |

Pin versions and licenses only once approved; check existing equivalents, avoid adding two packages for same job. Package adoption must pass actual tests and dependency scans before closure.

## R4. Capability mapping format (one row per engine/industry requirement)

| Requirement or engine | Upstream URL + pinned ref | File/function/test | Decision | License/security evidence | Target task | Gap / original work | Status |
|---|---|---|---|---|---|---|---|
| Example (not approval): fractional POS | Candidate from R2 | Exact path after inspection | Pending | License/source/test review needed | G02 | Indian rounding, RLS and atomic return invariants | TODO |

Use a single evidence record per source and scope. Update existing `../REUSE-ASSESSMENT.md` after actual inspection; preserve historical rows. Reuse-coverage percentages require observed verified denominator and exact accepted behavior; no speculative percentage or claims based on package presence. Zero verified code reuse is the starting truth.

## R5. Original-work expected even with reuse

One tenant schema/RLS and membership model, unified app/registry and design system, typed module contracts, India-specific tax/credit/return rules, secure transaction/RPC wiring, industry configuration, consent/data privacy, subscription entitlements and provider verification, tenant-isolated reporting, offline conflict recovery, deployment and operational controls. Candidate code must conform to those contracts, not redefine them. QA validates integrated evidence, not reference project's screenshots or independent demos.
