# Historical Repository Audit — Superseded

This audit describes the repository before the clean rebuild and must not be used as a description of the current application state.

The old frontend implementation and Supabase Edge Function source were removed from branch `rebuild/clean-foundation`. Runtime manifests and Vite/TypeScript configuration were also removed. The branch currently has no runnable application.

The historical database assets remain:
- 30 SQL migration files under `supabase/migrations/`
- `supabase/config.toml`
- `supabase/seed.sql`

All migration file hashes were compared with `main` and are unchanged on the rebuild branch. This does not establish that the hosted database has applied those migrations or that the schema is secure/compatible.

For current status, see [context.md](context.md). For the new product and engineering baseline, see [PRD.md](PRD.md), [ARCHITECTURE.md](ARCHITECTURE.md), [database.md](database.md), and [implementation-plan.md](implementation-plan.md).
