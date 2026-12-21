# Agent Communication Log

This is a durable handoff and decision-notification log. It is not a live chat transport and must not be used to fabricate agent messages.

## Logging rules

- Record only real messages, actual orchestrator-mediated handoffs, acknowledgements, and material coordination events.
- Identify the sender/recipient by actual runtime identity when available; otherwise use the role and explicitly label the handoff **Orchestrator-mediated**.
- Keep entries concise and actionable.
- Link the related task, contract, decision or blocker.
- Do not log secrets, tokens, credentials, customer records or sensitive personal information.
- Do not add routine status noise. Use `docs/tasks.md` for current task status.

## Entries

No agent-to-agent messages or acknowledgements have been recorded in this file yet. This is an empty initial log, not evidence that agents have communicated.
