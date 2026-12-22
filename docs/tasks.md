# Dependency-driven task board

Accepted progress: 0%. No code exists on main. All tasks below are TODO; orchestrator promotes to READY only after checking dependencies and assigning ownership. Canonical workstreams: implementation-plan.md.

| Task | Workstream | Scope | Dependencies | Status |
|---|---|---|---|---|
| F01 | P01 | Evaluate reuse catalog and initialize tooling | None | TODO |
| D01 | P02 | Finalize design tokens, components and responsive UX | None | TODO |
| DB01 | P03 | Define schema, RLS and migration contracts | None | TODO |
| Q01 | P15 | Define test matrix and acceptance criteria | None | TODO |
| A01 | P04 | Implement auth, tenant, branch and roles | F01, DB01 | TODO |
| U01 | P06 | Build shared dashboard shell and registry | F01, D01 | TODO |
| O01 | P06 | Business onboarding | A01, U01 | TODO |
| P05-01 | P05 | 18 shared business engines | Relevant P03/P04 contracts | TODO |
| P07-01 | P07 | Grocery and Kirana | Relevant P05/P06 contracts | TODO |
| P08-01 | P08 | Mobile and Electronics | Relevant P05/P06 contracts | TODO |
| P09-01 | P09 | Restaurant and Cafe | Relevant P05/P06 contracts | TODO |
| P10-01 | P10 | Clinic | Relevant P05/P06 contracts | TODO |
| P11-01 | P11 | Salon and Spa | Relevant P05/P06 contracts | TODO |
| P12-01 | P12 | Super Admin | Tenant and dashboard contracts | TODO |
| P13-01 | P13 | Subscriptions and payments | Tenant and payment contracts | TODO |
| P14-01 | P14 | Integrations and approved offline workflows | Relevant service contracts | TODO |
| P16-01 | P16 | Deployment and production | Release quality gates and owner approval | TODO |

Split each umbrella task into concrete task IDs with dependencies, owner, files, acceptance tests and evidence. A workstream need not finish before another begins. QA marks DONE only after actual integrated verification. Record blockers without stopping unrelated tasks.
