# Pinboard — Visual Discovery with Human-Only Mode

> **Student Project Notice:** Pinboard is a Software Construction and Development course project built to demonstrate typed full-stack engineering, automated testing, CI, and secure data access. It is not affiliated with Pinterest and uses its own branding and imagery.

## Overview

Pinboard delivers a visual discovery loop—sign up, browse a masonry feed, search by keyword, save pins to public or private boards, and upload images—paired with **Human-Only Mode**, a single header toggle that filters every discovery surface in the database to show only pins verified as human-made.

### Core Features

- **Authentication & Basic Profiles (`/login`, `/signup`, `/settings`, `/[username]`)**: Email/password authentication with `@supabase/ssr`, redirect-back protection (`?next=`) with open-redirect defense, unique reserved-route-safe usernames, magic-byte-verified avatar uploads, and public profiles listing created pins and public boards.
- **Pin Upload & Management (`/create`, `/pin/[id]`)**: Direct-to-private-storage signed URL uploads (JPEG, PNG, WebP up to 10 MB), server-side magic-byte checks, IPTC/XMP `DigitalSourceType` AI detection via `exifr`, EXIF/GPS metadata stripping and re-encoding via `sharp`, hourly upload rate limiting, owner edit/delete (without image replacement), and related pins by shared tags.
- **Masonry Feed & Full-Text Search (`/`, `/search?q=`)**: Responsive `masonic` grid (2 columns on 360px mobile up to 6 on wide desktop), 30-pins-per-page keyset cursor infinite scroll, loading skeletons, empty states, retryable errors, and Postgres GIN-indexed `tsvector` search over title, description, and tags.
- **Boards (`/[username]/[board]`)**: Create, rename, and delete public or private boards; save/remove pins (enforced once per board); private boards and their saved pins are hidden from visitors and other members via Row Level Security.
- **Human-Only Mode & Verification (`/admin/review`)**:
  - Header and Settings toggle (persisted to `profiles.human_only` for members and a cookie for visitors; default off).
  - Database-level filtering (`status = 'human_verified'`) across Home feed, Search, Related pins, Boards, Profiles, and pagination APIs.
  - Direct links to hidden pins show a warning screen with a **View anyway** button.
  - Creators can submit one private proof image for an `unverified` pin (no resubmission); admins review proof images via short-lived signed URLs on `/admin/review` to approve (`human_verified`) or reject with a reason.

### Limitation of Human-Only Mode

> This system cannot prove that an image is human-made. Metadata can be removed and proof can be faked. **"Verified human"** means an admin reviewed the submitted evidence.

## Tech Stack & Structure

- **Framework:** Next.js 16 (App Router, Cache Components, `proxy.ts`), React 19, TypeScript strict mode (`strict`, `noUncheckedIndexedAccess`)
- **UI:** Tailwind CSS v4, shadcn/ui, `masonic`
- **Backend:** Supabase (Postgres 17, Auth, Storage) with `@supabase/ssr`
- **Validation & Media:** Zod v4, `exifr`, `sharp`
- **Testing & CI:** Vitest (unit + live Supabase RLS/Storage security integration tests), Playwright (Chromium E2E), ESLint, Prettier, GitHub Actions

```text
src/
  app/          App Router routes, layouts, and GET pagination endpoints
  components/   Shared UI and shadcn/ui primitives
  features/     auth, pins, boards, search, verification
  lib/          Supabase clients, Zod validation, utilities
supabase/
  migrations/   Versioned SQL schema, indexes, column grants, triggers, RLS, storage
  seed/         Idempotent seed script (`pnpm run seed`)
tests/
  unit/         Business logic, status rules, Zod, image processing, migration checks
  integration/  Live Supabase Auth/PostgREST/Storage security attack suite
  e2e/          Playwright user journeys
docs/           PRD.md, PROMPTS.md
```

## Security Model

- **Row Level Security (RLS)** is enabled on all 7 tables in `public` and on `storage.objects`.
- **Defense-in-depth column protection**: Both column-level `REVOKE`/`GRANT` rules and `BEFORE INSERT OR UPDATE` triggers prevent users from setting `profiles.role`, `pins.status`, `pins.image_path` (on update), or `verification_requests` review fields.
- **Non-exposed `private` schema**: Internal `SECURITY DEFINER` helpers (`private.is_admin`, `private.pin_tags_refresh_pin_search_vector`) live outside the exposed `public` schema, and `public.review_verification_request` is restricted to `service_role` with an explicit admin check.
- **Server-only service key**: `SUPABASE_SERVICE_ROLE_KEY` is isolated to `src/lib/supabase/admin.ts` (`import "server-only"`).
- **Private storage**: Raw uploads (`pin-uploads`) are deleted immediately after server processing; `proofs` files are readable only by the pin owner and admins via short-lived signed URLs.

## Local Setup

1. **Install dependencies**

   ```bash
   pnpm install
   ```

2. **Configure environment variables**

   ```bash
   cp .env.example .env.local
   ```

   Fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` (plus optional `PEXELS_API_KEY` for Pexels seed photos). Never commit `.env.local`.

3. **Apply SQL migrations**

   Apply the 5 versioned migrations in `supabase/migrations/` in filename order to your Supabase project.

4. **Seed demo data (idempotent)**

   ```bash
   pnpm run seed
   ```

   Downloads CC0 historical artworks from The Met Collection API (`human_verified`), optional Pexels photos (`unverified`), team AI samples (`ai`), original demo pins with work-in-progress proofs, and demo accounts (`@maya_studio` and `@pinboard_admin`). Safe to run multiple times without duplicating rows.

   > **Note on Met seed verification:** Met Collection pins are marked `human_verified` by trusted server seed code on the basis of their documented public-domain museum origin and pre-generative-AI creation dates.

5. **Run the development server**

   ```bash
   pnpm run dev
   ```

## Scripts & Quality Gates

| Command                     | Purpose                                                         |
| --------------------------- | --------------------------------------------------------------- |
| `pnpm run dev`              | Start local Next.js dev server                                  |
| `pnpm run build`            | Production build                                                |
| `pnpm run lint`             | Run ESLint (forbids `any` and lint rule disables)               |
| `pnpm run format:check`     | Check Prettier formatting                                       |
| `pnpm run typecheck`        | Run `next typegen && tsc --noEmit`                              |
| `pnpm run test`             | Run Vitest unit, migration, and (when configured) RLS tests     |
| `pnpm run test:integration` | Run live Supabase RLS/Storage attack suite (fails if env unset) |
| `pnpm run test:e2e`         | Run Playwright Chromium E2E test suite                          |
| `pnpm run seed`             | Run idempotent seed script and generate local demo assets       |

## Demo Walkthrough (PRD Section 13)

After running `pnpm run seed`, local demo files are available in `supabase/seed/demo-assets/`:

1. Sign in as `@maya_studio` and scroll the masonry feed on `/`.
2. Go to `/create`, upload `supabase/seed/demo-assets/demo-ai-tagged.png`, declare **Human-made**, and observe that it is automatically labelled **AI** via IPTC `DigitalSourceType` metadata.
3. Toggle **Human-Only Mode** ON in the header and show the AI pin disappear from feed, search, boards, related pins, and profile.
4. Upload `supabase/seed/demo-assets/demo-human-artwork.png` (or open an unverified studio pin via **View anyway**) and submit `supabase/seed/demo-assets/demo-wip-proof.png` as proof.
5. Sign in as `@pinboard_admin`, open `/admin/review`, inspect the private proof image, approve the request, and show the **Verified human** badge and its appearance in Human-Only Mode.
6. Show the GitHub Actions CI workflow ([.github/workflows/ci.yml](.github/workflows/ci.yml)), security tests, and prompt log ([docs/PROMPTS.md](docs/PROMPTS.md)).
