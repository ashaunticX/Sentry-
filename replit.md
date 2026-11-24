# SENTRY

AI-powered Gmail intelligence: classify and summarize unread messages, then prepare editable replies as Gmail drafts.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/sentry run dev` — frontend (run via its managed workflow)
- `pnpm --filter @workspace/api-server test` — backend unit tests
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/sentry` — React frontend, public labeled demo and protected app pages.
- `artifacts/api-server/src/routes` — authenticated, user-scoped APIs.
- `lib/db/src/schema` — Drizzle tables; `lib/db/drizzle` — generated SQL migration history.
- `lib/api-spec/openapi.yaml` — API contract; regenerate clients after editing.
- `docs/GMAIL_SETUP.md` — Google OAuth setup, permissions, and verification boundaries.

## Architecture decisions

- Keep the starter's Express/TypeScript API rather than adding a separate Python backend. This avoids two application servers and preserves shared typed contracts.
- Clerk account sign-in is separate from per-user Google OAuth for Gmail.
- Gmail OAuth uses builder-configured credentials, not a single shared connector account, because each SENTRY user needs their own isolated mailbox.
- Public demo content must be clearly identified and never used as a fallback for a signed-in user's data.
- Managed production database schema changes are applied by Publish, not by startup DDL or custom migration hooks.

## Product

Overview, priority inbox, searchable messages and summaries, contextual reply generation, editable local drafts, Gmail draft create/update, actual-record analytics, account and privacy settings.

## User preferences

- SENTRY must never send emails automatically. Do not add a send endpoint or send workflow. Sending stays under the user's control inside Gmail.
- Never present a sample preview or untested integration as a completed live workflow.
- Do not mark messages read, delete, archive, or change Gmail labels.
- Gmail connection is part of signup onboarding, before the dashboard. Each user must approve their own Gmail access; choosing to connect later is remembered per account.

## Gotchas

- Configure the four Gmail variables documented in `docs/GMAIL_SETUP.md`; missing credentials produce setup errors, not fake responses.
- Use a dedicated stable token-encryption key, never the session secret.
- Keep account-scoped queries behind server authorization and clear client caches when auth changes.
- Do not log provider error objects, complete messages, OAuth codes, or tokens.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
