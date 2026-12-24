# P10 C01 — Clinic privacy and consent design

**Task:** C01 — Clinic privacy and consent design  
**Phase:** P10 — Clinic  
**Status:** **CONFIRMED** — owner confirmed the regulatory scope as documented on 2026-12-24 ([D-015](../agent-system/DECISIONS.md)): India DPDP Act 2023 + clinical establishment/medical records rules, retention default 7 years, telemedicine/AI diagnosis out of scope. QA acknowledgment is sequential (single-device harness; disclosed). Production activation of regulated clinical workflows remains a separate owner gate.  
**Date:** 2026-12-23 (confirmed 2026-12-24)  
**Dependencies:** F02, A03, E16, E17, Z00 (all complete)

## 1. Purpose and boundary

C01 defines the clinic privacy, consent, role, retention and audit framework for the ShopOS Clinic workspace. It is the gate for all subsequent clinic tasks (C02–C05): no clinical records, no doctor/patient scheduling, no clinical billing and no clinical export may be enabled until C01 is reviewed and the applicable regulatory scope is confirmed with the owner / a qualified healthcare privacy advisor.

This document records the design decisions. It is **not** implementation approval and does not enable telemedicine, AI diagnosis, medicine dispensing, or real patient data.

## 2. Scope — in and out

**In scope:**
- Administrative clinic workflow: patient registration, doctor availability, appointment queue, clinician-authored visit and prescription records, consultation billing.
- Clinical role matrix (receptionist, doctor/clinician, clinic admin/owner), least privilege, and segregation of clinical records from ordinary CRM.
- Patient consent capture, withdrawal and recording; retention windows; sensitive audit logging.
- RLS policies and entitlement gating so clinical data stays within the clinic tenant/branch.

**Out of scope (explicitly not implemented by C01):**
- Real patient records or real clinician notes (synthetic fixtures only in tests).
- Telemedicine, video consultations, e-prescribing to pharmacies, AI diagnosis or treatment decisions.
- Regulatory certification or legal compliance claims.
- Cross-tenant clinical data sharing.

## 3. Clinical role and data matrix

| Role | Can register patients | Can book/reschedule | Can view patient list | Can author visit/prescription | Can view clinical records | Can bill consultation | Can access exports |
|------|----------------------|---------------------|-----------------------|-------------------------------|---------------------------|-----------------------|--------------------|
| Clinic owner/admin | Yes | Yes | Yes | Yes | Yes | Yes | Yes (aggregated, privacy-safe) |
| Doctor / clinician | Yes | Yes (own) | Yes | Yes (own patients) | Yes (own patients) | No (receptionist/biller) | No |
| Receptionist | Yes | Yes | Yes | No | No (demographics only) | Yes | No |
| Staff / technician | No | No | No | No | No | No | No |

Rules:
- Clinical records (visit notes, prescriptions) are **segregated from ordinary CRM**. CRM holds contact/history/ledger for billing only; clinical records live in clinic-domain tables (`clinic_visits`, `clinic_prescriptions`) with separate RLS.
- No role may escalate itself; role changes are audited (E16).
- A deactivated membership loses all access immediately (enforced by E03/E04 foundation).

## 4. Consent model

Consent is captured per patient at registration and can be updated or withdrawn:

- `consent_type`: `treatment`, `marketing`, `data_sharing`, `sms_reminder`
- `granted: boolean`, `granted_at: timestamptz`, `withdrawn_at: timestamptz | null`
- `source`: `registration`, `clinic_desk`, `portal`
- `version: text` — consent form version, immutable once recorded
- Each consent change appends an audit event (E16); previous rows are never overwritten (append-only ledger pattern).

Consent enforcement:
- Appointment reminders (E13 sandbox) require `sms_reminder` consent; no consent → no reminder.
- Clinical exports/reports (E14) never include patient identities unless the requesting role is entitled and consent allows.
- Withdrawal is effective immediately and is itself audited.

## 5. Data minimization and retention

Collected clinical data is limited to what the administrative workflow requires:
- Patient: name, phone, email (optional), date of birth, gender, address (optional), emergency contact, registration date, consent records.
- Visit: patient, doctor, scheduled/actual times, reason, status, clinician notes (free text, clinician-authored only).
- Prescription: visit, medicine name, dosage, duration, instructions, clinician, issued at.

Retention:
- Clinical records retained per the retention window confirmed during regulatory review (default: 7 years from last visit for adult patients; longer for minors per applicable law — to be confirmed).
- Expired records are soft-archived (E17 pattern), not hard-deleted; an audit event records the archive.
- No credit-card, government ID or biometric data is stored by default.

## 6. Sensitive audit (E16)

All clinical read/write actions append an immutable audit event:
- actor (auth.uid-derived, never client-supplied), action, entity type, entity id, organization, store, reason, timestamp, IP/device context where available.
- `audit_events` is append-only; UPDATE/DELETE is rejected by trigger (E16 foundation).
- Direct client writes to clinical tables are denied by RLS; all mutations go through trusted RPCs.
- Cross-tenant reads of clinical records are denied; branch isolation enforced via composite FK `(organization_id, store_id)`.

## 7. Registry and navigation contract (pre-UI)

Before any clinic UI is built:
- Industry `clinic` is registered in `src/modules/workspace/index.ts` (`INDUSTRIES`) with default modules `['appointments', 'crm', 'sales']` — **already present**.
- Clinic routes: `/clinic` (dashboard/queue), `/clinic/patients`, `/clinic/visits`, `/clinic/prescriptions`.
- Module gates: `appointments` (queue/booking), `crm` (patient demographics, consent), `sales` (consultation billing).
- Receptionist restricts to demographics + billing; no clinical record search. Doctor restricts to own patients' clinical records.
- The `appointments` dashboard widget (`'Scheduled visits'` / `'Bookings'` / `'Appointments'`) returns only IST timestamp and status for clinic workspaces — **already enforced by U04 contract**.
- Clinic CRM search never exposes customer identities to non-entitled roles — **already enforced by U04 contract**.

## 8. Regulatory scope — open decision

**Owner/qualified advisor decision required before C01 is marked DONE:**
- Applicable healthcare/clinical data regulation for the target region (e.g. India's Digital Personal Data Protection Act, clinical establishment rules, medical records retention).
- Whether any regulated activity (telemedicine, e-pharmacy, AI diagnosis) is in scope — currently **out of scope and not activated**.
- Retention window and consent form versioning requirements.

Until this decision is recorded, C01 remains "proposed" and clinic workflows remain inactive (default-safe). Independent planning and UI prototypes may proceed using typed synthetic fixtures only.

## 9. What C01 does NOT do

- No real patient data in test environments or logs (synthetic fixtures only).
- No unrestricted clinic records for cashier/receptionist.
- No imported Firebase or second hospital auth/DB.
- No compliance claim before review.
- No medicine dispensing / telemedicine / AI diagnosis.

## 10. Exit criteria for C01

- This design document recorded in `docs/implementation/`.
- Clinical role matrix, consent model, retention policy and sensitive audit rules documented above.
- Registry/navigation contract agreed (clinic industry + routes present).
- Regulatory scope decision recorded by owner / qualified advisor (blocker until resolved).
- Independent QA acknowledges the design; no code shipped for clinical workflow yet.

---

## Decision record

| Decision | Owner | Date | Status |
|----------|-------|------|--------|
| Clinical role matrix (owner/admin, doctor, receptionist, staff) | Product | 2026-12-23 | Proposed |
| Consent captured per patient, append-only, withdrawable | Product | 2026-12-23 | Proposed |
| Clinical records segregated from CRM; separate RLS tables | Backend | 2026-12-23 | Proposed |
| Regulatory scope / applicable law confirmed | Owner | 2026-12-24 | **CONFIRMED as documented (D-015)** |
