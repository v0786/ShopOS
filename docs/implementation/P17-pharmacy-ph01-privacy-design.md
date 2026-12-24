# P17 PH01 — Pharmacy privacy, consent and regulatory design

**Task:** PH01 — Pharmacy privacy, consent and regulatory design  
**Phase:** P17 — Pharmacy  
**Status:** **CONFIRMED** — owner confirmed the regulatory scope as documented on 2026-12-24 ([D-015](../agent-system/DECISIONS.md)): Drugs and Cosmetics Act 1940 / Rules 1945 (Schedule H/H1/X controls), retention default 2 years from dispensing, e-pharmacy out of scope, production activation default OFF until licence verification. QA acknowledgment is sequential (single-device harness; disclosed). Synthetic data only for development/testing.  
**Date:** 2026-12-24 (confirmed same day)  
**Dependencies:** F02, A03, E16, E17, Z00 (all complete)

## 1. Purpose and boundary

PH01 defines the pharmacy privacy, consent, role, retention and audit framework for the ShopOS Pharmacy workspace. It is the gate for all subsequent pharmacy tasks (PH02–PH06): no medicine catalogue, no prescription capture, no regulated sale controls, no pharmacy billing and no pharmacy export may be enabled until PH01 is reviewed and the applicable regulatory scope is confirmed with the owner / a qualified pharmacy and legal advisor.

This document records the design decisions. It is **not** implementation approval and does not enable e-pharmacy, online medicine delivery, prescribing, AI diagnosis, or real patient/medicine data.

## 2. Scope — in and out

**In scope:**
- Administrative retail pharmacy workflow: medicine catalogue, batch/expiry tracking, prescription capture and validation, regulated sale controls, pharmacy billing via shared E06–E08.
- Pharmacy role matrix (pharmacist, clinic/admin/owner, dispenser, staff), least privilege, and segregation of prescription/dispensing records from ordinary CRM.
- Patient/customer consent capture, withdrawal and recording; retention windows; sensitive audit logging for dispensing events.
- RLS policies and entitlement gating so pharmacy data stays within the pharmacy tenant/branch.
- Production activation gating: default OFF, enabled only after licensing/compliance verification.

**Out of scope (explicitly not implemented by PH01):**
- Real patient records, real prescriptions or real medicine inventory (synthetic fixtures only in tests).
- E-pharmacy / online sale and delivery of medicines, telemedicine, AI diagnosis or treatment decisions.
- Regulatory certification or legal compliance claims.
- Cross-tenant pharmacy data sharing.
- Production activation of regulated workflows (default OFF until compliance verified).

## 3. Pharmacy role and data matrix

| Role | Can register customer/patient | Can manage medicine catalogue | Can receive stock/batches | Can capture prescription | Can dispense restricted medicine | Can view pharmacy records | Can bill pharmacy sale | Can access exports |
|------|------------------------------|------------------------------|---------------------------|--------------------------|----------------------------------|---------------------------|------------------------|--------------------|
| Pharmacy owner/admin | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes (aggregated, privacy-safe) |
| Pharmacist | Yes | Yes | Yes | Yes | Yes (restricted per Schedule) | Yes (own branch) | Yes | No |
| Dispenser / staff | No | No | Yes (receive only) | No | No (pharmacist only) | No (demographics only) | Yes (billing only) | No |
| Staff / technician | No | No | No | No | No | No | No | No |

Rules:
- Prescription and dispensing records are **segregated from ordinary CRM**. CRM holds contact/history/ledger for billing only; prescription records live in pharmacy-domain tables (`pharmacy_prescriptions`, `pharmacy_dispensing_events`) with separate RLS.
- No role may escalate itself; role changes are audited (E16).
- A deactivated membership loses all access immediately (enforced by E03/E04 foundation).
- Dispensing of Schedule H/H1/X medicines requires a recorded valid prescription (server-enforced, not UI-only).

## 4. Consent model

Consent is captured per customer/patient at registration and can be updated or withdrawn:

- `consent_type`: `treatment`, `marketing`, `data_sharing`, `sms_reminder`
- `granted: boolean`, `granted_at: timestamptz`, `withdrawn_at: timestamptz | null`
- `source`: `registration`, `pharmacy_desk`, `portal`
- `version: text` — consent form version, immutable once recorded
- Each consent change appends an audit event (E16); previous rows are never overwritten (append-only ledger pattern).

Consent enforcement:
- Appointment/reminder messages (E13 sandbox) require `sms_reminder` consent; no consent → no reminder.
- Pharmacy exports/reports (E14) never include patient identities unless the requesting role is entitled and consent allows.
- Withdrawal is effective immediately and is itself audited.

## 5. Data minimization and retention

Collected pharmacy data is limited to what the administrative workflow requires:

- Customer/patient: name, phone, email (optional), date of birth, gender, address (optional), emergency contact, registration date, consent records.
- Medicine: name, salt/composition, strength, dosage form, Schedule classification (H/H1/X/OTC), HSN code, manufacturer, requires_prescription flag, batch number, expiry date, quantity.
- Prescription: prescriber name, prescriber registration number, patient details, medicine details, quantity, issue date, expiry, status.
- Dispensing event: linked prescription, medicine, batch number, expiry date, quantity dispensed, pharmacist actor, timestamp.

Retention:
- Pharmacy records retained per the retention window confirmed during regulatory review (default: 2 years minimum from dispensing for prescription/sales records under Drugs and Cosmetics Rules, 1945 — to be confirmed).
- Expired records are soft-archived (E17 pattern), not hard-deleted; an audit event records the archive.
- No credit-card, government ID or biometric data is stored by default.

## 6. Sensitive audit (E16)

All pharmacy read/write actions append an immutable audit event:

- actor (auth.uid-derived, never client-supplied), action, entity type, entity id, organization, store, reason, timestamp.
- `audit_events` is append-only; UPDATE/DELETE is rejected by trigger (E16 foundation).
- Direct client writes to pharmacy tables are denied by RLS; all mutations go through trusted RPCs.
- Cross-tenant reads of pharmacy records are denied; branch isolation enforced via composite FK `(organization_id, store_id)`.
- Dispensing events are immutable once recorded; corrections use explicit reversal/credit-note rows (E08 pattern), never silent overwrite.

## 7. Registry and navigation contract (pre-UI)

Before any pharmacy UI is built:

- Industry `pharmacy` registered in `src/modules/workspace/index.ts` (`INDUSTRIES`) with default modules — **to be added** (default: `['catalogue', 'stock', 'sales', 'crm']`).
- Pharmacy routes: `/pharmacy` (dashboard), `/pharmacy/medicines`, `/pharmacy/prescriptions`, `/pharmacy/dispensing`.
- Module gates: `catalogue` (medicine list), `stock` (batch/expiry/receiving), `sales` (dispensing/billing), `crm` (customer demographics, consent).
- Dispenser restricts to stock receiving + billing; no prescription capture or restricted medicine dispensing. Pharmacist restricts to own branch's prescription/dispensing records.
- Production activation flag: default OFF; gated on compliance verification before PH06 acceptance.

## 8. Regulatory scope — open decision

**Owner/qualified advisor decision required before PH01 is marked DONE:**

- Applicable pharmacy/drug regulation for the target region (India: Drugs and Cosmetics Act, 1940 and Drugs and Cosmetics Rules, 1945 — Schedule H/H1/X controls, prescription requirements, record retention).
- Whether e-pharmacy/online medicine delivery is in scope — currently **out of scope and not activated**.
- Retention window and consent form versioning requirements.
- Production activation criteria: licence verification, premises drug sale licence validity, authorised pharmacist credentials where required.

Until this decision is recorded, PH01 remains "proposed" and pharmacy workflows remain inactive (default-safe). Independent planning and UI prototypes may proceed using typed synthetic fixtures only.

## 9. What PH01 does NOT do

- No real patient/medicine data in test environments or logs (synthetic fixtures only).
- No unrestricted pharmacy records for cashier/dispenser.
- No imported second pharmacy auth/DB.
- No compliance claim before review.
- No e-pharmacy / online medicine delivery / prescribing / AI diagnosis.
- No production activation of regulated workflows (default OFF).

## 10. Exit criteria for PH01

- This design document recorded in `docs/implementation/`.
- Pharmacy role matrix, consent model, retention policy and sensitive audit rules documented above.
- Registry/navigation contract agreed (pharmacy industry + routes planned).
- Regulatory scope decision recorded by owner / qualified advisor (blocker until resolved).
- Independent QA acknowledges the design; no code shipped for pharmacy workflow yet.

---

## Decision record

| Decision | Owner | Date | Status |
|----------|-------|------|--------|
| Pharmacy role matrix (owner/admin, pharmacist, dispenser, staff) | Product | 2026-12-24 | Proposed |
| Consent captured per customer, append-only, withdrawable | Product | 2026-12-24 | Proposed |
| Prescription/dispensing records segregated from CRM; separate RLS tables | Backend | 2026-12-24 | Proposed |
| Production activation default OFF until compliance verified | Security | 2026-12-24 | Proposed |
| Regulatory scope / applicable law confirmed | Owner | 2026-12-24 | **CONFIRMED as documented (D-015)** |
