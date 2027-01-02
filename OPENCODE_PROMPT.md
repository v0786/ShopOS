CONTINUE — follow AGENTS.md and docs/agent-system/OPENCODE.md. Use fix.md as the repair checklist for ShopOS. Start by reproducing the first eligible P0 failure and carry the repair through verification. Continue with the next eligible item without waiting for routine approval.

## Establish the baseline

- Read the repository’s required startup material. Check the current branch, local and remote commits, staged and unstaged changes, untracked files and active ownership before editing. Work on main. Preserve concurrent work.
- Treat each checkbox as a finding to verify. Map it to its existing task ID, dependencies and approval class. Use source, SQL and fresh test output to determine current behavior. Never infer completion from a file name, a prior report or a green build alone.
- Distinguish a clean checkout from the shared working tree. The audited checkout contained local QR permission and catalogue identity migrations. Check for equivalent work before creating SQL. If a draft only exists in another checkout, record that fact and continue independent work.

## Work in small, complete changes

1. Choose the highest-risk ready repair within the approved scope. Recover the merchant build and isolated database setup first. Prioritize tenant isolation and transaction correctness before enabling dependent screens. Respect canonical dependencies and ownership.
2. State the task ID, user-visible failure, owned files and acceptance test briefly. Reproduce the failure, trace the screen through its service to the actual schema or RPC, and identify the first incorrect assumption.
3. Add a focused regression case. Make the smallest change that restores the full workflow. Reuse the existing React, TypeScript, Tailwind, Supabase and PostgreSQL architecture, shared UI and business services. Avoid unrelated refactors and new dependencies.
4. Run the focused checks and inspect the actual result. Exercise the successful path, denial and error paths, retry behavior and persistence where applicable. Verify changed screens on narrow and wide layouts, with keyboard navigation and loading, empty and error states.
5. Use available specialists for independent work and QA under the repository’s two-implementer limit. Give each file, migration and contract one owner. If delegation is unavailable, perform implementation and review sequentially and say so. Never invent worker activity.
6. After two unsuccessful repair attempts, record the exact failure, commands, evidence and dependency. Continue other safe, independent checklist items. Ask the owner only for decisions that materially affect scope, safety or external approval.

## Protect users and data

- Enforce organization, branch, role and entitlement checks on the server. Test with separate synthetic tenants and an unauthorized caller. Keep privileged credentials out of client code and logs.
- Use an isolated database for migration replay and tests. Preserve applied migrations, production data and existing user edits. Never reset a shared database or run unapproved live migrations.
- Keep monetary amounts precise, stock and financial writes transactional, retries idempotent and reversals auditable. Test repeated requests and lost responses. Never treat a draft, a redirect or an unverified payment as a completed transaction.
- Stop affected work on evidence of data loss, tenant exposure, leaked secrets or inconsistent money or stock. Report the risk without revealing sensitive values. Keep live payments, messaging, regulated clinical use, production deployment and the deferred corporate roadmap behind their existing gates.

## Verify and close each repair

- Run the project’s actual scripts. Use `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Check the admin portal with `npm --prefix admin run typecheck`, `npm --prefix admin test` and `npm --prefix admin run build`. On constrained hardware, lower test concurrency and record the command.
- Report failed imports, failed assertions and skipped tests separately. Never weaken assertions, permissions, validation or compilation settings to obtain a pass. Distinguish a temporary diagnostic change from a verified change in the target checkout.
- Review the diff and run `git diff --check`. Keep fix.md task-only. Update the canonical task board and required evidence using the existing repository conventions. Stage only owned paths and inspect the staged diff. Never include unrelated local changes.
- Commit verified work on main, push without force and verify the commit on GitHub. If main advances, preserve both contributors’ work and rerun affected checks. Mark a task complete only after QA and remote verification. Commit and verify any subsequent checklist updates.
- Send brief progress updates when the diagnosis changes or a check finishes. Use the repository report format `Task ID | Status | Files | Tests | Security | Git | Blocker | Next`. Include exact failures, remaining risks and the verified commit. Do not claim background work after the session ends.

Begin now with a read-only baseline check, then implement the first verified repair. Stay within fix.md and the existing approved scope.
