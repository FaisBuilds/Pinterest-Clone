# AGENTS.md — Engineering Rules for AI-Generated Code

These rules are derived from `docs/PRD.md` (Section 9, with architectural and security constraints from Sections 7 and 8) and apply to all AI-assisted changes in this repository.

## 1. Workflow and Collaboration Rules

1. **One feature per prompt, on its own branch, merged through a pull request.** Keep changes tightly scoped to the requested milestone or feature. Do not mix unrelated features or refactors.
2. **Ask for a plan before code.** Always present a concise, concrete implementation plan and wait for explicit approval before modifying or creating files.
3. **No `any`, no disabled lint rules, no secrets in the repository.**
   - TypeScript strict mode (`strict: true`, `noUncheckedIndexedAccess: true`) is mandatory. Never use `any`.
   - Never add `eslint-disable`, `@ts-ignore`, or `@ts-expect-error` to silence errors; fix the root cause instead.
   - Never commit real API keys, tokens, service-role keys, or `.env.local` files. Keep only placeholder values in `.env.example`.
4. **Every feature ships with tests. Lint, type check, tests, and build must pass in CI.**
   - Run and verify `pnpm run lint`, `pnpm run format:check`, `pnpm run typecheck`, `pnpm run test`, `pnpm run build`, and `pnpm run test:e2e` before considering work complete.
   - Unit tests cover business logic, status rules, and Zod validation (`tests/unit/`).
   - Integration tests cover access policies and data-layer rules (`tests/integration/`).
   - Playwright E2E tests cover key user journeys (`tests/e2e/`).
5. **Database changes only through migration files.**
   - All schema, index, function, and Row Level Security (RLS) policy changes must be written as versioned SQL migrations under `supabase/migrations/`. Never make ad-hoc manual dashboard schema changes without a corresponding migration.
6. **Use Conventional Commits.**
   - Follow `<type>(<scope>): <description>` (e.g., `chore(setup): scaffold nextjs app`, `feat(auth): add email signup`, `fix(pins): validate upload mime type`, `test(hom): verify status transition rules`).
7. **Review and understand every change before merging.**
   - Keep diffs readable, small, and easy to explain during review and demonstration.

## 2. Architecture and Security Boundaries (PRD Sections 7–8)

- **Folder structure**:
  - `src/app/` — Next.js App Router routes and layouts
  - `src/components/` — shared UI components (`src/components/ui/` for shadcn/ui)
  - `src/features/` — domain modules (`auth`, `pins`, `boards`, `search`, `verification`)
  - `src/lib/` — Supabase clients (`src/lib/supabase/`), validation (`src/lib/validation/`), utilities (`src/lib/utils.ts`)
  - `supabase/` — SQL migrations (`migrations/`) and seed scripts (`seed/`)
  - `tests/` — `unit/`, `integration/`, `e2e/`
  - `docs/` — `PRD.md`, `PROMPTS.md`
- **Data access**:
  - Server Components read data; Server Actions perform writes.
  - Keep database access in a dedicated data layer, separate from UI components.
  - Enable Row Level Security (RLS) on every table. Users must never be able to set their own `role` or a pin's `status`.
  - Keep `SUPABASE_SERVICE_ROLE_KEY` strictly server-only (`src/lib/supabase/admin.ts` with `import "server-only"`). Never expose it to client code.
- **Validation and filtering**:
  - Validate all user input on the server with Zod. Check uploaded file types by content, not file extension.
  - Human-Only Mode filtering must happen in the database query, never only in the browser.

## 3. Prompt Log Format (`docs/PROMPTS.md`)

Record every prompt used to build the product in `docs/PROMPTS.md` with:

- Number
- Date
- Tool and model
- Goal
- Exact prompt
- Result summary
- Problems found
- Follow-up prompt
- Commit link

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
