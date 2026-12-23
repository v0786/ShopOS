# Pharmacy & Medical Store Management

Status: approved scope addition; implementation pending; production activation blocked pending compliance review. Udbhav is a software provider, not a medicine seller or dispenser.

## Scope
Reuse shared tenant, inventory, sales, returns, purchasing, tax, payments, RBAC and reporting engines and existing design system. Add medicine catalog, batch and expiry tracking, FEFO, tablet/strip/box conversions, prescription records, supplier returns, recall and quarantine, expiry alerts and audit reports. Support applicable Schedule H/H1/X controls only after jurisdiction-specific legal validation.

## Licensing and activation
Develop and test with synthetic data. Default pharmacy production feature flag OFF. Before activation, verify applicable tenant and premises drug sale licences, validity, authorised pharmacist credentials where required, and applicable local rules. Record verification and expiry; enforce server-side access and transaction gates. Block expired, recalled or quarantined stock and prohibited sales. Protect prescription and patient data with least privilege, retention rules and tenant isolation. No online medicine marketplace, direct sale, dispensing, prescribing or distribution by Udbhav. Obtain legal review of software obligations and operational workflows before release; do not claim regulatory approval.

## Delivery
Orchestrator adds this vertical to PRD, architecture, database design, roadmap and tracker without disrupting current phases. Backend owns schema, policies and shared-engine integration; frontend owns consistent UI and onboarding; QA verifies licence gates, expiry, conversions, prescriptions, audit and tenant isolation. Run regression tests and build. Update docs and agent memory, commit and push every QA-validated task to main, verify remote success before continuing. No production activation until compliance gates are satisfied.
