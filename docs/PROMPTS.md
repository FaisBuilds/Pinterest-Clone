# Prompt Log

Complete, chronological record of all meaningful prompts used to research, design, build, optimize, and secure **Pinboard** (Pinterest replication with Human-Only Mode), following the format in `docs/PRD.md` Section 9 and `AGENTS.md` Section 3.

> **Repository:** [FaisBuilds/Pinterest-Clone](https://github.com/FaisBuilds/Pinterest-Clone)

---

### Prompt #1

- **Date:** 2026-12-22
- **Tool and model:** ChatGPT / GPT-5 (Research & Architecture Planning)
- **Goal:** Analyze the Software Construction and Development assignment PDF, identify a real-world differentiating feature for Pinterest based on user reviews, and select a sensible full-stack architecture.
- **Exact prompt:**
  > This is the assignment. Dont gimme a very long respone. I want you to be precise and efficient. Github repo name is Pinterest-clone. Your tasks:
  >
  > 1. Read the doc completely. What I have chosen Is "pinterest", we have to clone that.
  > 2. Find out the one additional feature that stands out. The one feature that pinterest should currently have. Go read the reviews, g2, capterra, research etc...
  > 3. Choose a sensible Tech Stack for this specific project. I am familier with Next js, React js, Shadcn, Vercel. Tho I dont know what is required for this project.
- **Result summary:** Identified the #1 recurring complaint across Pinterest user reviews and creator forums — AI-generated "slop" flooding visual search and discovery feeds — and proposed **Human-Only Mode** as the standout feature (declaration, metadata AI check, creator proof submission, admin verification, and DB-level feed toggle). Selected Next.js (App Router, TypeScript strict), Tailwind CSS, shadcn/ui, Supabase (Postgres, Auth, Storage, RLS), `masonic`, `sharp`, `exifr`, Zod, Vitest, Playwright, and Vercel.
- **Problems found:** None.
- **Follow-up prompt:** Prompt #2 (`Ok Now Write a detailed PRD.md for this project.`).
- **Commit link:** [0a16e63](https://github.com/FaisBuilds/Pinterest-Clone/commit/0a16e63)

---

### Prompt #2

- **Date:** 2026-12-22
- **Tool and model:** ChatGPT / GPT-5 (Specification Authoring)
- **Goal:** Produce a comprehensive Product Requirements Document (`PRD.md`) covering functional specs, database schema, security rules, testing requirements, milestones M0–M6, and AI engineering guardrails.
- **Exact prompt:**
  > Ok Now Write a detailed PRD.md for this project.
- **Result summary:** Authored the initial `PRD.md` defining product goals, user flows, Human-Only Mode requirements (HOM-1 through HOM-10) including honest technical limitations, folder structure, Postgres schema, RLS/column security boundaries, test pyramid, CI quality gates, and prompt-logging standards.
- **Problems found:** Initial PRD included secondary social features (reports, follows, comments, Google OAuth, moderation logs) that risked bloating scope; later trimmed in Prompt #5.
- **Follow-up prompt:** Prompt #3 (seeding strategy) and Prompt #5 (trimming PRD scope).
- **Commit link:** [0a16e63](https://github.com/FaisBuilds/Pinterest-Clone/commit/0a16e63)

---

### Prompt #3

- **Date:** 2026-12-22
- **Tool and model:** ChatGPT / GPT-5 (Data Strategy)
- **Goal:** Decide how to populate the initial feed cleanly so Human-Only Mode and discovery work immediately without scraping Pinterest.
- **Exact prompt:**
  > Feed looks empty with Human-Only Mode on Seed at least 100 licensed images, including 40 or more verified
  >
  > Isnt there a pinterest API or something ? or handfeeding is good.
- **Result summary:** Confirmed that Pinterest's official API is restricted to managing a user's own Pins/Boards and prohibits cloning or redistributing third-party Pinterest imagery. Defined a legal, reproducible, idempotent seeding strategy using open-access CC0 museum collections (verifiably pre-AI historical works for `human_verified`), open-licensed photography APIs (`unverified`), and synthetic AI-metadata samples (`ai`).
- **Problems found:** Later during implementation, Met API v1 search retired (HTTP 410) and Pexels paused new API key issuance; adapted seamlessly to Met v1.1, Cleveland Museum CC0 Open Access, Picsum, and Flickr Public Tag Feeds in Prompts #12, #14, and #16.
- **Follow-up prompt:** Prompt #4 (Milestone M0 scaffold).
- **Commit link:** [0a16e63](https://github.com/FaisBuilds/Pinterest-Clone/commit/0a16e63)

---

### Prompt #4

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Complete Milestone M0 (project scaffolding, strict TypeScript, Tailwind + shadcn/ui, ESLint/Prettier/Vitest/Playwright, GitHub Actions CI, `@supabase/ssr` setup, and `AGENTS.md`).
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
- **Result summary:** Proposed a step-by-step plan, adopted `pnpm`, moved `PRD.md` to `docs/PRD.md`, scaffolded Next.js 16.5.3 (App Router, `strict: true`, `noUncheckedIndexedAccess: true`), Tailwind CSS v4, shadcn/ui, ESLint (`no-explicit-any: error`), Prettier, Vitest, Playwright, GitHub Actions CI (`.github/workflows/ci.yml`), `@supabase/ssr` clients with Next.js 16 `src/proxy.ts`, `.env.example`, and `AGENTS.md`.
- **Problems found:** Initial `create-next-app` in `/tmp` linked `node_modules` to `/tmp/.pnpm-store`, causing a store mismatch during `shadcn init`; fixed by reinstalling `node_modules` inside the workspace and removing an unwanted scaffold commit.
- **Follow-up prompt:** `use pnpm and move prd.md to docs/PRD.md`
- **Commit link:** [0a16e63](https://github.com/FaisBuilds/Pinterest-Clone/commit/0a16e63)

---

### Prompt #5

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Trim `docs/PRD.md` to the focused MVP scope and a lean Human-Only Mode while retaining all engineering, security, testing, and CI rules.
- **Exact prompt:**
  > Cut PRD.md to: auth, pin upload, feed, pin detail, search, boards, a basic profile and Human-Only Mode.
  > Keep Human-Only Mode lean: upload declaration, metadata AI check, one proof image, admin approve/reject, and the feed toggle.
  > Remove reports, follows, comments, Google sign-in, resubmission and the moderation log.
  > Keep the security, testing, CI and prompt log rules.
  > Don't write code yet. Show me the updated PRD first.
- **Result summary:** Reviewed and trimmed every section of `docs/PRD.md` to v1.1: removed `reports`, `follows`, `moderation_log`, comments, Google OAuth, and resubmission; simplified `verification_requests` to a single private `proof_path` with `unique(pin_id)`; presented the full diff for approval before writing.
- **Problems found:** None.
- **Follow-up prompt:** `yes`
- **Commit link:** [0a16e63](https://github.com/FaisBuilds/Pinterest-Clone/commit/0a16e63)

---

### Prompt #6

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Author versioned SQL migrations for all tables, indexes, storage buckets, column/trigger protections, and RLS policies, backed by adversarial integration tests.
- **Exact prompt:**
  > Write migrations for every table in section 7.3, the indexes, storage buckets and RLS policies.
  > Users must not be able to set role or status on insert or update. RLS alone does not restrict columns,
  > so use column privileges or triggers. Private boards and proof files must be unreadable to other users.
  > Add integration tests that try to break each of these rules.
- **Result summary:** Created 5 versioned SQL migrations in `supabase/migrations/` covering 7 tables, GIN `search_vector` and max-5-tag triggers, column-level `REVOKE`/`GRANT` + `BEFORE INSERT OR UPDATE` triggers blocking `profiles.role`, `pins.status`, and `pins.image_path` tampering, RLS policies on all tables, and 4 Storage buckets (`pins-public`, `pin-uploads`, `proofs`, `avatars`). Created the live Supabase project via Supabase MCP, applied all migrations, and verified 17/17 live adversarial HTTP attack tests in `tests/integration/rls-security.test.ts`.
- **Problems found:** Supabase Security Advisors flagged `SECURITY DEFINER` helpers in `public` (executable by `anon`/`authenticated` by default) and an unindexed foreign key (`verification_requests.reviewer_id`); resolved in migration #5 by relocating helpers to a non-exposed `private` schema, restricting `review_verification_request` to `service_role`, and adding the index (0 advisor warnings remaining).
- **Follow-up prompt:** `yes go on` → `do it`
- **Commit link:** [0a16e63](https://github.com/FaisBuilds/Pinterest-Clone/commit/0a16e63)

---

### Prompt #7

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Implement Milestone M1 (Email/password authentication, redirect-back protection, profile settings, avatar uploads, and public profiles).
- **Exact prompt:**
  > Move to M1
- **Result summary:** Implemented Zod validation (`src/lib/validation/auth.ts`) with reserved-route checks, open-redirect defense (`sanitizeNextPath`), and magic-byte avatar verification; built auth data layer and Server Actions (`src/features/auth/`); added protected-route redirects in `src/lib/supabase/proxy.ts`; built `/login`, `/signup`, `/settings`, `/[username]`, and `/not-found`; added unit and Playwright E2E tests.
- **Problems found:** Next.js 16 Cache Components flagged `Date.now()` inside `@supabase/supabase-js` during prerender probing; resolved by calling `await io()` from `next/cache` in `src/lib/supabase/server.ts`. Updated Playwright to serve the production build when `.next/BUILD_ID` exists to avoid cold dev timeouts.
- **Follow-up prompt:** `proceed`
- **Commit link:** [0a16e63](https://github.com/FaisBuilds/Pinterest-Clone/commit/0a16e63)

---

### Prompt #8

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Implement Milestone M2 (Direct-to-storage pin uploads, AI metadata inspection, EXIF/GPS stripping, pin detail, owner edit/delete, and related pins).
- **Exact prompt:**
  > Move to milestone M2
- **Result summary:** Installed `sharp` and `exifr`; implemented signed-URL staging uploads to private `pin-uploads`, server-side magic-byte checks, IPTC `DigitalSourceType` AI detection (`exifr`), EXIF/GPS stripping and WebP/JPEG re-encoding (`sharp`), hourly upload rate limiting, `/create`, `/pin/[id]` with status badges, owner edit/delete (blocking image replacement), related pins by shared tags, and unit + E2E tests.
- **Problems found:** Replaced a drafted `<img>` preview with `next/image` (`unoptimized`) to keep zero `eslint-disable` comments; added `fileInputRef` fallback for pre-hydration file selection; added `serverExternalPackages: ["exifr", "sharp"]` in `next.config.ts`.
- **Follow-up prompt:** `yes`
- **Commit link:** [0a16e63](https://github.com/FaisBuilds/Pinterest-Clone/commit/0a16e63)

---

### Prompt #9

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Implement Milestone M3 (Responsive masonry grid, keyset cursor infinite scroll, and Postgres full-text search).
- **Exact prompt:**
  > move to M3
- **Result summary:** Installed `masonic`; implemented Zod-validated base64url `(createdAt, id)` keyset cursor pagination (30 pins/page), GIN-indexed Postgres `websearch` full-text search over titles, descriptions, and tags, `GET /api/feed` and `GET /api/search`, responsive 2–6 column `PinMasonryGrid`, `IntersectionObserver` infinite scroll with skeletons and retry states, header search bar, `/` feed, `/search?q=`, and unit + E2E tests.
- **Problems found:** None; all 50 Vitest tests and 9 Playwright E2E tests passed on the first run.
- **Follow-up prompt:** `yes`
- **Commit link:** [0a16e63](https://github.com/FaisBuilds/Pinterest-Clone/commit/0a16e63)

---

### Prompt #10

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Implement Milestone M4 (Public and private boards with save/remove pin flows and RLS privacy isolation).
- **Exact prompt:**
  > m4 . go
- **Result summary:** Built Zod board validation and slug generation (`src/lib/validation/boards.ts`), board data layer and Server Actions (`src/features/boards/`), `/[username]/[board]` with rename/privacy/delete/remove-pin controls, interactive `SaveToBoardPanel` on `/pin/[id]`, `CreateBoardForm` on `/[username]`, and unit + E2E tests proving private boards remain invisible to visitors and other members.
- **Problems found:** Strict-mode Playwright locators matched both status banners and board card links; tightened E2E selectors to target board links explicitly.
- **Follow-up prompt:** `yes`
- **Commit link:** [0a16e63](https://github.com/FaisBuilds/Pinterest-Clone/commit/0a16e63)

---

### Prompt #11

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Implement Milestone M5 (Human-Only Mode DB-level filtering across all surfaces, HOM-5 warning, creator proof upload, and `/admin/review`).
- **Exact prompt:**
  > M5
- **Result summary:** Enforced DB-level `status = 'human_verified'` filtering across all 5 HOM-4 surfaces (home feed, search, related pins, boards, profiles) plus `/api/feed` and `/api/search`; persisted preference in `profiles.human_only` (members) and `human_only` cookie (visitors); built header/settings toggle with honest Section 5.4 disclaimer, HOM-5 warning screen with **View anyway**, single private proof image submission (no resubmission), `/admin/review` with short-lived signed proof URLs and approve/reject actions, plus unit and multi-actor Playwright E2E tests.
- **Problems found:** ESLint `react-hooks/set-state-in-effect` flagged syncing prop state inside `useEffect` in `HumanOnlyToggle`; replaced with React 19 `useOptimistic`.
- **Follow-up prompt:** `yeah`
- **Commit link:** [0a16e63](https://github.com/FaisBuilds/Pinterest-Clone/commit/0a16e63)

---

### Prompt #12

- **Date:** 2026-12-23
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Implement Milestone M6 (Idempotent database seeder, local demo assets, `README.md`, and initial `docs/PROMPTS.md`).
- **Exact prompt:**
  > go
- **Result summary:** Created idempotent `pnpm run seed` (`supabase/seed/seed.ts` and `supabase/seed/helpers.ts`) with deterministic UUIDs, seeding CC0 historical artworks from The Met Collection (`human_verified`), AI metadata samples (`ai`), studio demo pins with pending proofs, starter boards, and local gitignored demo assets (`supabase/seed/demo-assets/`); authored `README.md`, `docs/PROMPTS.md`, and seed unit tests; verified 0 duplicates across repeated runs.
- **Problems found:** Met Collection `/public/collection/v1/search` returned HTTP 410 (retired); migrated to `/public/collection/v1.1/search`. Also scoped pin status badge E2E locators to `<article>` once seeded pins populated related pins, and extended timeout on the multi-actor M5 E2E test.
- **Follow-up prompt:** `yea`
- **Commit link:** [0a16e63](https://github.com/FaisBuilds/Pinterest-Clone/commit/0a16e63)

---

### Prompt #13

- **Date:** 2026-12-24
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Audit the UI against real Pinterest and replicate Pinterest's visual layout, spacing, color palette, and typography using free DM Sans.
- **Exact prompt:**
  > Is the GUI you made identical to actual pinterest and matches the fonts? check that.
  >
  > Use DM SANS. Its free. And now start the replication process.
- **Result summary:** Switched typography to `DM_Sans` via `next/font/google`, applied Pinterest's `#FFFFFF` / `#E9E9E9` / `#111111` / `#E60023` palette, pill buttons (`rounded-full`), 72px desktop left icon rail + full-width pill search bar (`src/components/site-header.tsx`), borderless `rounded-2xl` pin cards with dark hover scrim and red Save pill, elevated `rounded-[32px]` split pin detail showcase, and centered profile/board headers. Verified all 66 Vitest + 12 Playwright E2E tests and committed M0–M6 + UI restyle.
- **Problems found:** Discovered and fixed a self-referential `--font-sans: var(--font-sans);` CSS variable bug in `src/app/globals.css` that prevented the custom font from applying.
- **Follow-up prompt:** `name the commit. one line`
- **Commit link:** [0a16e63](https://github.com/FaisBuilds/Pinterest-Clone/commit/0a16e63)

---

### Prompt #14

- **Date:** 2026-12-24
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Add keyless photography and CC0 museum seeders after Pexels paused new API key issuance.
- **Exact prompt:**
  > New API key issuance is currently paused and cannot be requested.
  >
  > wtf. what now.
  >
  > do 2 and 3 first. then we do 1.
- **Result summary:** Added typed mappers and keyless fetchers for **Picsum / Unsplash** (40 modern `unverified` photos) and **Cleveland Museum of Art Open Access CC0** (40 `human_verified` photographs, prints, ceramics, textiles, and drawings) with unit tests; seeded live Supabase (131 total pins) and verified 0 duplicates on re-run.
- **Problems found:** Initially attempted Art Institute of Chicago's IIIF image CDN, which returned HTTP 403 (`text/html`); cleanly switched to Cleveland Museum of Art's open CC0 CDN (`openaccess-cdn.clevelandart.org`, HTTP 200).
- **Follow-up prompt:** `go no`
- **Commit link:** [bc0876a](https://github.com/FaisBuilds/Pinterest-Clone/commit/bc0876a)

---

### Prompt #15

- **Date:** 2026-12-24
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Add a Pinterest-style horizontal category bar, Red "P" tab icon & rich metadata, lifestyle seed variety with interleaved timestamps, and eliminate the 3-second pin detail query waterfall.
- **Exact prompt:**
  > does pinterest have categories . Rn The pics look only one category, museum and not much . It also so static. I mean theres no variety in pics.... what u think, we can do . for more pinterest expereince. also u havent added metadata and tab icon. i guess if u can find a Red P and add it ,
  >
  > go with the plan. also make the site fast. i mean when i click pin, its annoying. it takes 3 seconds to show.
  >
  > Make it identical to pinterest as much as you can.
- **Result summary:** Replaced default `favicon.ico` with crisp `#E60023` Red "P" SVGs (`src/app/icon.svg`, `src/app/apple-icon.svg`), upgraded site and per-pin `generateMetadata`, built a Pinterest-style horizontal `CategoryBar` on `/`, seeded 36 Openverse lifestyle pins and interleaved all 172 seeded timestamps so page 1 mixes categories, collapsed `getPinDetailById` and feed queries into single PostgREST relational joins, added React `cache()` deduplication + visitor fast-path in `proxy.ts`, added `src/app/pin/[id]/loading.tsx`, streamed Related Pins/Save/Verification panels in independent `<Suspense>` boundaries, and switched `next.config.ts` images to `unoptimized: true` for direct Supabase CDN loading.
- **Problems found:** None; all 70 Vitest and 12 Playwright E2E tests passed.
- **Follow-up prompt:** None.
- **Commit link:** [065c6a3](https://github.com/FaisBuilds/Pinterest-Clone/commit/065c6a3)

---

### Prompt #16

- **Date:** 2026-12-24
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Fix broken leftover E2E test cards on the live feed, expand the catalog by ~300 pins across 20 everyday Pinterest categories, and make keyword search work reliably on general terms like `cat`, `women`, and `bag`.
- **Exact prompt:**
  > 1. You can see in the ss that pics are not loading or take long. We need that Fixed.
  > 2. does the search bar even works. I searched some keywords and no result shown. It were general keywords like "cat" and "women" and "bag" . Can you add more pictures. I mean curently it looks more like art gallery than Pinterest. How we can tackle this problem.
  >
  > yes. do it. i think. seed 300 more? in wide categories? tech, portrait, gym , bla bla bla
  >
  > and these also:
  >
  > Cats & Pets (cat, kitten, dog, pets)
  > Women & Fashion (women, woman, fashion, outfit, dress, streetwear)
  > Bags & Accessories (bag, handbag, tote, jewelry, shoes)
  > Interior & Cozy Rooms, Architecture, Food & Coffee, Plants & Flowers, Travel & Beaches, Desk Setup & Workspace, Cars & Bikes, Books & Cozy Aesthetic
- **Result summary:** Diagnosed the 4 broken gray cards in the screenshot as leftover E2E rows (`@m5creator_3e44de94`) and cleaned them from Supabase; upgraded `searchPinsPage` with a sanitized `ilike` substring fallback alongside Postgres FTS (preserving DB-level Human-Only Mode filtering); added clickable Popular Search chips on `/search` and expanded the Category Bar to 17 tabs; seeded **302 new fast 600px WebP lifestyle pins** across 20 Pinterest categories via Flickr's keyless Public Tag Feed (474 total pins, interleaved 80% lifestyle / 20% verified art on early pages); verified rich live search counts (`cat`: 16, `women`: 27, `bag`: 16, `fashion`: 71, `tech`: 31, `gym`: 16, `interior`: 21).
- **Problems found:** Openverse returned HTTP 401/429 under anonymous bulk requests and Wikimedia Commons DNS was unreachable on the local network; switched to Flickr's keyless Public Tag Feed (HTTP 200 across all 20 categories). Also fixed a flaky E2E timing race where `page.goto("/")` aborted an in-flight optimistic `HumanOnlyToggle` server action, and increased `pins.spec.ts` timeout to 60s.
- **Follow-up prompt:** None.
- **Commit link:** [9bfd247](https://github.com/FaisBuilds/Pinterest-Clone/commit/9bfd247)

---

### Prompt #17

- **Date:** 2026-12-24
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Eliminate the remaining 2–5 second perceived latency when loading images and opening pins on Vercel.
- **Exact prompt:**
  > good work. Now I need the site performance. It should be fast in loading pics and showing a pin . rn its 5 second delay or 2 sec delay.
- **Result summary:** Diagnosed 4 bottlenecks (Vercel US-East `iad1` vs. Supabase Singapore `ap-southeast-1` region mismatch, remote `auth.getUser()` calls on signed-in requests, blank loading skeletons hiding already-cached photos, and masonry column triple-remounting). Added `vercel.json` pinning Functions to `"sin1"` (Singapore), switched `proxy.ts` and `getCurrentUser()` to Supabase's official local JWT verification (`supabase.auth.getClaims()`), built a 0ms client-side click preview handoff (`src/features/pins/preview-store.ts` + `src/app/pin/[id]/loading.tsx`, strictly gated by HOM-5), added `<link rel="preconnect">` to Supabase Storage, eliminated masonry triple-remounting with eager top-12 loading, and set 1-year `cacheControl` on immutable pin uploads. Full E2E suite sped up from 57s to 44s.
- **Problems found:** Next.js 16 Cache Components rejected `useParams()` inside `loading.tsx` during static prerendering (`CLIENT_HOOK_DYNAMIC`); replaced with a prerender-safe `window.location.pathname` reader inside `useSyncExternalStore`.
- **Follow-up prompt:** `yes. move`
- **Commit link:** [089b95c](https://github.com/FaisBuilds/Pinterest-Clone/commit/089b95c)

---

### Prompt #18

- **Date:** 2026-12-24
- **Tool and model:** Antigravity / Gemini Neon (High)
- **Goal:** Lock down seeded admin/curator accounts in live Supabase and scrub all hardcoded demo credentials from the public repository.
- **Exact prompt:**
  > also tell me. What was that admin thing. and member test id i guess? provide me that? and remove that from project stuff. so its safe.
  >
  > Leey pinboard_admin. just make sure only I know about its pass and thing . nothing exists about it in repo about that. Maya studio should not be for log in or use. its for seeding i guess? right?
- **Result summary:** Rotated `@pinboard_admin`'s password in Supabase Auth to a strong private password shared only with the owner, locked out `@maya_studio` (purely the seed curator account) by rotating its password to a discarded random 32-byte secret, removed all hardcoded demo emails and passwords from `supabase/seed/seed.ts` (replacing fallbacks with runtime-generated random values), simplified `.env.example` down to the 3 required Supabase variables, and verified zero credential matches across the repository.
- **Problems found:** None.
- **Follow-up prompt:** None.
- **Commit link:** [f54f239](https://github.com/FaisBuilds/Pinterest-Clone/commit/f54f239)
