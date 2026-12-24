# Product Requirements Document: Pinterest-clone

| Field        | Value                                                               |
| ------------ | ------------------------------------------------------------------- |
| Course       | Software Construction and Development (20 marks)                    |
| Repository   | `Pinterest-clone`                                                   |
| Version      | 1.1 (23 December 2026)                                              |
| Deadline     | Demonstration in the last lab                                       |
| Deliverables | Codebase, and a self-made report containing all prompts and details |

## 1. Overview

### 1.1 Summary

A responsive web application that replicates Pinterest's core experience (discover, save and organise images) and adds one feature: **Human-Only Mode**, a single toggle that shows only pins verified as human-made.

### 1.2 Problem

AI-generated content is a common complaint about Pinterest. Pinterest offers controls to reduce it in some categories, but no universal switch to remove it. Users looking for real references, recipes or designs cannot choose a feed of verified human work.

### 1.3 Goals

1. Deliver Pinterest's core loop: sign up, browse, search, save, upload.
2. Deliver a lean Human-Only Mode across feed, search, boards and profiles.
3. Demonstrate sound software construction: typed code, tests, CI, secure data access and clear structure.
4. Record every prompt used to build the product.

### 1.4 Non-goals

Ads and shopping, direct messaging, video pins, machine-learning recommendations, native mobile apps, automatic AI detection from pixels, Google sign-in, follows, comments, user reporting, verification resubmissions and moderation audit logs.

## 2. Users

| Role    | Description    | Can do                                                                            |
| ------- | -------------- | --------------------------------------------------------------------------------- |
| Visitor | Not signed in  | Browse public pins, search, view public boards and profiles                       |
| Member  | Signed in      | Everything above, plus upload, save to boards, edit profile, request verification |
| Admin   | Trusted member | Everything above, plus approve or reject verification requests and remove pins    |

**Primary persona:** an art or design student who collects references and wants to trust that they are real human work.

## 3. User stories

| ID   | As a    | I want to                                              | So that                               |
| ---- | ------- | ------------------------------------------------------ | ------------------------------------- |
| US-1 | visitor | browse a visual feed                                   | I can judge the app before signing up |
| US-2 | member  | upload an image with title, description, link and tags | others can discover it                |
| US-3 | member  | save pins to boards                                    | I can organise ideas                  |
| US-4 | member  | search by keyword                                      | I can find a topic quickly            |
| US-5 | member  | turn on Human-Only Mode                                | I see only verified human work        |
| US-6 | creator | submit a proof image for my pin                        | it earns a verified badge             |
| US-7 | admin   | approve or reject verification requests                | verified labels stay trustworthy      |

## 4. Functional requirements

### 4.1 Authentication and basic profiles

| ID     | Requirement                                                      |
| ------ | ---------------------------------------------------------------- |
| AUTH-1 | Email and password sign up, log in, log out                      |
| AUTH-2 | Protected actions redirect visitors to log in, then return them  |
| AUTH-3 | Basic profile with unique username, display name, avatar and bio |
| AUTH-4 | Profile page lists created pins and public boards                |

### 4.2 Pins

| ID    | Requirement                                                                                    |
| ----- | ---------------------------------------------------------------------------------------------- |
| PIN-1 | Upload JPEG, PNG or WebP up to 10 MB                                                           |
| PIN-2 | Title (required, 100 chars max), description (500), source link, up to 5 tags                  |
| PIN-3 | Uploader must declare: "Human-made", "AI-generated or AI-edited", or "Not sure"                |
| PIN-4 | Pin detail page with image, creator, status badge, save button and related pins by shared tags |
| PIN-5 | Owner can edit and delete their pin                                                            |

### 4.3 Feed and search

| ID     | Requirement                                                 |
| ------ | ----------------------------------------------------------- |
| FEED-1 | Masonry grid: about 2 columns on mobile, up to 6 on desktop |
| FEED-2 | Infinite scroll using cursor pagination, 30 pins per page   |
| FEED-3 | Loading skeletons, empty states and error states with retry |
| FEED-4 | Full-text search over title, description and tags           |

### 4.4 Boards

| ID    | Requirement                                                        |
| ----- | ------------------------------------------------------------------ |
| BRD-1 | Create, rename and delete boards                                   |
| BRD-2 | Save and remove pins; a pin appears once per board                 |
| BRD-3 | Public or private boards; private boards visible only to the owner |

## 5. Human-Only Mode

### 5.1 Pin statuses

| Status           | Meaning                                            | Badge            | Visible when mode is on |
| ---------------- | -------------------------------------------------- | ---------------- | ----------------------- |
| `human_verified` | Admin approved the creator's proof                 | "Verified human" | Yes                     |
| `unverified`     | Not yet proven either way                          | None             | No                      |
| `ai`             | Declared by uploader or detected in image metadata | "AI"             | No                      |

### 5.2 Rules

| ID     | Rule                                                                                                             |
| ------ | ---------------------------------------------------------------------------------------------------------------- |
| HOM-1  | A toggle in the header turns the mode on or off. Default is off.                                                 |
| HOM-2  | The setting is saved to the member's profile. Visitors keep it in a cookie.                                      |
| HOM-3  | Filtering happens in the database query, never only in the browser.                                              |
| HOM-4  | It applies to feed, search, related pins, boards and profiles.                                                   |
| HOM-5  | A direct link to a hidden pin shows a warning with a "View anyway" button.                                       |
| HOM-6  | A new upload is `ai` if the uploader declares it or metadata indicates it. Otherwise it is `unverified`.         |
| HOM-7  | Metadata check: IPTC `DigitalSourceType` of `trainedAlgorithmicMedia` or `compositeWithTrainedAlgorithmicMedia`. |
| HOM-8  | A self-declaration of "Human-made" never verifies a pin on its own.                                              |
| HOM-9  | Only admins and trusted server code can change a status.                                                         |
| HOM-10 | Replacing a pin's image is not allowed; the creator uploads a new pin.                                           |

### 5.3 Verification flow

1. The creator opens their `unverified` pin and submits one proof image (sketch, work in progress or original photo) with an optional note. Each pin may submit one verification request (no resubmission).
2. The request enters the admin queue as `pending`. Proof files are private.
3. An admin approves (pin becomes `human_verified`) or rejects with a reason.
4. The creator sees the decision and reason on the pin page.

### 5.4 Limitation

The system cannot prove that an image is human-made. Metadata can be removed and proof can be faked. "Verified human" means an admin reviewed the evidence. State this in the app's help text and in the course report.

## 6. Screens

| Route                 | Screen                    |
| --------------------- | ------------------------- |
| `/`                   | Home feed                 |
| `/search?q=`          | Search results            |
| `/pin/[id]`           | Pin detail                |
| `/create`             | Upload form               |
| `/[username]`         | Profile                   |
| `/[username]/[board]` | Board                     |
| `/settings`           | Profile and preferences   |
| `/login`, `/signup`   | Authentication            |
| `/admin/review`       | Verification review queue |

Reserve route names such as `admin`, `login`, `signup`, `create`, `pin`, `search` and `settings` so they cannot be used as usernames.

## 7. Technical design

### 7.1 Stack

| Layer               | Choice                                                      |
| ------------------- | ----------------------------------------------------------- |
| Framework           | Next.js (latest stable, App Router), TypeScript strict mode |
| UI                  | Tailwind CSS, shadcn/ui                                     |
| Data, auth, storage | Supabase (Postgres, Auth, Storage) using `@supabase/ssr`    |
| Validation          | Zod                                                         |
| Grid                | `masonic`                                                   |
| Image processing    | `exifr` to read metadata, `sharp` to re-encode              |
| Testing             | Vitest, Playwright                                          |
| Quality and CI      | ESLint, Prettier, GitHub Actions                            |
| Hosting             | Vercel                                                      |

### 7.2 Architecture

- Server Components read data. Server Actions perform writes.
- The browser uploads originals straight to a private Storage bucket using a signed URL, which avoids Vercel's request size limit.
- A server action then validates the file, reads its metadata, strips location data, writes the public copy and creates the pin.
- Database access lives in a data layer, separate from UI components.

```
src/
  app/          routes
  components/   shared UI
  features/     auth, pins, boards, search, verification
  lib/          supabase clients, validation, utilities
supabase/       migrations, seed data
tests/          unit, integration, e2e
docs/           PRD.md, PROMPTS.md
```

### 7.3 Data model

| Table                   | Key columns                                                                                              |
| ----------------------- | -------------------------------------------------------------------------------------------------------- |
| `profiles`              | id, username (unique), display_name, avatar_url, bio, role, human_only                                   |
| `pins`                  | id, owner_id, image_path, width, height, title, description, source_url, declaration, status, created_at |
| `tags`                  | id, name (unique)                                                                                        |
| `pin_tags`              | pin_id, tag_id                                                                                           |
| `boards`                | id, owner_id, name, slug, is_private                                                                     |
| `board_pins`            | board_id, pin_id, saved_at                                                                               |
| `verification_requests` | id, pin_id (unique), proof_path, note, state, reviewer_id, reason                                        |

Index `pins(status, created_at, id)` for the feed and add a GIN index for search.

## 8. Non-functional requirements

| Area           | Requirement                                                                                                             |
| -------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Security       | Row Level Security on every table. Users cannot set their own `role` or a pin's `status`. Service key is server-only.   |
| Validation     | All input validated on the server with Zod. File type checked by content, not extension.                                |
| Abuse limits   | Rate limit uploads.                                                                                                     |
| Privacy        | Location metadata removed from public images. Proof files visible only to the owner and admins.                         |
| Performance    | Largest Contentful Paint under 2.5 s on the home page. Responsive images with fixed dimensions to prevent layout shift. |
| Accessibility  | Keyboard navigable, visible focus, alt text, WCAG AA contrast.                                                          |
| Responsiveness | Works from 360 px wide upward.                                                                                          |
| Branding       | Own name styling and logo. Do not copy Pinterest's logo or images. State that this is a student project.                |

## 9. Engineering rules for AI-generated code

1. One feature per prompt, on its own branch, merged through a pull request.
2. Ask for a plan before code.
3. No `any`, no disabled lint rules, no secrets in the repository.
4. Every feature ships with tests. Lint, type check, tests and build must pass in CI.
5. Database changes only through migration files.
6. Use Conventional Commits.
7. Review and understand every change before merging.

### Prompt log format (`docs/PROMPTS.md`)

For each prompt record: number, date, tool and model, goal, exact prompt, result summary, problems found, follow-up prompt, and commit link.

## 10. Testing and acceptance

| Test                                                                | Expected result                                                                                              |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Sign up, upload, create board, save pin                             | Each step persists after reload                                                                              |
| Turn on Human-Only Mode                                             | Only `human_verified` pins appear on every surface in HOM-4                                                  |
| Upload an image tagged as AI in its metadata, declared "Human-made" | Status is `ai`                                                                                               |
| Member tries to update a pin's status directly through the API      | Rejected                                                                                                     |
| Another user requests a private board or proof file                 | Rejected                                                                                                     |
| Creator submits one proof image; admin approves or rejects          | Approved pin becomes `human_verified`; rejected pin stays `unverified` with reason and cannot be resubmitted |

Unit tests cover status rules and validation. Integration tests cover access policies. Playwright covers the main user journey.

## 11. Milestones

| #   | Milestone             | Done when                                                  |
| --- | --------------------- | ---------------------------------------------------------- |
| M0  | Setup                 | Repo, CI, Supabase and Vercel connected; first deploy live |
| M1  | Auth and profiles     | AUTH-1 to AUTH-4 pass                                      |
| M2  | Pins                  | PIN-1 to PIN-5 pass                                        |
| M3  | Feed and search       | FEED-1 to FEED-4 pass                                      |
| M4  | Boards                | BRD-1 to BRD-3 pass                                        |
| M5  | Human-Only Mode       | Section 10 status and verification tests pass              |
| M6  | Polish and submission | Seed data, README, report, demo rehearsal                  |

## 12. Risks

| Risk                                     | Mitigation                                             |
| ---------------------------------------- | ------------------------------------------------------ |
| Feed looks empty with Human-Only Mode on | Run the seed script (section 12.1)                     |
| Supabase free project pauses when idle   | Check it the day before the demo                       |
| Free storage fills up                    | Compress images and limit seed size                    |
| AI produces insecure access rules        | Write access tests and review every policy             |
| Time runs short                          | Keep scope strictly to the PRD; avoid adding non-goals |

### 12.1 Seed data

`pnpm run seed` downloads images, uploads them to Supabase Storage and creates the pins. It must be safe to run twice without creating duplicates.

| Pins     | Source                                                                       | Status           |
| -------- | ---------------------------------------------------------------------------- | ---------------- |
| About 50 | The Met Collection API: CC0 paintings and drawings made before generative AI | `human_verified` |
| About 40 | Pexels API, with photographer credit and source link                         | `unverified`     |
| About 10 | Team-generated AI images                                                     | `ai`             |

Add 3 or 4 original pins by hand, with a work-in-progress proof image, to demo verification. Do not use the Pinterest API or scrape Pinterest for seed data. Keep API keys in environment variables.

The seed script may set statuses directly because it is trusted server code (HOM-9). Met pins are verified on the basis of their documented origin and date; record this in the course report.

## 13. Demo script

1. Sign in and scroll the feed.
2. Upload an AI-tagged image and show that it is labelled automatically.
3. Turn on Human-Only Mode and show it disappear.
4. Submit a proof image for a human-made pin.
5. Approve it as admin and show the badge and its return to the feed.
6. Show the CI run and the prompt log.
