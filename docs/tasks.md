# ShopOS fresh-start task board

All tasks are NOT STARTED. Existing code may be evaluated and reused, but nothing counts as completed until verified against current requirements. Follow PRD and approved phase gates.

| ID | Phase | Task | Status |
|---|---|---|---|
| F01 | 1 | Inspect legacy code and approved reusable repositories; establish clean foundation plan | TODO |
| F02 | 1 | Establish application shell, tooling and test baseline | TODO |
| F03 | 1 | Authentication, tenant/branch isolation, roles and RLS | TODO |
| C01 | 2 | Module registry, configuration, navigation and shared UI | TODO |
| O01 | 3 | Business onboarding and tenant setup | TODO |
| E01 | 4 | Shared catalog, inventory, fractional stock and transfers | TODO |
| E02 | 4 | Sales, invoices, GST, returns, refunds and payment allocation | TODO |
| E03 | 4 | CRM, suppliers, purchasing, expenses, finance and reporting | TODO |
| G01 | 5 | Grocery/kirana, batches, expiry, FEFO and barcode workflows | TODO |
| M01 | 6 | Mobile shop, serial/IMEI workflows and salon/spa | TODO |
| V01 | 7 | Restaurant tables, orders, recipes, reservations and KDS | TODO |
| V02 | 7 | Clinic patients, appointments, prescriptions and approved privacy controls | TODO |
| P01 | 8 | Subscription, integrations, approved offline workflows and production readiness | TODO |

Orchestrator splits each task into small slices with file ownership, dependencies, acceptance criteria and tests before execution. QA validates before marking DONE. Stop at required approval gates. No destructive reset or production action without approval.
