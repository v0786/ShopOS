# HEALTHCARE_BACKEND_GAPS.md

Status: 2026-12-26. Frontend healthcare work is demo-safe/incremental only. No healthcare backend schema/RPC was added.

## Missing backend capabilities (do not fake as production)

- Patient master/clinical records (UHID generation policy, demographics, allergies, history, consent) with RLS-reviewed tables/RPCs.
- Clinical encounter/notes/SOAP/vitals storage with audit and role boundaries.
- Prescription records as regulated documents (doctor identity, signature workflow, print/release controls) — demo preview only.
- Diagnostic order lifecycle (order, sample collection, accession/barcode, specimen tracking, worklist, result entry, verification, release, rejection/recollection).
- Diagnostic test master backend (reference intervals per method/population, prep instructions, pricing, branch availability, review workflow).
- LIS/RIS report PDFs/templates with watermark/release state and authorized access.
- Radiology imaging storage/DICOM integration (viewer is placeholder only).
- IPD admission/bed/ward/room/transfer/discharge state machine with concurrency-safe allocation.
- Insurance/TPA/preauth/claim settlement workflows.
- Patient portal identity mapping (patient auth) and scoped document access.
- Audit/compliance controls for regulated clinical modules (pharmacy dispensing, lab reporting, hospital clinical ops).

## Frontend handling rule
- Use typed fixtures/local demo state only when backend is missing.
- Label clearly: `DEMONSTRATION — NOT VALID FOR CLINICAL USE` where clinical documents appear.
- Never store real patient data in browser storage.
- Block/disable real regulated actions.
