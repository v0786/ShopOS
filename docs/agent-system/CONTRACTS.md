# Shared API, Data and Integration Contracts

This file records cross-role agreements for the active implementation phase. It is a contract register, not proof that an API or feature already exists.

## Rules

- Inspect the actual repository before adding a contract.
- Assign one owner for each shared contract.
- Mark every entry **Proposed**, **Agreed**, **Implemented**, **Verified**, or **Deprecated**.
- Frontend and Backend must acknowledge the same contract before parallel implementation.
- QA defines tests against the agreed behavior before implementation is considered complete.
- A contract change requires notifying all known consumers and recording compatibility/migration impact.
- Never copy secrets or real customer data into this document.

## Contract register

No new contracts have been agreed by this coordination-system setup. Add entries only after the relevant feature team reviews the actual code and reaches agreement.

## Contract template

### [Contract name]

- **Status:** Proposed / Agreed / Implemented / Verified / Deprecated
- **Feature / PRD phase:**
- **Owner:**
- **Frontend consumer(s):**
- **Backend provider:**
- **Database tables / migrations:**
- **Request/input:**
- **Response/output:**
- **Validation:**
- **Error semantics:**
- **Authentication / organization / branch authorization:**
- **Transaction / idempotency behavior:**
- **Compatibility and rollout:**
- **QA scenarios:**
- **Acknowledgements:** Frontend / Backend / QA / Architect
- **Evidence:** source paths, tests, PR or commit
