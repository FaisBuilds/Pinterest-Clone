# Pinboard — Complete Technical Mastery & Viva Guide

> A deep, first-principles engineering reference for the **Pinboard** codebase (`Next.js 16` + `React 19` + `TypeScript` + `Supabase / PostgreSQL 17` + `Vercel`). Every concept, diagram, file path, SQL object, and execution trace below is verified directly against the repository.

---

## Table of Contents

1. [System Architecture & Codebase Mental Model](#1-system-architecture--codebase-mental-model)
2. [CS, Networking, OS, Binary & Web Fundamentals Applied Here](#2-cs-networking-os-binary--web-fundamentals-applied-here)
3. [Next.js 16 & React 19 Internals Used in Pinboard](#3-nextjs-16--react-19-internals-used-in-pinboard)
4. [PostgreSQL 17, Data Modeling, Indexes & Query Internals](#4-postgresql-17-data-modeling-indexes--query-internals)
5. [Defense-in-Depth Security Architecture](#5-defense-in-depth-security-architecture)
6. [End-to-End Execution Flows Traced Through Actual Code](#6-end-to-end-execution-flows-traced-through-actual-code)
7. [Testing Pyramid, Real Debugging Case Studies, Limitations & Trade-Offs](#7-testing-pyramid-real-debugging-case-studies-limitations--trade-offs)
8. [Core Mastery Checklist & Comprehensive Viva Q&A (36 Questions)](#8-core-mastery-checklist--comprehensive-viva-qa-36-questions)

---

## 1. System Architecture & Codebase Mental Model

### 1.1 High-Level Distributed Architecture

Pinboard is a **distributed full-stack web application** split across four distinct runtime environments:

1. **The Browser (Untrusted Client Runtime):** Renders HTML/CSS, executes hydrated React Client Components (`"use client"`), uploads raw image binaries directly to Supabase Storage using short-lived signed URLs, holds cookies, and caches images locally.
2. **Vercel Serverless Runtime (`sin1` — Singapore):** Runs Next.js 16 Server Components, `src/proxy.ts` request interception, Server Actions (`"use server"`), and GET API Route Handlers (`/api/feed`, `/api/search`). This is the **trusted application server** where `SUPABASE_SERVICE_ROLE_KEY`, Zod validation, `exifr` metadata inspection, and `sharp` image re-encoding run.
3. **Supabase Cloud Platform (`ap-southeast-1` — Singapore):** Provides three managed backend services behind one HTTPS API gateway:
   - **GoTrue (Auth):** Manages `auth.users`, password hashing (bcrypt), asymmetric JWT signing keys (JWKS), and session refresh tokens.
   - **PostgREST + PostgreSQL 17 (Database):** Translates REST/RPC requests into parameterized SQL executed under the caller's Postgres role (`anon`, `authenticated`, or `service_role`), enforcing Row Level Security (RLS), column privileges, constraints, triggers, and GIN/B-Tree indexes.
   - **Storage + CDN:** Object storage backed by S3-compatible buckets (`pins-public`, `pin-uploads`, `proofs`, `avatars`) whose access control is governed by RLS policies on `storage.objects`.
4. **External Off-App Pipelines (GitHub Actions / CLI):** CI quality gates (`.github/workflows/ci.yml`), one-time idempotent seeding (`supabase/seed/seed.ts`), and zero-IDE cloud curation (`supabase/seed/curate.ts` via `.github/workflows/curate-seed.yml`).

```mermaid
flowchart LR
  subgraph Browser["Browser (Untrusted Client)"]
    UI["React 19 UI + Masonic Grid"]
    Store["preview-store.ts\n(RAM + sessionStorage)"]
    Cookies["Session & human_only Cookies"]
  end

  subgraph Vercel["Vercel Serverless (Region: sin1)"]
    Proxy["src/proxy.ts\n(Auth cookie check + getClaims)"]
    RSC["Server Components\n(/, /pin/[id], /search, /[username])"]
    Actions["Server Actions ('use server')\nZod + exifr + sharp"]
    API["Route Handlers\nGET /api/feed & /api/search"]
    AdminClient["src/lib/supabase/admin.ts\n('server-only' service_role)"]
  end

  subgraph Supabase["Supabase Cloud (Region: ap-southeast-1)"]
    Auth["GoTrue Auth + JWKS"]
    PG["PostgREST + PostgreSQL 17\n(7 Tables, RLS, Column Grants, Triggers, GIN/B-Tree)"]
    Storage["Storage Buckets\npins-public | avatars | pin-uploads | proofs"]
  end

  subgraph OffApp["Off-App Automation"]
    CI["GitHub Actions CI"]
    Curator["curate-seed.yml / seed.ts"]
  end

  UI -->|"HTTPS Navigation / RSC"| Proxy
  Proxy --> RSC
  UI -->|"POST Server Action"| Actions
  UI -->|"GET Infinite Scroll"| API
  UI -->|"Direct PUT Signed URL"| Storage
  UI -.->|"0ms click handoff"| Store
  RSC -->|"JWT getClaims() + SQL"| PG
  Actions -->|"getUser() + RLS writes"| PG
  Actions --> AdminClient
  AdminClient -->|"service_role RPC & clean WebP"| PG
  AdminClient -->|"Download raw / Upload clean / Sign proofs"| Storage
  Proxy -.->|"JWKS fetch (cached)"| Auth
  Curator -->|"service_role idempotent seed"| PG
  Curator -->|"600px WebP + 1yr Cache-Control"| Storage
```

### 1.2 Why the Folder Structure Is Organized This Way

Rather than dumping everything into `components/` or `utils/`, Pinboard uses **Feature-Sliced Architecture** combined with Next.js App Router conventions:

| Directory                | Responsibility                                                                                                                                                                                                                                                             | Key Files                                                                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/app/`               | **Thin routing shell only.** Layouts, loading skeletons, error boundaries, URL param parsing, `<Suspense>` composition, and HTTP Route Handlers. Zero raw SQL logic.                                                                                                       | `layout.tsx`, `page.tsx`, `pin/[id]/page.tsx`, `pin/[id]/loading.tsx`, `api/feed/route.ts`, `api/search/route.ts`, `admin/review/page.tsx` |
| `src/features/<domain>/` | **Vertical domain slices** (`auth`, `pins`, `boards`, `search`, `verification`). Each slice encapsulates its own `types.ts`, `data.ts` (server reads), `actions.ts` (server writes), domain logic (`status.ts`, `image.ts`, `preference.ts`), and domain UI `components/`. | `pins/image.ts`, `pins/status.ts`, `pins/actions.ts`, `search/data.ts`, `verification/actions.ts`, `boards/actions.ts`                     |
| `src/lib/`               | **Pure, cross-cutting infrastructure & validation.** Supabase client factories and pure Zod schemas/validators that have zero dependency on React or Next.js UI (so unit tests import them directly in milliseconds).                                                      | `lib/supabase/{env,client,server,proxy,admin}.ts`, `lib/validation/{auth,pins,boards,search,verification}.ts`                              |
| `src/components/`        | **Cross-domain UI primitives & global chrome.** Global header/rail, logged-out landing page, and shadcn/ui primitives (`components/ui/`).                                                                                                                                  | `site-header.tsx`, `pinterest-landing.tsx`, `ui/{button,card,input,avatar,badge}.tsx`                                                      |
| `supabase/`              | **Declarative database & data truth.** Versioned SQL migrations applied sequentially + standalone seeders.                                                                                                                                                                 | `migrations/20261223000001..5.sql`, `seed/{helpers,seed,curate}.ts`                                                                        |
| `tests/`                 | **Three-tier testing pyramid.** Fast isolated unit tests, live adversarial Supabase HTTP security tests, and real Chromium Playwright journeys.                                                                                                                            | `unit/*.test.ts`, `integration/rls-security.test.ts`, `e2e/*.spec.ts`                                                                      |

### 1.3 Communication Boundaries: When Each Next.js Primitive Is Used

A frequent architectural mistake is putting everything into `/api/*` REST routes or making every component `"use client"`. Pinboard deliberately separates responsibilities:

1. **Server Components (`data.ts` → `page.tsx`):** Used for **initial HTML & data reads** (`/`, `/pin/[id]`, `/search`, `/[username]`, `/[username]/[board]`, `/admin/review`).
   - _Why:_ Zero client JS bundle cost for data fetching; database queries execute on the server right next to Supabase (`sin1` ↔ `ap-southeast-1` in ~3ms); private server logic never ships to the browser.
2. **Server Actions (`"use server"` in `actions.ts`):** Used for **all state mutations** (signup, login, logout, profile edit, create/edit/delete pin, create/edit/delete board, toggle save-to-board, toggle Human-Only Mode, submit proof, admin approve/reject).
   - _Why:_ End-to-end TypeScript function signatures, automatic CSRF origin checking by Next.js, progressive enhancement with HTML `<form action={...}>`, and built-in `revalidatePath()` cache invalidation.
3. **API Route Handlers (`src/app/api/feed/route.ts`, `src/app/api/search/route.ts`):** Used specifically for **client-triggered infinite scroll pagination** (`GET /api/feed?cursor=...`, `GET /api/search?q=...&cursor=...`).
   - _Why:_ `IntersectionObserver` inside `InfinitePinFeed` runs in the browser and fetches subsequent pages of JSON on demand without re-rendering the entire page tree or triggering POST mutation semantics.
4. **Client Components (`"use client"`):** Strictly confined to **browser interactivity** (form state via `useActionState`, optimistic toggles via `useOptimistic`, `IntersectionObserver`, `ResizeObserver` in `masonic`, file upload progress, `sessionStorage` click preview).

---

## 2. CS, Networking, OS, Binary & Web Fundamentals Applied Here

### 2.1 Networking: DNS, TCP, TLS, Speed of Light & Region Co-Location

When a user in Pakistan opens Pinboard on Vercel, every network request pays physical latency governed by the speed of light in fiber (~200,000 km/s, plus router hops):

- **Before `vercel.json` (`regions: ["sin1"]`):** Vercel defaulted serverless functions to **US-East (`iad1`, Virginia)** while Supabase lived in **Singapore (`ap-southeast-1`)**.
  - `Pakistan → Virginia`: ~220–250ms round-trip time (RTT)
  - `Virginia → Singapore` (Supabase): ~230–250ms RTT **per sequential query**
  - With 4 sequential DB/Auth calls, a single click cost `250ms + (4 × 250ms) = 1,250ms+` just in wire transit, plus TLS/cold-start overhead = **2.5–5 seconds**.
- **After `vercel.json` (`"regions": ["sin1"]`):** Both Vercel Functions and Supabase Postgres sit in Singapore:
  - `Pakistan → Singapore`: ~80–110ms RTT
  - `Vercel sin1 → Supabase ap-southeast-1`: **~2–5ms RTT** (same metropolitan cloud region!)
  - That single architectural fix eliminated ~80% of cross-ocean network latency.

#### `<link rel="preconnect">` in `src/app/layout.tsx`

To fetch an image from `https://abcbbpsqugwgwgysmrwf.supabase.co/storage/...`, the browser must complete three sequential round-trips before receiving byte 1:

1. **DNS lookup** (resolve hostname to IP address) — 1 RTT
2. **TCP 3-way handshake** (`SYN` → `SYN-ACK` → `ACK`) — 1 RTT
3. **TLS 1.3 handshake** (key exchange + certificate verification) — 1 RTT

By injecting `<link rel="preconnect" href={supabaseOrigin} crossOrigin="anonymous" />` in `src/app/layout.tsx`, the browser initiates DNS + TCP + TLS **in parallel while parsing `<head>`**, before it even encounters the first `<img>` tag — saving ~150–300ms on first image paint.

#### HTTP Caching (`Cache-Control`)

When uploading processed pins in `src/features/pins/actions.ts` and `supabase/seed/seed.ts`, we pass `cacheControl: "31536000"` (1 year in seconds).

- **Why 1 year is safe:** Every pin image path contains a **UUID** (`<user_id>/<pin_uuid>.webp`), and rule `HOM-10` forbids replacing a pin's image in place. Therefore every URL is **content-immutable**.
- Once a browser or CDN edge node caches an image, repeat views and back-button navigations take **0ms and 0 bytes** of Supabase Free-tier egress bandwidth (which caps at 5 GB/month).

#### Cookies & CSRF Protection

Pinboard uses two cookie classes:

1. **Supabase Auth Cookies (`sb-<ref>-auth-token*`):** Managed by `@supabase/ssr`. Carry the signed JWT access token and refresh token. Sent automatically by the browser on every same-origin request so Server Components know who is logged in.
2. **Human-Only Preference Cookie (`human_only=1` or `0`):** Set in `setHumanOnlyModeAction` (`src/features/verification/actions.ts:28-32`) with:
   - `path: "/"` — sent on all routes (`/`, `/search`, `/pin/[id]`, `/api/feed`)
   - `sameSite: "lax"` — sent on top-level navigations but withheld on cross-site subresource POSTs (basic CSRF defense)
   - `maxAge: 60 * 60 * 24 * 365` — persists for 1 year for visitors without accounts.

---

### 2.2 Cryptography & JWT Authentication Internals

Understanding how JWTs work is critical for security vivas:

A **JSON Web Token (JWT)** has three Base64URL-encoded segments separated by dots: `Header.Payload.Signature`.

- **Header:** Declares signing algorithm (e.g., `ES256` — Elliptic Curve Digital Signature Algorithm with SHA-256) and key ID (`kid`).
- **Payload (Claims):** Contains `sub` (the user's UUID), `email`, `role` (`authenticated`), `iat` (issued at), and `exp` (expiration timestamp). **Crucial fact:** Base64URL is _encoding_, NOT encryption — anyone can decode and read the payload, and anyone can _edit_ the payload in a cookie!
- **Signature:** Cryptographic signature generated by Supabase Auth's **private key** over `Header.Payload`.

This explains the **three Supabase auth methods** and why Pinboard chooses carefully between them:

| Method         | How It Works Internally                                                                                                                                 | Latency                                        | Security Level                                                                               | Where Pinboard Uses It                                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `getSession()` | Reads cookie and Base64-decodes payload **without verifying signature**.                                                                                | ~0ms                                           | **UNSAFE on server** (attacker can forge any `sub` UUID in cookie!)                          | **NEVER used on server.**                                                                                                            |
| `getClaims()`  | Verifies the JWT cryptographic signature locally against Supabase's cached asymmetric **JWKS** (JSON Web Key Set) public key + checks `exp`.            | **~0–1ms** (no network call after JWKS cached) | **Safe for SSR reads & routing** (signature cannot be forged without Supabase's private key) | `src/lib/supabase/proxy.ts` and `getCurrentUser()` in `src/features/auth/data.ts` (read-only page renders)                           |
| `getUser()`    | Sends an HTTPS request to GoTrue Auth (`/auth/v1/user`) to verify the token AND check live `auth.sessions` (catches revoked/deleted users immediately). | ~5ms (`sin1`) to ~250ms (remote)               | **Highest** (checks live revocation)                                                         | All state-changing Server Actions (`createPinAction`, `reviewVerificationRequestAction`, `updateProfileAction`, `createBoardAction`) |

**Trade-off to understand for viva:** Using `getClaims()` for reads eliminates ~250ms of auth latency on every page load, with the tiny trade-off that if a user is forcefully banned/deleted, their already-issued JWT remains cryptographically valid for read pages until its short access-token TTL expires (while writes calling `getUser()` reject it immediately).

---

### 2.3 Operating Systems, Binary File Formats & Media Processing

#### Why File Extensions and Browser `Content-Type` Headers Are Untrustworthy

An attacker can rename `malware.html` or `shell.svg` (containing `<script>alert(1)</script>` XSS) to `photo.jpg` and forge `Content-Type: image/jpeg`. In `src/lib/validation/auth.ts:114-155`, `detectImageMimeFromBytes(bytes: Uint8Array)` inspects the raw **magic bytes** (binary file header signature) at byte offset `0`:

- **JPEG:** Bytes `0..2` = `0xFF 0xD8 0xFF` (Start of Image marker + APP marker)
- **PNG:** Bytes `0..7` = `0x89 0x50 0x4E 0x47 0x0D 0x0A 0x1A 0x0A` (`\x89PNG\r\n\x1a\n` — designed in 1995 to detect 7-bit transmission stripping and CRLF text-mode corruption!)
- **WebP:** Bytes `0..3` = `0x52 0x49 0x46 0x46` (`"RIFF"`), Bytes `8..11` = `0x57 0x45 0x42 0x50` (`"WEBP"`), skipping bytes `4..7` which encode the 32-bit little-endian file size.

If the binary header does not match one of these three signatures, the server rejects the upload and deletes the staged file immediately.

#### Native C++ Image Processing via `sharp` (`libvips`)

JavaScript is single-threaded and slow at raw pixel manipulation. **`sharp`** (`src/features/pins/image.ts`) is a Node.js wrapper around **`libvips`**, a multi-threaded native C/C++ image processing library that runs off the V8 event loop in libuv worker threads and streams pixels row-by-row (using far less RAM than ImageMagick).

- **Why `serverExternalPackages: ["exifr", "sharp"]` in `next.config.ts`:** Because `sharp` loads platform-specific native binary `.node` shared libraries (`libvips.so` on Linux), Turbopack/Webpack cannot bundle C++ shared objects into pure JS chunks; marking it external tells Next.js to load it natively from `node_modules` at runtime.
- **Decompression Bomb Defense (`limitInputPixels: 50_000_000`):** A malicious 100 KB PNG can declare dimensions `100,000 × 100,000` (10 billion pixels = 40 GB of uncompressed RGBA RAM!), crashing the Node.js server with Out-Of-Memory (OOM). Capping input pixels at 50 megapixels neutralizes this DoS vector.
- **EXIF Orientation & Privacy Stripping (`.rotate()` without `.withMetadata()`):** Smartphones store photos unrotated with an EXIF `Orientation` tag (e.g., `6` = rotate 90° CW) plus sensitive **GPS latitude/longitude, camera serial number, and timestamps**. Calling `sharp(inputBuffer).rotate()` physically rotates the pixels to upright, and re-encoding **without** `.withMetadata()` strips 100% of EXIF/GPS/IPTC chunks from the public output file!

#### How IPTC `DigitalSourceType` AI Detection Works (`src/features/pins/image.ts` & `status.ts`)

Modern AI generators (e.g., Adobe Firefly, DALL·E, Midjourney/C2PA-compliant tools) embed standardized **IPTC Photo Metadata** inside XMP (Extensible Metadata Platform — an RDF/XML packet embedded inside JPEG `APP1` segments or PNG `iTXt` text chunks):

```xml
<rdf:Description xmlns:iptcExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"
  iptcExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/>
```

`inspectAiMetadata(buffer)` runs a **3-tier fallback inspection** BEFORE `sharp` strips metadata:

1. Structured `exifr.parse(buffer, { iptc: true, xmp: true, exif: true })` → recursive key/value search (`hasAiDigitalSourceType`, bounded to `depth <= 8` to prevent stack overflow on malicious deeply nested objects) checking normalized keys matching `digitalsourcetype` for `trainedalgorithmicmedia` or `compositewithtrainedalgorithmicmedia`.
2. Raw XMP packet extraction `exifr.parse(buffer, { xmp: { parse: false } })` → regex check `hasAiDigitalSourceTypeInRawXmp`.
3. Latin-1 binary buffer scan (`buffer.toString("latin1")`) catching PNG `iTXt` chunks or non-standard encoder layouts that `exifr` might skip.

_(And in `supabase/seed/helpers.ts:buildPngWithAiXmp`, we construct a valid PNG `iTXt` chunk by hand — computing its IEEE 802.3 **CRC-32 checksum** with polynomial `0xEDB88320` and splicing it immediately before the `IEND` chunk — to generate realistic test fixtures!)_

---

### 2.4 TypeScript Strictness & Runtime Validation Boundary

A classic misconception is that TypeScript protects your server from bad user input. **TypeScript is erased completely at compile time** — at runtime, an attacker can send arbitrary JSON or `FormData` to any Server Action or `/api/*` endpoint.

- **Compile-time safety (`tsconfig.json`):**
  - `"strict": true` enables `strictNullChecks`, `noImplicitAny`, `strictFunctionTypes`, etc.
  - `"noUncheckedIndexedAccess": true` makes `arr[0]` have type `T | undefined` instead of `T`, eliminating an entire class of `Cannot read properties of undefined` runtime crashes (notice how our code checks `if (item !== undefined)` or `arr[0] ?? fallback`).
  - ESLint enforces `@typescript-eslint/no-explicit-any: "error"` so developers cannot escape type checking.
- **Runtime safety (`Zod v4` in `src/lib/validation/`):** Every external input (URL params, cursor strings, form fields, upload sizes/MIME types, search queries) is parsed through a Zod schema using `.safeParse()`, returning typed structured field errors via `z.flattenError(parsed.error).fieldErrors`.

---

## 3. Next.js 16 & React 19 Internals Used in Pinboard

### 3.1 `src/proxy.ts` (Next.js 16 Replacement for `middleware.ts`)

In Next.js 16, `middleware.ts` was renamed to `src/proxy.ts` exporting `proxy(request: NextRequest)`. It runs **before** every matched route (excluding `_next/static`, `_next/image`, `favicon.ico`, and static image extensions via the `config.matcher` negative-lookahead regex).

Look at the exact execution path inside `src/lib/supabase/proxy.ts`:

1. **Unauthenticated Fast Path (`hasSupabaseAuthCookie`):** Checks if any cookie matches `sb-*-auth-token*`. If none exists:
   - Protected route (`/settings`, `/create`, `/admin`) → immediately returns `307 Redirect` to `/login?next=<encodedPath>` in **0ms** (zero network calls!).
   - Public route (`/`, `/pin/[id]`, `/search`, `/[username]`) → immediately calls `NextResponse.next({ request })` in **0ms**!
2. **Authenticated Path:** Creates an SSR Supabase client wired to `request.cookies` and `supabaseResponse.cookies`, calls `await supabase.auth.getClaims()` (verifies JWT locally in ~0–1ms; if the access token expired, `@supabase/ssr` transparently exchanges the refresh token, writes updated `Set-Cookie` headers onto **both** `request` for downstream Server Components and `supabaseResponse` for the browser, and copies `Cache-Control`/`Pragma`/`Expires` headers so CDNs never cache authenticated responses!).
3. **Auth Route Guard:** If a logged-in user visits `/login` or `/signup`, redirects them cleanly to `sanitizeNextPath(next, "/")`.

### 3.2 Cache Components, Partial Prerendering (PPR) & `await io()`

In `next.config.ts`:

```ts
cacheComponents: true,
partialPrefetching: true,
```

**What Partial Prerendering (PPR) means:** Next.js splits every route into:

- A **static HTML shell** generated at build time (marked `◐ (Partial Prerender)` in `next build` output — layout, left rail, search bar, loading fallbacks), served instantly from the CDN edge.
- **Dynamic holes** wrapped in `<Suspense>`, streamed over the same HTTP response as soon as server data resolves.

**Why `await io()` in `src/lib/supabase/server.ts:7` was required:** Under Next.js 16 Cache Components, during prerender probing Next.js checks whether code accesses current time (`Date.now()`) before opting into dynamic I/O. `@supabase/supabase-js` internally calls `Date.now()` when initializing auth timers. Calling `await io()` from `next/cache` explicitly signals to Next.js that `createClient()` performs dynamic runtime I/O, cleanly deferring execution to request time instead of failing prerender.

**Why `useParams()` failed in `src/app/pin/[id]/loading.tsx`:** Because `loading.tsx` IS the static Suspense fallback rendered into the prerendered shell! Calling a dynamic Next.js router hook (`useParams()`) outside a `<Suspense>` boundary throws `CLIENT_HOOK_DYNAMIC` during `next build`. Instead, `loading.tsx` uses `useSyncExternalStore(subscribeNoop, readSafePreviewFromWindow, () => null)` — returning `null` statically on the server, and synchronously reading `window.location.pathname` in the browser at 0ms!

### 3.3 React 19 Primitives & Why Each Was Chosen

| Primitive                             | Where Used                                                                        | Why It Solves a Real Engineering Problem                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`React.cache()`**                   | `getCurrentUser`, `getCurrentProfile`, `getHumanOnlyMode`, `getPinDetailById`     | **Per-request memoization.** On `/pin/[id]`, `generateMetadata`, `SiteHeader`, `LeftRailLinks`, `getHumanOnlyMode`, and `PinDetailSection` all need the current user or pin. Without `cache()`, the same SQL query runs 4–6 times per request. `cache()` deduplicates calls within a single HTTP request and automatically clears between requests (never leaking data across users!).                                                          |
| **`<Suspense>` Streaming**            | `src/app/pin/[id]/page.tsx`, `src/app/page.tsx`, `src/components/site-header.tsx` | **Decouples critical path from slow secondary data.** On `/pin/[id]`, the hero image, title, creator, and tags stream after **1 parallel DB round-trip**, while `PinSaveToBoardSection`, `PinVerificationSection`, and `RelatedPinsSection` resolve independently in parallel `<Suspense>` boundaries.                                                                                                                                          |
| **`useActionState`**                  | `SignUpForm`, `LoginForm`, `CreateBoardForm`, `PinOwnerControls`                  | React 19 hook binding a `<form action={formAction}>` directly to a Server Action, tracking `isPending` and structured `fieldErrors` cleanly without manual `fetch()` + `useState` boilerplate.                                                                                                                                                                                                                                                  |
| **`useOptimistic` + `useTransition`** | `HumanOnlyToggle` (`src/features/verification/components/human-only-toggle.tsx`)  | Flips the green toggle switch visually in **0ms** when clicked, disables the button (`disabled={isPending}`) while `setHumanOnlyModeAction` writes to Postgres/cookie, calls `router.refresh()`, and automatically reconciles with server truth — avoiding anti-pattern `useEffect` prop-syncing.                                                                                                                                               |
| **`useSyncExternalStore`**            | `PinMasonryGrid`, `PinDetailLoading`                                              | React's official tear-free, hydration-mismatch-free way to read browser-only state (`isClient`, `sessionStorage`/`window.location`). Server snapshot returns `false`/`null` matching SSR HTML; client snapshot activates cleanly post-hydration. **Crucial rule:** `getSnapshot` must return a **referentially stable** value (otherwise React loops infinitely) — which is why `preview-store.ts` caches the parsed object in `memoryPreview`! |

### 3.4 How `PinMasonryGrid` & 0ms Pin Preview Work

1. **Responsive Masonry (`src/features/search/components/pin-masonry-grid.tsx`):**
   - True Pinterest masonry requires placing each card into the **shortest column** (top-to-bottom CSS `columns` orders cards vertically down column 1, breaking chronological order and infinite scroll!).
   - On SSR (`!isClient`), we render a lightweight CSS `columns-2..6` layout so initial HTML paints immediately with zero blank screen.
   - On the client, `getInitialClientColumnCount()` synchronously reads `window.innerWidth` minus the 72px desktop rail to initialize the exact right column count (`2` at 360px up to `6` at 1440px+) on the very first client paint — preventing the triple-remount flash we originally hit when defaulting to 4 columns.
   - `masonic`'s `<Masonry>` virtualizes the DOM (`overscanBy={3}`), only mounting cards near the viewport so scrolling through 474+ pins stays 60fps.
   - Top 12 cards get `priority={true}` (`loading="eager"`), while below-the-fold cards use `loading="lazy"` + `decoding="async"`.
2. **0ms Click Preview Handoff (`src/features/pins/preview-store.ts` → `src/app/pin/[id]/loading.tsx`):**
   - When the user clicks a `PinCard`, its high-res image is _already decoded in the browser's HTTP/memory cache_.
   - `onClick={() => setClickedPinPreview(pin)}` saves `{ id, title, imageUrl, width, height, status, creator }` into both an in-memory variable and `sessionStorage`.
   - Next.js immediately mounts `loading.tsx` (0ms), which reads that preview matching `/pin/<id>` and renders the **actual photo, title, badge, and creator** inside the real split-card layout while the server streams description, Save-to-Board, and Related Pins underneath.
   - **Security invariant (`HOM-5`):** `readSafePreviewFromWindow()` checks `document.cookie` for `human_only=1`; if active and `preview.status !== "human_verified"`, it returns `null` so a hidden AI/unverified image NEVER flashes even for a millisecond!

---

## 4. PostgreSQL 17, Data Modeling, Indexes & Query Internals

### 4.1 Entity-Relationship Diagram (All 7 Application Tables)

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "id FK (CASCADE)"
  PROFILES ||--o{ PINS : "owner_id FK (CASCADE)"
  PROFILES ||--o{ BOARDS : "owner_id FK (CASCADE)"
  PROFILES ||--o{ VERIFICATION_REQUESTS : "reviewer_id FK (SET NULL)"
  PINS ||--o{ PIN_TAGS : "pin_id FK (CASCADE)"
  TAGS ||--o{ PIN_TAGS : "tag_id FK (CASCADE)"
  BOARDS ||--o{ BOARD_PINS : "board_id FK (CASCADE)"
  PINS ||--o{ BOARD_PINS : "pin_id FK (CASCADE)"
  PINS ||--o| VERIFICATION_REQUESTS : "pin_id UNIQUE FK (CASCADE)"

  PROFILES {
    uuid id PK
    text username UK "regex + reserved check"
    text display_name
    text avatar_url
    text bio
    text role "member | admin (protected)"
    boolean human_only "default false"
    timestamptz created_at
    timestamptz updated_at
  }

  PINS {
    uuid id PK
    uuid owner_id FK
    text image_path "immutable on UPDATE"
    int width
    int height
    text title "1..100 chars"
    text description "0..500 chars"
    text source_url "http(s) check"
    text declaration "human_made | ai | not_sure"
    text status "human_verified | unverified | ai (protected)"
    tsvector search_vector "GIN indexed"
    timestamptz created_at
    timestamptz updated_at
  }

  TAGS {
    uuid id PK
    text name UK "lowercase 1..40"
  }

  PIN_TAGS {
    uuid pin_id PK_FK
    uuid tag_id PK_FK
  }

  BOARDS {
    uuid id PK
    uuid owner_id FK
    text name "1..80 chars"
    text slug "unique per owner"
    boolean is_private "default false"
    timestamptz created_at
    timestamptz updated_at
  }

  BOARD_PINS {
    uuid board_id PK_FK
    uuid pin_id PK_FK
    timestamptz saved_at
  }

  VERIFICATION_REQUESTS {
    uuid id PK
    uuid pin_id UK_FK "max 1 per pin"
    text proof_path
    text note
    text state "pending | approved | rejected"
    uuid reviewer_id FK
    text reason
    timestamptz created_at
    timestamptz reviewed_at
  }
```

### 4.2 Why Every Single Index Exists (`supabase/migrations/20261223000001` & `000005`)

Every index is a deliberate space-for-time trade-off (slightly slower writes in exchange for $O(\log N)$ or inverted-list reads):

| Index Name                                   | Columns & Type                                                   | Query It Accelerates                                                                                                                                                                                                      |
| -------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pins_created_at_id_idx`                     | `(created_at DESC, id DESC)` **B-Tree**                          | Default Home feed keyset cursor pagination (`ORDER BY created_at DESC, id DESC LIMIT 31`).                                                                                                                                |
| `pins_status_created_at_id_idx`              | `(status, created_at DESC, id DESC)` **B-Tree**                  | **Human-Only Mode feed** (`WHERE status = 'human_verified' ORDER BY created_at DESC, id DESC`). Leading equality column `status` lets Postgres seek directly into the verified slice without scanning AI/unverified rows! |
| `pins_owner_id_created_at_id_idx`            | `(owner_id, created_at DESC, id DESC)` **B-Tree**                | Profile created-pins grid (`/[username]`) and hourly upload rate-limit count (`WHERE owner_id = $1 AND created_at >= $2`).                                                                                                |
| `pins_search_vector_gin_idx`                 | `USING gin (search_vector)` **GIN**                              | Full-text search (`/search?q=` and Category Bar tabs) over weighted title + tags + description.                                                                                                                           |
| `pin_tags_tag_id_pin_id_idx`                 | `(tag_id, pin_id)` **B-Tree**                                    | Finding **Related Pins** by shared tag IDs (`WHERE tag_id IN (...)`). Note: Primary key `(pin_id, tag_id)` only accelerates lookup by `pin_id`, NOT by `tag_id`!                                                          |
| `boards_owner_id_idx`                        | `(owner_id)` **B-Tree**                                          | Loading all boards on a profile or Save-to-Board picker.                                                                                                                                                                  |
| `board_pins_pin_id_idx`                      | `(pin_id)` **B-Tree**                                            | Checking which boards already contain a pin (`WHERE pin_id = $1`) + fast `ON DELETE CASCADE` when deleting a pin.                                                                                                         |
| `verification_requests_state_created_at_idx` | `(state, created_at ASC)` **B-Tree**                             | FIFO Admin review queue (`WHERE state = 'pending' ORDER BY created_at ASC`).                                                                                                                                              |
| `verification_requests_reviewer_id_idx`      | `(reviewer_id) WHERE reviewer_id IS NOT NULL` **Partial B-Tree** | Covering index on `reviewer_id` FK (added in migration #5 to clear Supabase Performance Advisor `0001_unindexed_foreign_keys` while saving space by excluding `NULL` pending rows).                                       |

### 4.3 Keyset (Cursor) Pagination vs `OFFSET` Pagination

Why does Pinboard use a Base64URL-encoded `(createdAt, id)` cursor (`src/lib/validation/search.ts`) instead of `LIMIT 30 OFFSET 60`?

1. **Performance ($O(\log N)$ vs $O(N)$):** `OFFSET 10000` forces Postgres to fetch and discard 10,000 rows on every request. Keyset pagination (`WHERE created_at < $ts OR (created_at = $ts AND id < $id)`) seeks straight to the exact B-Tree leaf in $O(\log N)$ time regardless of page depth.
2. **No Duplicate or Skipped Pins on Live Writes:** If a new pin is uploaded while you scroll page 1 → page 2, `OFFSET 30` shifts every row down by 1 and shows pin #30 a second time! Keyset pagination anchors to a stable tuple `(created_at, id)` so the boundary never drifts.
3. **Why include `id` as a tie-breaker?** Two pins seeded or uploaded in the same microsecond can share identical `created_at`. Pairing `(created_at DESC, id DESC)` guarantees a **strict total ordering** with zero dropped ties.
4. **Why fetch `limit + 1` (31 rows)?** Fetching 1 extra row tells us `hasMore = rows.length > limit` without running a separate expensive `COUNT(*)` query!
5. **Security of the cursor:** Because the cursor is embedded in a PostgREST `.or(...)` filter string (`src/features/search/data.ts:118`), `decodeFeedCursor()` strictly validates `createdAt` against `ISO_TIMESTAMP_REGEX` and `id` against `isValidUuid()` — preventing filter injection such as `2026-12-23"),id.neq.0` (verified in `tests/unit/search.test.ts:27-33`).

### 4.4 PostgreSQL Full-Text Search (GIN + Weighted `tsvector`) & Fallback

In `supabase/migrations/20261223000001:186-214`, `compute_pin_search_vector` builds a **weighted `tsvector`**:

- **Weight `A` (highest):** `title`
- **Weight `B` (medium):** aggregated `tags.name` joined via `pin_tags`
- **Weight `C` (standard):** `description`

**How it works internally:**

- `to_tsvector('english', text)` tokenizes text, strips English stop words (`the`, `is`, `and`), and reduces words to stemmed **lexemes** (`paintings` → `paint`, `cats` → `cat`, `running` → `run`).
- A **GIN (Generalized Inverted Index)** maps every lexeme → sorted posting list of matching row pointers (just like the index at the back of a textbook).
- `websearch_to_tsquery('english', query)` safely parses Google-style user queries — supporting `"exact phrases"`, `cat OR dog OR pets` (used by our Category Bar!), and `-excluded` words **without ever throwing syntax errors on weird punctuation** (unlike `to_tsquery`).
- **Trigger synchronization:**
  - `pins_before_write_search_vector` (`BEFORE INSERT OR UPDATE OF title, description ON pins`) updates `NEW.search_vector` synchronously before the row hits disk.
  - `pin_tags_after_write_search_vector` (`AFTER INSERT OR DELETE ON pin_tags`) calls `private.pin_tags_refresh_pin_search_vector()` (`SECURITY DEFINER`, because authenticated users lack `UPDATE` permission on `pins.search_vector`!) to recompute the pin's `search_vector` whenever tags change.
- **Substring fallback (`src/features/search/data.ts:160-183`):** If FTS returns 0 rows on page 1 (e.g., partial prefix or compound word), `searchPinsPage` runs `sanitizeIlikePattern(trimmed)` (stripping `%`, `_`, `\`, `,`, `(`, `)`, `*`, quotes so PostgREST filter syntax cannot be injected) and falls back to `title.ilike.%pattern%,description.ilike.%pattern%` — **while still applying `.eq("status", "human_verified")` when Human-Only Mode is active**.

### 4.5 Relational Joins & Row-Level Locking (`FOR UPDATE`)

- **PostgREST Embedded Joins (Eliminating N+1 & Waterfall Queries):**
  - Originally, `getPinDetailById` made 3 sequential HTTP calls (`pins` → `profiles` + `pin_tags` → `tags`), and `getFeedPage` made 2 (`pins` → `profiles`).
  - Because `pins.owner_id` has foreign key `pins_owner_id_fkey` → `profiles(id)` and `pin_tags` bridges `pins` ↔ `tags`, PostgREST translates `.select("..., creator:profiles!pins_owner_id_fkey(...), pin_tags(tags(id, name))")` into a **single SQL query** using `LEFT JOIN LATERAL` + JSON aggregation — cutting 3 round-trips to 1!
- **Pessimistic Row Locking (`SELECT ... FOR UPDATE`):**
  - Inside `public.review_verification_request` (`migration 000005:151-165`), `SELECT * INTO v_request FROM public.verification_requests WHERE id = p_request_id FOR UPDATE` acquires a **row-level exclusive write lock** on that verification request row for the duration of the transaction.
  - **Why:** If Admin A clicks **Approve** and Admin B clicks **Reject** at the exact same millisecond, Admin B's transaction blocks until Admin A commits, then sees `v_request.state <> 'pending'` and raises error `22023` (`Verification request has already been reviewed`) — preventing inconsistent split-brain state where a request is marked rejected while the pin was marked `human_verified`!

---

## 5. Defense-in-Depth Security Architecture

Never rely on a single security control. Pinboard implements **7 concentric defense layers**:

```mermaid
flowchart TD
  L1["Layer 1: Browser & Transport\nHTTPS/TLS, SameSite=Lax cookies, CSRF origin check on Server Actions"]
  L2["Layer 2: Edge/Proxy Guard (src/proxy.ts)\nFast redirect on protected routes, local JWT getClaims() verification, sanitizeNextPath()"]
  L3["Layer 3: Server Input Validation (Zod v4 + Magic Bytes)\nStrict schemas, reserved username block, binary header check, 50MP pixel bomb cap, EXIF strip"]
  L4["Layer 4: Server-Side Auth & Role Checks\ngetUser() on all mutations, caller role='admin' check, hourly rate limit (20/hr)"]
  L5["Layer 5: PostgreSQL Column Privileges (Migration #2)\nREVOKE ALL + explicit column GRANT (users cannot pass role, status, image_path on UPDATE)"]
  L6["Layer 6: PostgreSQL BEFORE Triggers (Migration #2)\nIndependent SQL guard raising 42501 if non-trusted role attempts forbidden column transition"]
  L7["Layer 7: Row Level Security + Non-Exposed private Schema + Private Storage (Migrations #3-#5)\nRow isolation on all 7 tables + storage.objects; private.is_admin(); 300s signed proof URLs"]

  L1 --> L2 --> L3 --> L4 --> L5 --> L6 --> L7
```

### 5.1 Why Row Level Security (RLS) Alone Is NOT Enough

This is one of the most important database security concepts in the entire project:

- **What RLS controls:** _Which rows_ a role can `SELECT`, `INSERT`, `UPDATE`, or `DELETE` (`USING` filters existing rows; `WITH CHECK` validates new/modified row state).
- **What RLS CANNOT control:** _Which columns_ inside an allowed row a user can modify!
- **Concrete attack:** Alice is legitimately allowed to `UPDATE` her own row in `public.profiles` (`using (auth.uid() = id)`) to change her bio. Because the Supabase anon key is public in the browser, Alice can open DevTools and send a raw PostgREST `PATCH /rest/v1/profiles?id=eq.<alice_id>` with body `{"role": "admin"}` — **bypassing our Next.js Server Action completely!**
- **How Pinboard stops this with TWO independent database layers (Migration #2):**
  1. **Layer 1 — SQL Column-Level Privileges:**
     ```sql
     revoke all on public.profiles from anon, authenticated;
     grant select on public.profiles to anon, authenticated;
     grant update (username, display_name, avatar_url, bio, human_only)
       on public.profiles to authenticated;
     ```
     Postgres immediately rejects any `UPDATE` referencing `role` with `42501 permission denied for table profiles`.
     Similarly on `public.pins`, `authenticated` has `grant update (title, description, source_url)` — making `status`, `image_path` (`HOM-10`), `owner_id`, and `declaration` untouchable!
  2. **Layer 2 — Defense-in-Depth `BEFORE INSERT OR UPDATE` Triggers:**
     Even if a future migration accidentally grants table-wide `UPDATE`, `enforce_profile_protected_columns()`, `enforce_pin_protected_columns()`, and `enforce_verification_request_protected_columns()` check `if public.is_trusted_server_role()` (`service_role`, `postgres`, `supabase_admin`) and otherwise raise `42501` if `NEW.role IS DISTINCT FROM OLD.role`, `NEW.status IS DISTINCT FROM OLD.status`, or `NEW.image_path IS DISTINCT FROM OLD.image_path`.
     And on pin `INSERT`, if a user declares `declaration = 'ai'` without passing `status`, the trigger automatically forces `NEW.status := 'ai'`; otherwise it forces `NEW.status := 'unverified'` (never `human_verified`).

### 5.2 `SECURITY DEFINER`, `search_path` Hijacking & the `private` Schema (Migration #5)

- **What `SECURITY DEFINER` does:** By default, Postgres functions run as `SECURITY INVOKER` (with the calling user's permissions). A `SECURITY DEFINER` function runs with the **function creator's privileges** (`postgres`, which bypasses RLS!).
- **Why we needed it in 3 places:**
  1. `private.is_admin()`: Checking `profiles.role = 'admin'` inside RLS policies cleanly without circular RLS recursion.
  2. `private.pin_tags_refresh_pin_search_vector()`: Refreshing `pins.search_vector` when a user modifies `pin_tags`, even though users have no `UPDATE` privilege on `pins.search_vector`.
  3. `public.review_verification_request(...)`: Atomically updating `verification_requests` AND setting `pins.status = 'human_verified'`.
- **Two classic Postgres vulnerabilities we specifically prevented:**
  1. **`search_path` hijacking:** If a `SECURITY DEFINER` function doesn't set `SET search_path = ''`, a malicious user could create a fake table/operator in a schema earlier in `search_path` and hijack privileged execution. Every single function in our migrations sets `set search_path = ''` and fully qualifies every object (`public.profiles`, `public.pins`).
  2. **Exposed `public` schema `EXECUTE` grant:** Postgres grants `EXECUTE` to `PUBLIC` (including `anon` and `authenticated`) by default on all newly created functions, and Supabase exposes every function in `public` as an HTTP RPC endpoint (`/rest/v1/rpc/<name>`)! Supabase Security Advisors flagged this after Migration #4. In Migration #5, we:
     - Created a non-exposed `private` schema (`revoke all on schema private from public, anon, authenticated;`).
     - Moved `is_admin()` and `pin_tags_refresh_pin_search_vector()` into `private`.
     - Revoked `EXECUTE` on `public.review_verification_request` from `public`, `anon`, and `authenticated`, granting it **exclusively to `service_role`**, AND explicitly verifying `p_reviewer_id` has `role = 'admin'` inside the SQL body!

### 5.3 Storage Bucket Security & Private Proof Protection

| Bucket        | Public? | Max Size | Who Can Read                              | Who Can Write                                                      | Purpose                                                                                                           |
| ------------- | ------- | -------- | ----------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `pins-public` | Yes     | 10 MB    | Everyone (`anon`, `authenticated`)        | **`service_role` ONLY** (zero user INSERT/UPDATE/DELETE policies!) | Final EXIF-stripped, verified-MIME pin images.                                                                    |
| `pin-uploads` | **No**  | 10 MB    | Owner only (`foldername[1] = auth.uid()`) | Owner only via signed upload URL                                   | Temporary raw upload staging; deleted immediately after server processing.                                        |
| `proofs`      | **No**  | 10 MB    | **Owner OR `private.is_admin()` only**    | Owner only under `<user_id>/<pin_id>/<uuid>.<ext>`                 | Private work-in-progress proof files; served to admins via 300-second signed URLs (`createSignedUrl(path, 300)`). |
| `avatars`     | Yes     | 2 MB     | Everyone                                  | Owner only under `<user_id>/*`                                     | Profile avatar images (magic-byte validated before upload).                                                       |

**Path Traversal Protection:** Before downloading a staged upload or proof file, `validateStagingPathForUser(userId, path)` and `validateProofPathForUserAndPin(userId, pinId, path)` reject `..`, backslashes, and any path not strictly prefixed with `${userId}/` (or `${userId}/${pinId}/`), preventing Bob from tricking the server into reading Alice's private file!

### 5.4 Open Redirect Defense (`sanitizeNextPath`)

When a visitor visits `/settings`, `proxy.ts` redirects them to `/login?next=%2Fsettings`. An attacker could craft a phishing link `https://pinboard.app/login?next=https://evil.com` or `?next=//evil.com` or `?next=/\evil.com`.
In `src/lib/validation/auth.ts:81-108`, `sanitizeNextPath`:

1. Rejects any string not starting with `/`, starting with `//` (protocol-relative URL), containing `\` (browsers normalize `\` to `/` in URLs!), or containing ASCII control characters (`\u0000-\u001f`).
2. Parses it against dummy origin `new URL(trimmed, "http://localhost")` and verifies `parsed.origin === "http://localhost"`.
3. Returns only `${parsed.pathname}${parsed.search}${parsed.hash}`, falling back to `"/"` on any anomaly.

### 5.5 `service_role` Isolation & Secret Hygiene

`SUPABASE_SERVICE_ROLE_KEY` bypasses ALL RLS policies and column grants.

- It is NEVER prefixed with `NEXT_PUBLIC_`.
- `src/lib/supabase/admin.ts` begins with `import "server-only";` — if any Client Component accidentally imports `admin.ts`, Next.js **fails the build at compile time**.
- `.env.local` is gitignored; `.env.example` contains only placeholder values; `supabase/seed/seed.ts` generates runtime random passwords if env vars aren't set; `@maya_studio` is locked with a discarded 32-byte random secret so nobody can log into the seed curator account.

---

## 6. End-to-End Execution Flows Traced Through Actual Code

### 6.1 Flow A: Pin Upload, IPTC AI Detection, EXIF Stripping & Publishing

**Why we don't send a 10 MB image straight into a Next.js Server Action:** Serverless functions (Vercel) enforce strict HTTP request body size limits (~4.5 MB on Hobby/Pro) and tie up serverless memory during slow user uploads. Instead, Pinboard uses the **Two-Phase Signed-URL Upload Pattern**:

```mermaid
sequenceDiagram
  autonumber
  actor User as Browser (PinUploadForm)
  participant SA as Server Actions (pins/actions.ts)
  participant Stg as Supabase Storage (pin-uploads / pins-public)
  participant Img as Media Engine (pins/image.ts)
  participant DB as PostgreSQL (pins + tags + triggers)

  User->>SA: createPinUploadUrlAction({ fileSize, mimeType })
  SA->>SA: getUser() + Zod size/mime + rate limit (<20/hr)
  SA->>Stg: createSignedUploadUrl("<userId>/<uuid>.<ext>")
  Stg-->>User: { path, token }
  User->>Stg: Direct PUT raw image bytes to private pin-uploads
  User->>SA: createPinAction({ stagingPath, title, description, tags, declaration })
  SA->>SA: getUser() + Zod + validateStagingPathForUser()
  SA->>Stg: admin.storage.from("pin-uploads").download(stagingPath)
  SA->>Img: processPinImage(rawBytes)
  Img->>Img: 1. detectImageMimeFromBytes (magic bytes)
  Img->>Img: 2. inspectAiMetadata (exifr IPTC/XMP + raw latin1)
  Img->>Img: 3. sharp(50MP cap).rotate() -> re-encode (strips EXIF/GPS)
  Img-->>SA: { buffer, width, height, hasAiMetadata }
  SA->>SA: determineInitialPinStatus(declaration, hasAiMetadata)
  SA->>Stg: admin upload clean image to pins-public (cacheControl: 31536000)
  SA->>DB: admin.from("pins").insert({ ..., status })
  DB->>DB: BEFORE trigger computes weighted search_vector
  SA->>DB: syncPinTags() -> upsert tags + insert pin_tags
  DB->>DB: AFTER trigger refreshes search_vector with tags
  SA->>Stg: finally { remove(stagingPath) from pin-uploads }
  SA-->>User: revalidatePath("/") + redirect("/pin/<pinId>")
```

**Traceable Code Facts:**

- If `pins` DB insert fails AFTER uploading to `pins-public`, the `catch` block cleans up `publicImagePath` so orphaned files don't leak storage (`src/features/pins/actions.ts`).
- `pin-uploads` raw staging file is ALWAYS deleted in `finally`, even if magic-byte validation fails, so raw GPS-containing photos never linger.
- `determineInitialPinStatus("human_made", true)` returns `"ai"` (`src/features/pins/status.ts:90-98`) — server metadata overrides a dishonest or mistaken user declaration.

---

### 6.2 Flow B: Clicking a Pin Card (0ms Instant Preview → Streaming Detail)

```mermaid
sequenceDiagram
  autonumber
  actor User as Browser
  participant Store as preview-store.ts
  participant Load as pin/[id]/loading.tsx
  participant Proxy as src/proxy.ts
  participant Page as pin/[id]/page.tsx (RSC)
  participant DB as PostgreSQL (ap-southeast-1)

  User->>Store: Click PinCard -> setClickedPinPreview(pin) [0ms]
  User->>Load: Client router immediately renders loading.tsx [0ms]
  Load->>Store: useSyncExternalStore reads cached preview (HOM-5 guarded)
  Load-->>User: Paints ALREADY-CACHED high-res photo + title + badge [0ms!]

  par Background Server Render (Vercel sin1)
    User->>Proxy: GET /pin/<id> (RSC payload)
    Proxy->>Proxy: No auth cookie -> 0ms | Has cookie -> local getClaims() (~1ms)
    Proxy->>Page: Forward to PinDetailSection
    Page->>DB: Promise.all([getPinDetailById (1 join), getHumanOnlyMode, getCurrentProfile])
    DB-->>Page: Single relational join (pins + creator + pin_tags->tags) [~3ms]
    Page-->>User: Stream full hero Pin card + description + tags
  and Independent Suspense Streams
    Page->>DB: PinSaveToBoardSection (boards + board_pins)
    Page->>DB: PinVerificationSection (verification_requests, owner only)
    Page->>DB: RelatedPinsSection (pin_tags -> pins, filtered by humanOnly)
    DB-->>User: Stream Save panel + Verification panel + Related Pins grid
  end
```

---

### 6.3 Flow C: Human-Only Mode Enforcement Across Every Surface

Human-Only Mode is **NOT** a CSS hide or JavaScript `.filter()` in the browser. Every single read path resolves `const humanOnly = await getHumanOnlyMode()` (`src/features/verification/preference.ts`) on the server:

- If signed in → reads `profile.human_only` from Postgres (`React.cache()`d).
- If visitor → reads `human_only` cookie (`"1"` → `true`, anything else → `false`).

Then `if (options.humanOnly) { query = query.eq("status", "human_verified"); }` is pushed straight into the SQL `WHERE` clause across **all 5 surfaces + 2 JSON endpoints**:

1. **Home Feed (`/`):** `getFeedPage({ humanOnly })` (`src/features/search/data.ts:112-114`)
2. **Search & Category Bar (`/search`, `/?category=`):** `searchPinsPage({ query, humanOnly })` — applied to **both** the GIN FTS query AND the `ilike` fallback query (`src/features/search/data.ts:156-180`)
3. **Related Pins (`/pin/[id]`):** `getRelatedPinsByTags(pin.id, tagIds, { humanOnly })` (`src/features/pins/data.ts:129-131`)
4. **Boards (`/[username]/[board]`):** `getBoardDetail(username, slug, { humanOnly })` (`src/features/boards/data.ts:95-97`)
5. **Profiles (`/[username]`):** `getProfileCreatedPins(profile.id, { humanOnly })` (`src/features/auth/data.ts:86-88`)
6. **Pagination APIs:** `GET /api/feed` and `GET /api/search` independently resolve `getHumanOnlyMode()` on the server — so even a raw `curl` or infinite-scroll fetch respects the user's mode.
7. **Direct Link Guard (`HOM-5`):** On `/pin/[id]`, if `humanOnly && pin.status !== "human_verified" && searchParams.view !== "anyway"`, the server returns a warning card with **View anyway** (`/pin/[id]?view=anyway`) and never renders the hidden image URL in the HTML!

---

### 6.4 Flow D: Creator Proof Submission & Atomic Admin Verification

```mermaid
sequenceDiagram
  autonumber
  actor Creator as Creator (Pin Owner)
  actor Admin as Admin (@pinboard_admin)
  participant SA as verification/actions.ts
  participant Stg as Private Bucket (proofs)
  participant DB as PostgreSQL (RLS + RPC)

  Creator->>SA: createProofUploadUrlAction({ pinId, fileSize, mimeType })
  SA->>DB: Verify owner_id = user.id, status = 'unverified', no existing request
  SA->>Stg: createSignedUploadUrl("<userId>/<pinId>/<uuid>.<ext>")
  Creator->>Stg: Direct PUT proof image into private proofs bucket
  Creator->>SA: submitVerificationRequestAction({ pinId, proofPath, note })
  SA->>Stg: Download proof bytes -> check magic bytes & <= 10MB
  SA->>DB: Authenticated INSERT verification_requests (RLS checks owner + unverified; UNIQUE pin_id blocks resubmission)

  Admin->>DB: GET /admin/review -> getPendingVerificationRequests()
  DB-->>Admin: Pending queue (FIFO by created_at ASC)
  Admin->>Stg: admin.storage.from("proofs").createSignedUrl(proofPath, 300)
  Admin->>SA: reviewVerificationRequestAction({ requestId, decision, reason })
  SA->>SA: getUser() + verify profiles.role === 'admin'
  SA->>DB: admin.rpc("review_verification_request", { p_request_id, p_decision, p_reviewer_id, p_reason })
  DB->>DB: Verify p_reviewer_id is admin -> SELECT ... FOR UPDATE -> state === 'pending'
  DB->>DB: Atomic UPDATE verification_requests + (if approved) UPDATE pins SET status='human_verified'
  SA-->>Admin: revalidatePath("/admin/review"), revalidatePath("/pin/<id>"), revalidatePath("/")
```

---

### 6.5 Flow E: Idempotent Seeding & Off-App Cloud Curation

Look at how `supabase/seed/helpers.ts`, `supabase/seed/seed.ts`, and `supabase/seed/curate.ts` achieve **safe, repeatable, idempotent data engineering**:

1. **Deterministic UUIDs (`deterministicUuid(seedKey)`):**
   - Computes `SHA-256(seedKey)` (e.g., `"met:436535"`, `"cma:94979"`, `"flickr:https://..."`, `"unsplash:abc123"`).
   - Slices the first 16 bytes, sets RFC 4122 UUID version nibble (`bytes[6] = (bytes[6] & 0x0f) | 0x40`) and variant bits (`bytes[8] = (bytes[8] & 0x3f) | 0x80`), and formats as `8-4-4-4-12` hex.
   - **Why this matters:** Running `pnpm run seed` 10 times always computes the exact same UUID for the exact same source item — `existingPinIds.has(draft.id)` skips it in O(1) RAM before downloading a single byte, and Postgres's `PRIMARY KEY (id)` guarantees 0 duplicates even under concurrent runs!
2. **Bounded Concurrency (`runWithConcurrency(items, 6, worker)`):**
   - Firing 320 `Promise.all` network downloads simultaneously would exhaust sockets and trigger upstream rate limits; processing 1 by 1 serially takes 10+ minutes.
   - A 6-worker async pool pulls from a shared index counter (`nextIndex++`) — safe in single-threaded JS between `await` points — cutting 300 downloads + Sharp compressions + Storage uploads down to ~85 seconds!
3. **Lifestyle-First 80/20 Interleaved Timestamps (`interleaveByBucket`):**
   - Splits lifestyle pin IDs into 4 parallel streams interleaved round-robin with 1 museum stream (`~80%` modern lifestyle / `~20%` verified art on early feed pages), assigning deterministic timestamps spaced 10 minutes apart starting at `2026-12-20T12:00:00Z` going backwards — ensuring any real user upload (`now()`) always sits at slot #1!
4. **Zero-IDE Cloud Curation (`.github/workflows/curate-seed.yml`):**
   - Runs `supabase/seed/curate.ts` on GitHub's cloud runner via `workflow_dispatch` (with custom `topics`, `per_topic`, `max_total_pins` inputs) or weekly cron, querying Unsplash (`orientation=portrait&order_by=popular`) and Pixabay (`editors_choice=true&orientation=vertical`) while halting cleanly at `MAX_TOTAL_PINS=1500` so Supabase's 1 GB Free Storage limit is never exceeded.

---

## 7. Testing Pyramid, Real Debugging Case Studies, Limitations & Trade-Offs

### 7.1 The Three-Tier Testing Pyramid

```mermaid
flowchart TB
  E2E["Playwright Chromium E2E (12 tests)\nFull browser + Next.js production server + real Supabase Auth/DB/Storage\ntests/e2e/{smoke,auth,pins,feed-search,boards,human-only-mode}.spec.ts"]
  INT["Adversarial Live Security Integration (17 tests)\nReal HTTP requests as Alice, Bob, Anon, Admin attempting privilege escalation & data theft\ntests/integration/rls-security.test.ts"]
  UNIT["Fast Pure Unit & Static Migration Tests (54 tests)\nZod schemas, magic bytes, sharp EXIF stripping, exifr AI detection, cursors, slugs, SQL migration assertions\ntests/unit/*.test.ts"]

  E2E --> INT --> UNIT
```

**Why the 17 Adversarial Integration Tests (`tests/integration/rls-security.test.ts`) Are Special:**
Mocking Supabase in unit tests never proves your SQL RLS policies actually work! Our integration suite spins up real temporary users (`Alice`, `Bob`, `Admin`) against live Supabase over HTTP and actively **attacks** our own database:

- Alice attempts `INSERT` and `UPDATE` setting `profiles.role = 'admin'` → **must fail**
- Alice attempts `INSERT` setting `pins.status = 'human_verified'` → **must fail**
- Alice attempts `UPDATE` changing `pins.status` or `pins.image_path` (`HOM-10`) → **must fail**
- Bob & Anon attempt to read Alice's private board, its `board_pins`, or insert into it → **must return 0 rows / fail**
- Bob & Anon attempt to read Alice's `verification_requests` row, download/sign Alice's private `proofs` file, or download Alice's private `pin-uploads` staging file → **must fail**
- Alice attempts to resubmit a second verification request, tamper with `state = 'approved'`, or invoke `review_verification_request` RPC directly → **must fail**
- Only trusted `service_role` passing an Admin `p_reviewer_id` succeeds → **must pass**

Every test deletes its temporary users, rows, and Storage objects in `finally` blocks so the live DB stays spotless.

### 7.2 Real Debugging Case Studies From Building This Codebase

Understanding **how real bugs were diagnosed and fixed** demonstrates deep engineering maturity in a viva:

1. **Bug: Next.js 16 `blocking-prerender-current-time` error during build/dev**
   - _Symptom:_ Accessing `@supabase/supabase-js` inside Server Components crashed with a prerender error complaining about `Date.now()`.
   - _Root cause:_ Under Next.js 16 `cacheComponents: true`, Next.js probes components during build to see if they can be statically prerendered; calling `Date.now()` before declaring dynamic I/O is forbidden.
   - _Fix:_ Calling `await io()` from `next/cache` at the top of `createClient()` in `src/lib/supabase/server.ts`.
2. **Bug: `useParams()` threw `CLIENT_HOOK_DYNAMIC` in `src/app/pin/[id]/loading.tsx`**
   - _Symptom:_ Production build failed prerendering `/pin/[id]` after adding our instant click preview in `loading.tsx`.
   - _Root cause:_ `loading.tsx` IS the static Suspense fallback; calling dynamic Next.js URL hooks inside a fallback outside `<Suspense>` breaks static shell generation.
   - _Fix:_ Read `window.location.pathname` inside `useSyncExternalStore`'s client snapshot (returning `null` on server), keeping `loading.tsx` 100% statically prerenderable while still delivering 0ms client previews!
3. **Bug: `useOptimistic` Navigation Race in `human-only-mode.spec.ts`**
   - _Symptom:_ Clicking `HumanOnlyToggle` and immediately calling `page.goto("/")` left Human-Only Mode OFF on the home page.
   - _Root cause:_ `useOptimistic` updated `aria-checked="true"` synchronously at 0ms while `setHumanOnlyModeAction(true)` was still in-flight to Singapore Postgres; immediate hard navigation aborted the pending HTTP POST before Postgres committed.
   - _Fix:_ `HumanOnlyToggle` already sets `disabled={isPending}`; waiting for the button to re-enable (`toBeEnabled()`) confirms the Server Action round-trip committed cleanly.
4. **Bug: 2–5 Second Pin Click Latency on Vercel**
   - _Diagnosis:_ Measured live DB RTT (225ms) and traced 9 sequential round-trips across oceans (`Pakistan → Vercel iad1 US-East → Supabase ap-southeast-1 Singapore`) plus triple-remounting masonry columns and un-cached auth calls.
   - _Fix:_ `vercel.json` `"regions": ["sin1"]` + `supabase.auth.getClaims()` local JWT verification + single PostgREST relational joins + React `cache()` + `<Suspense>` streaming + `0ms` click preview handoff + `<link rel="preconnect">` + 1-year Storage `cacheControl`.
5. **Bug: Supabase Security Advisors `0028`/`0029` on `SECURITY DEFINER` Functions**
   - _Root cause:_ Functions created in `public` inherit default `EXECUTE` for `PUBLIC` (`anon`, `authenticated`) and become callable HTTP RPC endpoints via PostgREST.
   - _Fix:_ Migration #5 created a non-exposed `private` schema, relocated internal helpers, revoked public `EXECUTE` on `review_verification_request`, and added a partial covering index on `verification_requests(reviewer_id)`.
6. **Bug: `sharp` `mozjpeg: true` JPEGs Rejected by `python-docx`**
   - _Root cause:_ `mozjpeg` strips the legacy `APP0 (JFIF)` marker in favor of minimal headers; strict header parsers expecting JFIF/Exif magic offsets reject it.
   - _Fix:_ Used quantized 1280px PNGs for `report.docx` embedding while keeping WebP for web delivery.

### 7.3 Honest Limitations, Engineering Trade-Offs & Potential Improvements

| Area                                                  | Current Trade-Off / Limitation                                                                                                           | Why We Accepted It                                                                                                                              | How to Improve at Scale                                                                                                |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **Human-Only Mode Proof**                             | Cannot cryptographically prove an image is human-made; metadata can be stripped (e.g., taking a screenshot) and WIP proofs can be faked. | Fundamentally impossible to prove 100% provenance without hardware camera attestation; PRD Section 5.4 mandates transparent honesty.            | Integrate **C2PA / Content Credentials** cryptographic signature verification (`c2pa-node`) alongside admin review.    |
| **Local `getClaims()` JWT Verification**              | If a user is banned/deleted, read-only SSR pages still trust their signed JWT until access-token expiry (~1 hr).                         | Eliminates ~250ms remote Auth latency on every navigation while mutations still call `getUser()`.                                               | Shorten JWT TTL (e.g., 5–15 min) or check a Redis revocation list for high-security apps.                              |
| **Single-Region Deployment (`sin1`)**                 | Blazing fast in South/Southeast Asia (co-located with Supabase `ap-southeast-1`), slower for users in US/Europe.                         | Matches our target users & Supabase Postgres primary region without distributed write complexity.                                               | Add Postgres read replicas in `us-east-1` / `eu-west-1` with geo-routed Vercel Fluid Compute.                          |
| **`images: { unoptimized: true }`**                   | Serves a single pre-compressed 600px WebP rather than generating per-device `srcset` sizes on the fly.                                   | Avoids Vercel Hobby 1,000-image optimization cap and `/_next/image` proxy latency; 600px WebP (~40KB) looks crisp on 2× mobile & desktop cards. | Generate 2 sizes on upload (`thumb-400.webp` + `full-1200.webp`) in `pins/actions.ts`.                                 |
| **In-App Rate Limiting (`countRecentUploadsByUser`)** | Queries Postgres `pins` count over the last 60 minutes (allows minor burst races and costs 1 DB query).                                  | Zero external Redis infrastructure needed for MVP; backed by `pins_owner_id_created_at_id_idx`.                                                 | Use Upstash Redis sliding-window rate limiter at the Edge (`proxy.ts`) covering login/signup/API routes too.           |
| **Keyword Search vs Semantic Search**                 | Postgres FTS + `ilike` matches text (titles/tags/descriptions), not visual similarity ("red minimalist chair" if untitled).              | Zero ML inference cost, sub-10ms GIN index queries, deterministic results.                                                                      | Add **`pgvector`** embeddings (CLIP image + text embeddings) for true visual similarity search & smarter Related Pins. |

---

## 8. Core Mastery Checklist & Comprehensive Viva Q&A (36 Questions)

### 8.1 Concepts You Must Master Cold Before Your Viva

- [ ] Difference between **Authentication** (who are you? → JWT / GoTrue) vs **Authorization** (what can you do? → RLS + Column Grants + Triggers).
- [ ] Why **RLS alone cannot protect individual columns** like `profiles.role` or `pins.status`.
- [ ] Difference between `getSession()` (unsafe on server), `getClaims()` (local JWKS verification, ~0ms), and `getUser()` (live Auth server check).
- [ ] Why **`SECURITY DEFINER`** functions need `SET search_path = ''` and shouldn't live in the exposed `public` schema.
- [ ] Why **Keyset (Cursor) Pagination** beats `OFFSET` ($O(\log N)$ vs $O(N)$, no drift/duplicates).
- [ ] How **GIN indexes** and **weighted `tsvector`** (`A` title, `B` tags, `C` description) power full-text search.
- [ ] Why **Two-Phase Signed-URL Uploads** + **magic bytes** + **`sharp` (`libvips`) EXIF stripping** + **`limitInputPixels`** are required for safe image handling.
- [ ] How **Next.js 16 App Router** separates `src/proxy.ts`, Server Components, Client Components, Server Actions, Route Handlers, `<Suspense>` streaming, and `React.cache()`.
- [ ] Why **Vercel `sin1` co-location** with Supabase `ap-southeast-1`, `<link rel="preconnect">`, and `Cache-Control: max-age=31536000` drastically cut latency.
- [ ] The **honest technical limitation** of Human-Only Mode and what `"Verified human"` actually guarantees.

---

### 8.2 Architecture, Next.js 16 & React 19 Viva Questions

**Q1. Why did you choose Next.js App Router with Server Components instead of a pure React SPA (like Vite) talking directly to Supabase from the browser?**

> **A:** Three reasons: (1) **Security boundaries** — image processing (`sharp`), IPTC AI metadata inspection (`exifr`), rate limiting, and `SUPABASE_SERVICE_ROLE_KEY` must NEVER run in the browser; (2) **Performance & SEO** — Server Components execute right next to Supabase (`sin1` ↔ `ap-southeast-1` in ~3ms), ship zero data-fetching JS to the browser, and render complete HTML with dynamic `generateMetadata` OpenGraph tags; (3) **Single codebase** — Server Actions give end-to-end typed RPC mutations with automatic CSRF origin checking without maintaining a separate Express/Fastify backend.

**Q2. What is the difference between a Server Component, a Client Component, a Server Action, and an API Route Handler in your codebase?**

> **A:** Server Components (default in `src/app/`, e.g. `page.tsx`, `pin/[id]/page.tsx`) run strictly on the server to read data and render HTML; they cannot use `useState` or browser APIs. Client Components (`"use client"`, e.g. `PinMasonryGrid`, `HumanOnlyToggle`, `SignUpForm`) hydrate in the browser for interactivity. Server Actions (`"use server"`, e.g. `createPinAction`, `createBoardAction`) are server-side POST endpoints for mutations invoked directly from forms/handlers with `revalidatePath()`. Route Handlers (`src/app/api/feed/route.ts`, `/api/search/route.ts`) are standard HTTP `GET` JSON endpoints used for browser-driven infinite scroll pagination.

**Q3. What is `src/proxy.ts` and why didn't you name it `middleware.ts`?**

> **A:** Next.js 16 deprecated `middleware.ts` and replaced it with `src/proxy.ts` exporting `proxy(request: NextRequest)`. It intercepts matched requests before routes render to enforce protected-route redirects (`/settings`, `/create`, `/admin` → `/login?next=...`), bounce logged-in users away from `/login` and `/signup`, and refresh expiring Supabase auth cookies via `getClaims()`.

**Q4. Explain why `React.cache()` is safe for multi-user authentication data like `getCurrentUser()` and `getCurrentProfile()`.**

> **A:** `React.cache()` is strictly **per-request** memoization scoped to a single React server render tree — NOT a global cross-user cache! If `SiteHeader`, `LeftRailLinks`, `getHumanOnlyMode`, and `PinDetailSection` all call `getCurrentProfile()` during Request #1, Postgres is queried once. When Request #2 arrives from another user, React starts a brand-new cache map so user data never leaks across requests.

**Q5. Why did you need `await io()` in `src/lib/supabase/server.ts`?**

> **A:** We enabled Next.js 16 `cacheComponents: true` (Partial Prerendering). During build-time prerender probing, Next.js detects any call to `Date.now()` inside a component that hasn't explicitly opted into dynamic request I/O. Because `@supabase/supabase-js` internally calls `Date.now()`, calling `await io()` from `next/cache` signals to Next.js that `createClient()` requires request-time I/O and should run inside a dynamic `<Suspense>` boundary rather than failing static prerendering.

**Q6. Why did you use `useOptimistic` in `HumanOnlyToggle` instead of `useState` + `useEffect`?**

> **A:** Syncing a prop (`initialEnabled`) into local state via `useEffect` causes an extra render pass and violates React 19's `react-hooks/set-state-in-effect` ESLint rule. `useOptimistic(initialEnabled)` flips the switch immediately on click while `startTransition` runs `setHumanOnlyModeAction(nextValue)` and `router.refresh()`, automatically reverting if the Server Action fails and reconciling cleanly with the refreshed server prop.

**Q7. How does your 0ms Pin Detail click preview work without violating Human-Only Mode (`HOM-5`)?**

> **A:** Clicking a `PinCard` stores `{ id, title, imageUrl, width, height, status, creator }` in `preview-store.ts` (memory + `sessionStorage`). Next.js immediately renders `src/app/pin/[id]/loading.tsx`, which uses `useSyncExternalStore` to read `window.location.pathname` and display that already-cached photo at 0ms while the server streams full details. To protect `HOM-5`, `readSafePreviewFromWindow()` checks `document.cookie` for `human_only=1` and refuses to render any preview whose `status !== "human_verified"`.

**Q8. Why does `PinMasonryGrid` use `masonic` instead of plain CSS `columns-5`?**

> **A:** CSS multi-column layout (`column-count`) fills Column 1 completely from top to bottom before starting Column 2! That breaks chronological ordering (newest pins appear in column 1, older ones at the top of column 5) AND causes violent layout jumps whenever infinite scroll appends 30 more items. `masonic` places items left-to-right into the shortest column and virtualizes off-screen DOM nodes (`overscanBy={3}`), maintaining 60fps scrolling with stable infinite scroll. We still use CSS `columns` purely as the zero-JS SSR fallback before client hydration.

**Q9. Why did `useSyncExternalStore` require caching `memoryPreview` inside `preview-store.ts`?**

> **A:** React's `useSyncExternalStore` compares `Object.is(prevSnapshot, nextSnapshot)`. If `getSnapshot` calls `JSON.parse(sessionStorage.getItem(...))` directly, every call allocates a brand-new object reference, causing React to think the store changed on every render and throw an infinite-render error. Caching the parsed object in `memoryPreview` guarantees referential stability for the same `pinId`.

---

### 8.3 PostgreSQL, Schema Design & Query Performance Viva Questions

**Q10. Explain every table in your schema and how relationships enforce referential integrity.**

> **A:** There are 7 tables in `public`: `profiles` (1:1 with `auth.users`, `ON DELETE CASCADE`), `pins` (many:1 `profiles`, `CASCADE`), `tags` (unique lowercase names), `pin_tags` (many:many join table between `pins` and `tags` with composite PK `(pin_id, tag_id)`), `boards` (many:1 `profiles`, unique `(owner_id, slug)`), `board_pins` (many:many join table with composite PK `(board_id, pin_id)` enforcing a pin can only be saved once per board), and `verification_requests` (1:1 with `pins` via `pin_id UNIQUE` enforcing no resubmission, plus `reviewer_id` referencing `profiles` with `ON DELETE SET NULL` so audit history survives if an admin account is deleted).

**Q11. Why did you use Keyset (Cursor) Pagination instead of `OFFSET` / `LIMIT`?**

> **A:** `OFFSET N` scales linearly $O(N)$ because Postgres still has to scan and discard `N` rows, AND it suffers from page drift (duplicates or skipped pins) whenever new pins are inserted while a user scrolls. Keyset pagination uses the composite B-Tree index `(created_at DESC, id DESC)` with a Base64URL-encoded `(createdAt, id)` tuple cursor, giving constant $O(\log N)$ seek speed and zero drift. Fetching `limit + 1` (31 rows) detects whether another page exists without a separate `COUNT(*)` query.

**Q12. Why is `id` included as the second column in `(created_at DESC, id DESC)`?**

> **A:** Timestamps are not guaranteed unique (batch seeds or simultaneous uploads can share identical `created_at`). Adding `id DESC` creates a deterministic **strict total order**, so `(created_at < $ts) OR (created_at = $ts AND id < $id)` never skips or duplicates rows with matching timestamps.

**Q13. How does your PostgreSQL full-text search work internally, and how are tags kept in sync?**

> **A:** `pins.search_vector` is a `tsvector` column indexed with a **GIN (Generalized Inverted Index)** (`pins_search_vector_gin_idx`). `compute_pin_search_vector()` assigns relevance weights: `A` to `title`, `B` to aggregated `tags.name`, and `C` to `description` using the `'english'` text search dictionary (stemming + stop-word removal). Two triggers maintain it automatically: `pins_before_write_search_vector` (`BEFORE INSERT OR UPDATE OF title, description`) and `pin_tags_after_write_search_vector` (`AFTER INSERT OR DELETE ON pin_tags`, running as `SECURITY DEFINER` in schema `private` because users don't have `UPDATE` permission on `pins.search_vector`). Queries use `websearch_to_tsquery('english', q)` so users and the Category Bar can safely use `OR` (`cat OR dog OR pets`) without syntax errors.

**Q14. Why did you add an `ilike` fallback in `searchPinsPage` and how did you prevent PostgREST filter injection?**

> **A:** English full-text stemming only matches complete stemmed words (`cats` matches `cat`), not partial prefixes (`pho` for `photography`) or unusual compound tokens. When FTS returns 0 rows on page 1, `searchPinsPage` falls back to `title.ilike.%pattern%,description.ilike.%pattern%`. Because PostgREST `.or()` parses `,`, `(`, `)`, `%`, `_`, `*`, and quotes as filter syntax, `sanitizeIlikePattern()` strips all operator delimiters before interpolating — preventing filter injection (unit-tested in `tests/unit/search.test.ts`).

**Q15. How does your database enforce "at most 5 tags per pin" and "no duplicate pin in a board"?**

> **A:** Duplicate saves in a board are prevented structurally by `PRIMARY KEY (board_id, pin_id)` on `board_pins` (Postgres raises `23505`). "At most 5 tags per pin" cannot be expressed as a single-row `CHECK` constraint, so we enforce it both in Zod (`pinCreateSchema`) AND in the database via `BEFORE INSERT` trigger `pin_tags_enforce_max_five` (`enforce_max_tags_per_pin()`), which counts existing `pin_tags` for `NEW.pin_id` and raises `23514` if `>= 5`.

**Q16. What happens if two admins click Approve and Reject on the same verification request at the exact same millisecond?**

> **A:** Inside `public.review_verification_request`, the SQL runs `SELECT * INTO v_request FROM public.verification_requests WHERE id = p_request_id FOR UPDATE;`. Postgres acquires a **pessimistic row-level exclusive lock**. The second admin's transaction waits until the first commits, then reads the newly committed row where `state <> 'pending'`, and aborts with error `22023` (`Verification request has already been reviewed`). That makes the state transition atomic and race-free.

**Q17. Why did you create a partial index on `verification_requests(reviewer_id) WHERE reviewer_id IS NOT NULL`?**

> **A:** Foreign keys in Postgres are NOT automatically indexed; deleting a profile referenced by `reviewer_id` (`ON DELETE SET NULL`) would force a sequential scan of `verification_requests`. Adding a **partial index** (`WHERE reviewer_id IS NOT NULL`) indexes only already-reviewed rows, saving disk/RAM by excluding all pending rows whose `reviewer_id` is `NULL`, and cleared Supabase Advisor `0001_unindexed_foreign_keys`.

**Q18. Why did you replace multiple sequential queries in `getPinDetailById` and `getFeedPage` with embedded PostgREST selects?**

> **A:** Previously, `getPinDetailById` executed 3 sequential HTTP round-trips (`pins` → `profiles` + `pin_tags` → `tags`). PostgREST inspects foreign keys (`pins_owner_id_fkey`, `pin_tags`) and compiles `.select("..., creator:profiles!pins_owner_id_fkey(...), pin_tags(tags(id, name))")` into a single SQL query with lateral joins — eliminating 2 full network round-trips on every pin load.

---

### 8.4 Security, RLS & Cryptography Viva Questions

**Q19. Why is Row Level Security (RLS) alone insufficient to stop a user from making themselves an `admin` or setting `pins.status = 'human_verified'`?**

> **A:** RLS operates at the **row** granularity (`USING` / `WITH CHECK`), not the **column** granularity. Because Alice is allowed to `UPDATE` her own `profiles` row (to edit her bio) and `UPDATE` her own `pins` row (to edit her title), RLS would allow her to send a raw PostgREST `PATCH` containing `{"role": "admin"}` or `{"status": "human_verified"}` directly from the browser using the public anon key! We block this with **two independent database layers**: (1) `REVOKE ALL` + explicit column-level `GRANT UPDATE (username, display_name, avatar_url, bio, human_only)` on `profiles` and `GRANT UPDATE (title, description, source_url)` on `pins`, AND (2) `BEFORE INSERT OR UPDATE` triggers raising `42501` if any non-trusted role attempts to modify protected columns.

**Q20. Explain the difference between `supabase.auth.getSession()`, `getClaims()`, and `getUser()`.**

> **A:** `getSession()` reads the cookie without verifying the cryptographic signature — completely unsafe on the server because an attacker can forge any `sub` user ID. `getClaims()` cryptographically verifies the JWT signature locally against Supabase's cached asymmetric JWKS public keys (~0ms, safe for SSR reads and `proxy.ts`). `getUser()` makes a live HTTPS request to Supabase Auth to verify the token AND check that the session hasn't been revoked or deleted in `auth.sessions` (used in all state-changing Server Actions).

**Q21. Why did Supabase Security Advisors flag your initial `SECURITY DEFINER` functions, and how did Migration #5 fix it?**

> **A:** In Postgres, every function created in `public` automatically receives `GRANT EXECUTE TO PUBLIC` (which includes `anon` and `authenticated`), and Supabase exposes every `public` function over HTTP at `/rest/v1/rpc/<fn>`. Migration #5 created a non-exposed `private` schema, moved `is_admin()` and `pin_tags_refresh_pin_search_vector()` into `private`, revoked `anon`/`authenticated` `EXECUTE` on `public.review_verification_request`, restricted it exclusively to `service_role`, and added an internal check confirming `p_reviewer_id` has `role = 'admin'`.

**Q22. Why does every SQL function in your migrations include `SET search_path = ''`?**

> **A:** To prevent **`search_path` hijacking** (especially critical in `SECURITY DEFINER` functions). If `search_path` is mutable, an attacker could shadow a table or operator name in a writable schema earlier in `search_path` and trick a privileged function into executing attacker-controlled code. Setting `search_path = ''` forces every table/function reference to be schema-qualified (`public.profiles`, `public.pins`).

**Q23. How do you guarantee private boards (`is_private = true`) and private verification proofs cannot be read by another user?**

> **A:** On `public.boards`, RLS policy `boards_select_public_or_owner` enforces `not is_private or (select auth.uid()) = owner_id`. On `public.board_pins`, policy `board_pins_select_visible_board` checks `EXISTS (SELECT 1 FROM public.boards b WHERE b.id = board_id AND (not b.is_private OR b.owner_id = (select auth.uid())))` so saved pin IDs inside private boards cannot be leaked even via direct `board_pins` queries. On Storage bucket `proofs` (`public = false`), `storage.objects` policy `proofs_select_owner_or_admin` restricts reads to `(storage.foldername(name))[1] = auth.uid()::text OR private.is_admin()`. Admins view proofs via 300-second signed URLs (`createSignedUrl(path, 300)`). All of these are actively attacked and proven in `tests/integration/rls-security.test.ts`.

**Q24. Why wrap `auth.uid()` inside `(select auth.uid())` in RLS policies?**

> **A:** Postgres InitPlan optimization! Writing bare `auth.uid()` can force Postgres to re-evaluate the function for every scanned row. Wrapping it as `(select auth.uid())` turns it into a scalar subquery evaluated **once per query** and cached for all rows — significantly faster on large tables (and recommended by Supabase Performance Advisors).

**Q25. How do you prevent Open Redirect attacks on `/login?next=...`?**

> **A:** `sanitizeNextPath()` (`src/lib/validation/auth.ts`) rejects anything not starting with `/`, anything starting with `//` (protocol-relative redirect to another domain), anything containing `\` (normalized to `/` by browsers), and any ASCII control characters, then parses it with `new URL(trimmed, "http://localhost")` and verifies `parsed.origin === "http://localhost"`.

**Q26. How do you guarantee `SUPABASE_SERVICE_ROLE_KEY` can never accidentally leak into client-side JavaScript?**

> **A:** Three safeguards: (1) It has no `NEXT_PUBLIC_` prefix (Next.js only inlines `NEXT_PUBLIC_*` into client bundles); (2) `src/lib/supabase/admin.ts` starts with `import "server-only";`, which causes a hard compile-time build error if any `"use client"` file imports it directly or transitively; (3) `.env.local` is gitignored and never committed.

**Q27. Why couldn't you simply delete `@maya_studio` when locking down demo accounts?**

> **A:** Because `pins.owner_id` and `boards.owner_id` reference `profiles(id)` with `ON DELETE CASCADE`! Deleting `@maya_studio` would cascade-delete all seeded lifestyle pins and starter boards. Instead, we rotated `@maya_studio`'s password in Supabase Auth to a discarded 32-byte crypto-random secret (making login impossible while preserving all public pins) and rotated `@pinboard_admin` to a strong private password stored outside the repository.

---

### 8.5 Media Processing, Human-Only Mode & Performance Viva Questions

**Q28. Why do you inspect magic bytes instead of checking `file.type` or `.jpg` file extensions?**

> **A:** Both the filename extension and the HTTP `Content-Type` header are attacker-controlled strings. `detectImageMimeFromBytes()` inspects the actual binary file signature (`FF D8 FF` for JPEG, `89 50 4E 47 0D 0A 1A 0A` for PNG, `RIFF....WEBP` for WebP) after downloading the staged file on the server, rejecting spoofed HTML/SVG/executable files before `sharp` ever touches them.

**Q29. Why do you re-encode every uploaded pin with `sharp` instead of copying the raw uploaded file straight to `pins-public`?**

> **A:** Four security and UX reasons: (1) **Privacy (EXIF/GPS stripping):** Smartphone photos embed exact GPS coordinates and camera metadata; re-encoding without `.withMetadata()` strips all EXIF/GPS/IPTC chunks; (2) **Auto-orientation:** `.rotate()` bakes EXIF orientation into upright pixels; (3) **Exploit/polyglot neutralization:** Re-encoding destroys trailing payloads or malformed chunks hidden inside polyglot images; (4) **Reliable dimensions:** `sharp` outputs exact `width` and `height` stored in Postgres so `PinCard` reserves exact `aspectRatio` with zero Cumulative Layout Shift (CLS).

**Q30. Why do you inspect AI metadata BEFORE running `sharp`, and how does `HOM-7` work?**

> **A:** Because `sharp` strips all metadata during re-encoding! `processPinImage` runs `inspectAiMetadata(inputBuffer)` on the raw bytes first — parsing IPTC/XMP via `exifr` plus a raw XMP/Latin-1 fallback looking for `DigitalSourceType` values `trainedAlgorithmicMedia` or `compositeWithTrainedAlgorithmicMedia`. If detected, `determineInitialPinStatus()` forces `status = 'ai'` even if the user declared `"human_made"`.

**Q31. Why is replacing a pin's image forbidden on edit (`HOM-10`)?**

> **A:** Bait-and-switch attack! A malicious creator could upload a genuine human sketch, submit valid WIP proof, earn the **`Verified human`** badge from an admin, and then edit the pin to swap its `image_path` to an AI-generated image while keeping `status = 'human_verified'`. Both `GRANT UPDATE (title, description, source_url)` and trigger `enforce_pin_protected_columns()` make `image_path` permanently immutable after `INSERT`.

**Q32. What is the fundamental limitation of Human-Only Mode — can it _prove_ an image was made by a human?**

> **A:** **No.** Metadata can be stripped simply by re-saving or screenshotting an AI image, and work-in-progress proof images can themselves be generated or faked. `"Verified human"` strictly means an admin reviewed the submitted evidence (or, for seeded museum works, documented pre-generative-AI CC0 museum provenance). Rather than overclaiming, Pinboard surfaces this exact disclaimer in the UI (`HUMAN_ONLY_LIMITATION_TEXT`).

**Q33. Your app initially had a 2–5 second delay when clicking pins. Walk through how you diagnosed and reduced it.**

> **A:** We measured live DB latency (~225ms from laptop) and identified 4 root causes: (1) **Region mismatch** — Vercel defaulted to `iad1` (US-East) while Supabase lived in `ap-southeast-1` (Singapore), causing ~250ms cross-ocean hops per query → fixed with `vercel.json` `"regions": ["sin1"]` (~3ms DB RTT); (2) **Query & Auth waterfall** — 9 sequential calls (duplicate `auth.getUser()`, 3-step pin fetch, blocking on related pins/boards) → fixed with local `getClaims()`, React `cache()`, single PostgREST relational joins, and independent `<Suspense>` streams; (3) **Perceived click wait** — waiting for SSR before showing an already-downloaded image → fixed with `0ms` click preview handoff (`preview-store.ts` → `loading.tsx`); (4) **Image & masonry paint** — added `<link rel="preconnect">`, eliminated masonry triple-remounting, set `images: { unoptimized: true }` for direct Supabase CDN WebP delivery, compressed seeded images to `600px` WebP (~40KB), and added `cacheControl: "31536000"`.

---

### 8.6 Testing, DevOps & Data Engineering Viva Questions

**Q34. How do you make your seed script (`pnpm run seed`) idempotent so running it repeatedly never creates duplicate pins or boards?**

> **A:** Every seeded record gets a **deterministic UUID** generated via `SHA-256` over a stable natural key (`met:<objectID>`, `cma:<id>`, `flickr:<link>`, `unsplash:<id>`, `board:maya:classical-paintings`). Before downloading or uploading an image, the seeder checks `existingPinIds.has(draft.id)` and skips already-seeded items, and `INSERT`/`UPSERT` conflict rules (`onConflict`, `23505` handling) guarantee database-level idempotency.

**Q35. How does your GitHub Actions CI pipeline enforce software quality, and what does the separate Taste-Curator workflow do?**

> **A:** `.github/workflows/ci.yml` runs on every push to `main` and every pull request: `pnpm install --frozen-lockfile` → `lint` (zero `any`) → `format:check` → `typecheck` (`next typegen && tsc --noEmit`) → `test` (Vitest) → `build` (Next.js production build) → Playwright Chromium E2E tests. Separately, `.github/workflows/curate-seed.yml` is an off-app cloud curation job (`workflow_dispatch` + weekly cron) that pulls portrait, editor-curated Unsplash/Pixabay photography directly into Supabase with a `MAX_TOTAL_PINS=1500` Free-tier Storage cap — without touching the Next.js runtime or requiring a local IDE.

**Q36. If Pinboard grew from 500 pins to 5,000,000 pins and 100,000 daily active users, what would break first and how would you redesign it?**

> **A:**
>
> 1. **Supabase Free Storage (1 GB) & Egress (5 GB/mo):** Move image binaries to Cloudflare R2 (zero egress fees) behind Cloudflare Image Resizing CDN with multiple responsive widths (`300w`, `600w`, `1200w`).
> 2. **Postgres `ilike '%pattern%'` fallback:** Leading-wildcard `ILIKE` cannot use a standard B-Tree index and triggers sequential scans on millions of rows → install Postgres `pg_trgm` trigram GIN index (or move search to Meilisearch/Typesense + `pgvector` CLIP visual embeddings).
> 3. **Single-region Postgres & connection pooling:** Enable Supavisor transaction pooling + geo-distributed read replicas for feed/search reads, while keeping writes routed to primary.
> 4. **Rate limiting & hot feed caching:** Replace the per-upload Postgres `COUNT(*)` rate limit with an Edge Redis sliding window, and cache hot anonymous Category/Explore pages at the CDN edge with short stale-while-revalidate TTLs.
