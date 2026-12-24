# P14 I02 — Messaging / payment / OTP adapter review

**Task:** I02 — Messaging/payment/OTP adapter review
**Phase:** P14 — Integrations and offline
**Status:** **Decision RECORDED** — owner chose "keep sandbox for now" (2026-12-24, [D-016](../agent-system/DECISIONS.md)). Live channels and OTP deferred; I02 complete on this basis. No real messages may be sent without later explicit owner approval + staging verification (I05).
**Date:** 2026-12-24
**Dependencies:** E13 (DONE), E18 (DONE), Z00 (DONE)

## 1. Current verified state (code audit 2026-12-24)

- **E13 notifications** (`src/modules/notifications/service.ts` +
  `20261227000006` migration): outbox with `enqueue_notification_outbox` RPC,
  channels `whatsapp | sms | email | in_app`, dedupe keys, max-attempts,
  consent suppression (`notification_consents`). The only delivery adapter is
  `sandboxNotificationAdapter` — it deliberately performs **zero network
  calls**. No live provider is wired.
- **E18 integrations** (`src/modules/integrations/service.ts` + same
  migration): `integration_adapters` / `integration_events` tables,
  `record_integration_event` RPC with dedupe, and a constant-time
  HMAC-SHA256 webhook verifier (`verifyWebhookHmacSha256`). Adapter mode is
  typed `'disabled' | 'sandbox'` only.
- **Payment**: subscription payment provider decision is tracked separately in
  S02 (`docs/implementation/S02-payment-provider-decision-review.md`). No
  payment adapter code exists in the current repository.

## 2. Adapter decisions required from the owner

### 2.1 Messaging (WhatsApp / SMS) — I02 core decision

| Candidate | Notes | Owner decision |
|---|---|---|
| WhatsApp Cloud API (Meta) | Official Business API; template approval required; per-conversation pricing | Deferred |
| SMS aggregator (e.g. MSG91, Twilio) | DLT registration required in India for transactional/promotional SMS; per-SMS pricing | Deferred |
| Email (Resend/SES/SMTP) | Cheapest; good for invoices/receipts; no OTP-grade delivery guarantees | Deferred |
| Keep sandbox only | Zero cost/risk; blocks real reminders and OTP | **CHOSEN (owner, 2026-12-24)** |

Required for any live channel (all PENDING owner input):
1. Provider account + KYC/business verification.
2. **Sandbox/test credentials** placed in the staging environment (DEP01) only —
   never in the repository or client build.
3. Approved message templates per channel (WhatsApp template approval; DLT
   entity/template registration for SMS).
4. Opt-in/consent policy confirmation: E13 `notification_consents` already
   enforces suppression; owner confirms which channels require explicit
   opt-in and the consent-capture UX copy.
5. Rate limits, retry policy and cost ceiling acceptance.

### 2.2 OTP / verification

No OTP adapter exists yet. Options: provider-native (WhatsApp/SMS OTP via the
messaging provider above) or a dedicated OTP service. Decision blocked on 2.1
channel choice. Until decided, OTP remains **not implemented**; auth uses
Supabase Auth email/password only (E01, verified).

### 2.3 Payment

Defer to S02 decision (see S02 review document). I02 records only that no
payment adapter is wired in the current tree and none may be added before the
S02 owner approval.

## 3. Hard rules (unchanged)

- **No sending real messages without explicit owner approval** and staging
  verification (I05 acceptance).
- Provider secrets live only in environment configuration of the approved
  hosting (DEP01/DEP02); repository secret scans must stay clean (F05/Q02).
- All live adapters must reuse the E13 outbox (dedupe, attempts, audit) and the
  E18 HMAC webhook verification boundary — no parallel notification pipeline.
- Consent suppression stays server-enforced; withdrawal is immediate.

## 4. Exit criteria for I02

- Owner records answers to §2.1 (channel + provider), §2.2 (OTP approach or
  explicit deferral), and §2.3 pointer to the S02 decision.
- Sandbox/test credentials available in staging for I05 sandbox verification.
- This review updated with the recorded decisions; live adapter implementation
  scheduled as a child slice of I05 only after approval.