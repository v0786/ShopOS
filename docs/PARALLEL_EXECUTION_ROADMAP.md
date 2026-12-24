# UDBHAV.AI / ShopOS — parallel AI execution roadmap

**Status: APPROVED FOR FUTURE EXECUTION — DEFERRED.**

Owner priority, 2026-12-24: complete all remaining currently approved ShopOS phases under the existing canonical task board and implementation plan first. Do not start roadmap-only implementation or interrupt current development for the new roadmap audit. After QA and verified remote commits, report completion and await explicit owner authorization to activate this roadmap. Existing safety, compliance and production gates remain mandatory.

Owner-approved direction, 2026-12-24. UDBHAV.AI is the parent brand; ShopOS is its first product. This is a target catalogue, not verified unfinished work. Preserve existing code, React/Vite stack, E01–E18 contracts, canonical task IDs and docs/tasks.md. Reconcile with the forensic audit before creating tasks. Existing Z00 shared-backend gate remains until verified or explicitly revised; planning and QA can overlap. Do not reset data or rebuild verified features.

## Domain architecture

- www.udbhav.ai: corporate website, company, partnerships, legal, verified licences and product portfolio.
- shopos.udbhav.ai: product features, industries, pricing, docs and demo.
- app.udbhav.ai: central identity, CAPTCHA, OTP, onboarding, subscriptions and workspace selection.
- business-name.shopos.udbhav.ai: tenant workspace; wildcard DNS and nested TLS coverage must be verified.
- admin.udbhav.ai and admin.shopos.udbhav.ai: separate company and product administration.

Cloudflare-first subject to compatibility; retain Supabase and Vite, no automatic Next.js migration. Payment/OTP providers, pricing changes, paid services, production DNS and regulated activation require existing approval gates. Preserve current trial and annual billing policy until explicitly changed. General retail expansion requires scope reconciliation; pharmacy synthetic-only until compliance approval.

## Parallel task catalogue

Each semicolon-separated item is a candidate small task; split further if necessary. Match existing canonical IDs first; prefixes below are planning labels, not a replacement queue. Frontend/backend items in a row are independent where contracts permit; QA tests integrated work when available.

| Phase | Prefix | Frontend | Backend | QA |
|---|---|---|---|---|
| 0 Audit | AUD | Inventory frontend; audit routes/components/forms; identify placeholders; audit integrations; report | Inventory backend; schema/RPC/trigger/RLS audit; business engines; report | Statistics; tests/build/lint/types; coverage; dependencies; independent report |
| 1 Architecture | ARC/INF | App boundaries; shared UI; Vite hosting compatibility; environment; routing; build pipeline | Service boundaries; shared contracts; Cloudflare compatibility; database environments; wildcard DNS; deployment pipeline | Architecture; dependency; compatibility; isolation; routing; CI checks |
| 2 Websites | WEB/PRD + AUTH | Corporate shell/home/about/partners/contact/legal; ShopOS home/industry/features/pricing/docs/FAQ | Identity schema; registration; login; email verification; OTP; CAPTCHA; sessions; recovery; MFA/rate limits | Routing; registration; login; verification; OTP; CAPTCHA; sessions; recovery; regression |
| 3 Portal | AUTH/TEN | Login; signup; OTP/CAPTCHA; profile; product selection; business registration; industry selection; workspace selector | Login/signup integration; verification enforcement; profile; product catalogue; business registration; industry config; membership | E2E login/signup; bypass; profile; product; registration; industry; membership |
| 4 Billing | SUB | Plans; checkout; payment status; dashboard; plan changes; billing history; cancellation/renewal | Plan schema; approved provider order; verified webhook; lifecycle; entitlements; invoice; renewal/expiry | Plans; checkout; payment security; lifecycle; entitlements; financial accuracy; renewal |
| 5 Tenancy | TEN | Slug selection; provisioning progress; shell; login handoff; settings; invitations; switching; suspension | Slug validation; idempotent provisioning; hostname resolution; single-use auth exchange; config; RBAC; authorization; suspension | Collision; provisioning; routing; cross-domain security; isolation; permissions; cross-tenant attacks; bypass |
| 6 Engines | ENG | Organization; staff; catalogue; units; stock; batches; purchases; POS; returns; payments; invoices; accounting; contacts; expenses; reports; import/export; notifications; audit UI | Matching shared engines; exact quantities; atomic stock/financial posting; payment allocation; GST; reconciliation; audit | Matching independent tests; precision; consistency; idempotency; financial reconciliation; isolation |
| 7A Grocery | GRC | Dashboard; barcode POS; weighted billing; Khata; expiry; cash closing | Industry config; barcode; fractional sales; credit ledger; stock alerts; closing | Activation; billing; quantity; balances; expiry; cash |
| 7B Restaurant | RST | Dashboard; menu; tables; orders; KOT/KDS; recipes; split bills; wastage | Industry config; menu/modifiers; table/order lifecycle; tickets; ingredients; allocation; wastage | Activation; menu; table/order state; kitchen; stock; split bills; wastage |
| 7C Clinic | CLN | Dashboard; patient registration; calendar; queue; consultation; prescription; billing; follow-up | Industry config; restricted patient records; scheduling; queue; consultation; prescription; billing; follow-up | Activation; privacy; conflicts; queue; permissions; clinical controls; billing; notifications |
| 7D Salon | SLN | Dashboard; services; appointments; staff; packages; commissions | Industry config; services; scheduling; availability; entitlements; commissions | Activation; services; conflicts; schedule; redemption; accuracy |
| 7E Retail | RTL | Dashboard; serial/IMEI; warranty; exchanges; repairs; loyalty; branches | Industry config; serial tracking; warranty; exchanges; repair lifecycle; loyalty; transfers | Activation; duplicates; warranty; finance; repairs; rewards; isolation |
| 7F Pharmacy | PHM | Dashboard; medicines; batches; strip/tablet billing; prescription; pharmacist permissions; expired returns | Compliance gate; metadata; batch tracking; conversions; restricted sale controls; compliance records; returns | Activation restrictions; catalogue; expiry; precision; authorization; regulatory workflow; stock |
| 8 Admin | ADM | Company dashboard; products; tenants; subscriptions; flags; support; partners; health | Statistics; product config; tenant lifecycle; billing admin; flags; support; partners; monitoring | Accuracy; product; admin permissions; billing; entitlements; support; partner permissions; monitoring |
| 9 Security | SEC | Validation; session protection; permission-aware navigation; private documents; alerts; privacy; recovery | Server validation; host-only sessions; API auth; storage authorization; WAF/rate limits; retention; backups | Injection; session attacks; escalation; storage isolation; abuse; privacy; restoration |
| 10 Design | UX | Approved tokens; components; corporate/product themes; portal/workspace themes; dashboards; mobile/tablet POS; translations | Performance baseline; API/cache/query/report/transaction optimization; locale handling | Visual baseline; components; responsive; accessibility; regression; devices; translations |
| 11 Deployment | DEP | Production build; staging; performance; error states; setup guide; pilot | Production config; staging database; load optimization; monitoring; recovery; production services | Build; E2E; load; failure simulation; rollback; pilot acceptance |

## Dependencies and execution

Audit → architecture/contracts → existing Z00 foundation gate → eligible website, portal, industry and admin tasks in parallel. Auth precedes authenticated portal; subscription verification and tenant contracts precede provisioning; provisioning and shared engine contracts precede integrated workspaces; independent industries can overlap. QA runs continuously. Production follows integrated acceptance, security, recovery, compliance and owner release approval. Final visual theme deferred.

## Team protocol

Orchestrator plans and coordinates; frontend and backend execute small 2–5 minute target slices where practical; QA independently validates. Maximum two concurrent implementers; exclusive file ownership; agree API/database contracts first. Discover actual Codex Unified, Elephant, Goldfish and UI/UX Pro Max capabilities. Use existing task board, contracts, decisions, blockers and handoff records, not duplicate files. Read only relevant context after initial audit. No invented agents or results.

Task fields: canonical ID, objective, owner, dependencies, allowed files, acceptance criteria, tests, handoff. Statuses map to existing board: BACKLOG/BLOCKED/READY/IN_PROGRESS/INTEGRATION/QA_REVIEW/FIX_REQUIRED/VERIFIED/PUSH_PENDING/DONE. Continue independent ready tasks when blocked. Orchestrator controls integration and commits. Each completed task: implement → integrate → independent QA → fix → update docs/memory → commit and push main → verify remote → DONE → unlock next. Never force push or mark DONE without remote verification.

Report: wave, verified progress, task IDs, files, actual passed/failed/skipped tests, build/lint/types/security, commit SHA, remote status, blockers, next parallel tasks. No fabricated progress. Stop for user pause, runtime limits, destructive changes, material scope/architecture decisions, expenditure, production release or legal gates.

## Startup instruction

Until explicitly activated, follow AGENTS.md and the existing docs/implementation-plan.md and docs/tasks.md; this roadmap is reference-only. After existing phases are completed and the owner authorizes activation, perform the forensic audit; reconcile evidence and dependencies; dispatch eligible tasks to the existing team. Do not implement during the audit-only stage. Once audit is accepted, continue approved work without routine per-task approval.
