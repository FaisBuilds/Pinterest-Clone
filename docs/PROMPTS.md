# Prompt Log

Record of every prompt used to construct Pinboard (per `docs/PRD.md`, Section 9).

---

### Prompt #1

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Complete Milestone M0 (project scaffolding, tooling, CI, Supabase SSR setup, and `AGENTS.md`).
- **Exact prompt:**
  > Read docs/PRD.md. We are doing milestone M0 only.
  >
  > First show me your plan and wait for approval.
  >
  > Then:
  >
  > 1. Scaffold Next.js (App Router, TypeScript strict) with Tailwind and shadcn/ui, using the folder structure in section 7.2.
  > 2. Set up ESLint, Prettier, Vitest and Playwright with one passing test each.
  > 3. Add a GitHub Actions workflow that runs lint, type check, tests and build.
  > 4. Set up Supabase clients with @supabase/ssr and add .env.example. Never commit real keys.
  > 5. Write AGENTS.md from the rules in section 9.
  >
  > Do not build any features.
- **Result summary:** Proposed plan, confirmed `pnpm` and moving `PRD.md` into `docs/PRD.md`, scaffolded Next.js 16.5.3 (App Router, TypeScript strict + `noUncheckedIndexedAccess`), Tailwind CSS v4, shadcn/ui, ESLint/Prettier/Vitest/Playwright with passing starter tests, GitHub Actions CI, `@supabase/ssr` client helpers (using Next.js 16 `src/proxy.ts` convention), `.env.example`, and `AGENTS.md`.
- **Problems found:** Initial `create-next-app` in `/tmp` linked `node_modules` to `/tmp/.pnpm-store`, causing a store mismatch during `shadcn init`; resolved by reinstalling `node_modules` in the project directory. Also reset an unwanted scaffold commit from `create-next-app`.
- **Follow-up prompt:** `use pnpm and move prd.md to docs/PRD.md`
- **Commit link:** `<fill in after committing>`

---

### Prompt #2

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Trim `docs/PRD.md` to core scope and a lean Human-Only Mode.
- **Exact prompt:**
  > Cut PRD.md to: auth, pin upload, feed, pin detail, search, boards, a basic profile and Human-Only Mode.
  > Keep Human-Only Mode lean: upload declaration, metadata AI check, one proof image, admin approve/reject, and the feed toggle.
  > Remove reports, follows, comments, Google sign-in, resubmission and the moderation log.
  > Keep the security, testing, CI and prompt log rules.
  > Don't write code yet. Show me the updated PRD first.
- **Result summary:** Reviewed every section of `docs/PRD.md`, removed `reports`, `follows`, `moderation_log`, comments, Google sign-in, and verification resubmissions, updated `verification_requests` to single `proof_path` + `unique(pin_id)`, presented the trimmed PRD for approval, and saved it upon confirmation.
- **Problems found:** None.
- **Follow-up prompt:** `yes`
- **Commit link:** `<fill in after committing>`

---

### Prompt #3

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Author SQL migrations for all tables, indexes, storage buckets, column/trigger protections, and RLS policies with adversarial integration tests.
- **Exact prompt:**
  > Write migrations for every table in section 7.3, the indexes, storage buckets and RLS policies.
  > Users must not be able to set role or status on insert or update. RLS alone does not restrict columns,
  > so use column privileges or triggers. Private boards and proof files must be unreadable to other users.
  > Add integration tests that try to break each of these rules.
- **Result summary:** Created 4 SQL migrations under `supabase/migrations/` (tables/constraints/search triggers/indexes, column `REVOKE`/`GRANT` + `BEFORE INSERT OR UPDATE` defense-in-depth triggers + admin RPC, RLS policies on all 7 tables, and 4 Storage buckets with RLS), plus `tests/integration/rls-security.test.ts` (17 adversarial tests) and `tests/unit/migrations.test.ts`. After installing the Supabase MCP plugin, created the `Pinterest-clone` Supabase project, applied all migrations, added migration #5 to clear Supabase security/performance advisor warnings (moving internal `SECURITY DEFINER` helpers to a non-exposed `private` schema and indexing `verification_requests.reviewer_id`), and verified 17/17 live HTTP RLS/Storage attack tests passing.
- **Problems found:** Supabase security advisors flagged `SECURITY DEFINER` functions in `public` receiving default `anon`/`authenticated` `EXECUTE` grants; resolved via migration #5 moving internal helpers to `private` schema and restricting `review_verification_request` to `service_role`.
- **Follow-up prompt:** `yes go on` → `do it`
- **Commit link:** `<fill in after committing>`

---

### Prompt #4

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Implement Milestone M1 (Authentication and basic profiles: AUTH-1 to AUTH-4).
- **Exact prompt:**
  > Move to M1
- **Result summary:** Implemented Zod validation (`src/lib/validation/auth.ts`) with reserved-route checks, open-redirect defense (`sanitizeNextPath`), and magic-byte avatar verification; built auth data layer and Server Actions (`src/features/auth/`); added protected-route redirects in `src/lib/supabase/proxy.ts`; built shared header and `/login`, `/signup`, `/settings`, and `/[username]` screens; added unit and Playwright E2E tests.
- **Problems found:** Next.js 16 Cache Components flagged `Date.now()` inside `@supabase/supabase-js` during prerender probing; resolved by calling Next.js 16 `await io()` in `src/lib/supabase/server.ts`. Also switched Playwright to serve the production build when `.next/BUILD_ID` exists to avoid slow cold dev compilation timeouts.
- **Follow-up prompt:** `proceed`
- **Commit link:** `<fill in after committing>`

---

### Prompt #5

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Implement Milestone M2 (Pins: PIN-1 to PIN-5, upload pipeline, AI metadata check, EXIF stripping).
- **Exact prompt:**
  > Move to milestone M2
- **Result summary:** Installed `sharp` and `exifr`; implemented signed-URL direct uploads to private `pin-uploads`, server-side magic-byte checks, IPTC `DigitalSourceType` AI detection (`exifr`), EXIF/GPS stripping and re-encoding (`sharp`), hourly upload rate limiting, `/create`, `/pin/[id]` with status badges, owner edit/delete controls, and related pins by shared tags, plus unit tests (including real `sharp` + `exifr` tests) and live Playwright E2E tests.
- **Problems found:** Removed an accidentally drafted `eslint-disable` comment by using `next/image` with `unoptimized` for local blob previews; added `fileInputRef` fallback in `PinUploadForm` to handle pre-hydration file selection cleanly; added `serverExternalPackages: ["exifr", "sharp"]` in `next.config.ts` to eliminate bundler warnings.
- **Follow-up prompt:** `yes`
- **Commit link:** `<fill in after committing>`

---

### Prompt #6

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Implement Milestone M3 (Masonry feed, cursor infinite scroll, and full-text search: FEED-1 to FEED-4).
- **Exact prompt:**
  > move to M3
- **Result summary:** Installed `masonic`; implemented Zod-validated base64url keyset cursor pagination (30 pins/page), Postgres `websearch` full-text search over GIN-indexed `search_vector` (title, description, tags), `GET /api/feed` and `GET /api/search`, responsive 2–6 column `masonic` grid with SSR fallback, `IntersectionObserver` infinite scroll with skeletons and retry states, header search bar, live `/` home feed, `/search?q=`, and unit + E2E tests.
- **Problems found:** None; all 50 Vitest tests and 9 Playwright E2E tests passed on first run.
- **Follow-up prompt:** `yes`
- **Commit link:** `<fill in after committing>`

---

### Prompt #7

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Implement Milestone M4 (Boards: BRD-1 to BRD-3).
- **Exact prompt:**
  > m4 . go
- **Result summary:** Added board slug & Zod validation (`src/lib/validation/boards.ts`), board data layer and Server Actions (`src/features/boards/`), `/[username]/[board]` detail screen with rename/privacy/delete/remove-pin controls, interactive Save-to-board panel on `/pin/[id]`, Create-board form on `/[username]`, and unit + live Playwright E2E tests verifying public/private board isolation.
- **Problems found:** Strict-mode Playwright locators matched both status banners/route announcer and board link cards; updated E2E assertions to target board links directly.
- **Follow-up prompt:** `yes`
- **Commit link:** `<fill in after committing>`

---

### Prompt #8

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Implement Milestone M5 (Human-Only Mode, creator proof submission, and `/admin/review`).
- **Exact prompt:**
  > M5
- **Result summary:** Implemented DB-level Human-Only Mode filtering across all 5 HOM-4 surfaces (feed, search, related pins, boards, profiles) plus pagination APIs; added profile/cookie preference persistence (`HOM-2`), header and Settings toggle (`HOM-1`) with Section 5.4 limitation help text, HOM-5 direct link warning with **View anyway**, creator single-proof-image upload into private `proofs` bucket, `/admin/review` queue with signed proof previews and approve/reject actions, and unit + full Playwright E2E tests (61 Vitest tests + 12 Playwright tests passing).
- **Problems found:** ESLint `react-hooks/set-state-in-effect` flagged syncing `initialEnabled` inside `useEffect` in `HumanOnlyToggle`; replaced with React 19 `useOptimistic`.
- **Follow-up prompt:** `yeah`
- **Commit link:** `<fill in after committing>`

---

### Prompt #9

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Implement Milestone M6 (idempotent seed script, demo assets, `README.md`, and complete prompt log).
- **Exact prompt:**
  > go
- **Result summary:** Built idempotent `pnpm run seed` (`supabase/seed/seed.ts` + `supabase/seed/helpers.ts`) sourcing CC0 pre-AI artworks from The Met Collection API (`human_verified`), optional Pexels photos (`unverified`), team AI samples (`ai`), original demo pins with private work-in-progress proofs, starter boards, and local demo assets in `supabase/seed/demo-assets/`; wrote `README.md`, populated `docs/PROMPTS.md`, added seed unit tests, and verified idempotency by running `pnpm run seed` twice against live Supabase.
- **Problems found:** The Met Collection `/public/collection/v1/search` endpoint returned HTTP 410 (retired in favor of `/public/collection/v1.1/search` with `limit`/`offset`); switched to v1.1 and seeded all 50 CC0 historical artworks. Also tightened an E2E status-badge locator in `tests/e2e/pins.spec.ts` to `<article>` once seeded pins began appearing in Related Pins, and increased timeout on the multi-actor M5 E2E test.
- **Follow-up prompt:** `yea`
- **Commit link:** `<fill in after committing>`
