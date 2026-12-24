# Seeder & Cloud Taste-Curator Guide

Pinboard includes **two standalone seeding tools** that run completely outside the Next.js application runtime (`supabase/seed/`):

1. **Initial Catalog Seeder (`pnpm run seed` → `supabase/seed/seed.ts`)** — Keyless, idempotent baseline seeder that populates historical CC0 museum works (`human_verified`), 20 lifestyle categories via Flickr Public Feed (`unverified`), Picsum photography (`unverified`), AI metadata samples (`ai`), studio demo pins with private work-in-progress proofs, starter boards, and local demo assets (`supabase/seed/demo-assets/`).
2. **Cloud Taste-Curator (`pnpm run seed:curate` → `supabase/seed/curate.ts` + `.github/workflows/curate-seed.yml`)** — Runs directly on GitHub Actions from your browser or phone (no IDE or laptop required) to pull high-taste, vertical/editorial photography from **Unsplash** and/or **Pixabay** into Supabase.

---

## 1. Zero-IDE Cloud Curation (Recommended)

Use GitHub Actions whenever you want fresh, aesthetic vertical pins without opening your IDE or downloading files manually.

### One-Time Setup on GitHub

1. Get a free API key from either (or both):
   - **Unsplash** (`orientation=portrait`, `order_by=popular`): [unsplash.com/developers](https://unsplash.com/developers) → Create App → copy **Access Key**.
   - **Pixabay** (`orientation=vertical`, `editors_choice=true`, `order=popular`): [pixabay.com/api/docs](https://pixabay.com/api/docs/) → copy **API Key** (instant).
2. Open your GitHub repository → **Settings → Secrets and variables → Actions → New repository secret** and add:

| Secret Name                     | Required?            | Where to Get It                                         |
| ------------------------------- | -------------------- | ------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Yes                  | Your Supabase Project URL (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes                  | Your Supabase Publishable / Anon Key                    |
| `SUPABASE_SERVICE_ROLE_KEY`     | Yes                  | Your Supabase Server-Only Service Role Key              |
| `UNSPLASH_ACCESS_KEY`           | At least 1 photo key | Unsplash Developer Dashboard (Access Key)               |
| `PIXABAY_API_KEY`               | At least 1 photo key | Pixabay API Docs page                                   |

### Running On Demand (Phone or Browser)

1. Go to GitHub → **Actions → Curate & Seed High-Taste Pins**.
2. Click **Run workflow**.
3. Customize the inputs:
   - **`topics`**: Comma-separated aesthetic queries (e.g., `quiet luxury interior, iced matcha latte, street fashion, minimalist desk setup, cute cat portrait, leather handbag aesthetic`).
   - **`per_topic`**: Max vertical curated photos per topic (`1`–`20`, default `8`).
   - **`max_total_pins`**: Hard safety ceiling on total pins in Supabase (default `1500`).
4. Click **Run workflow** — GitHub downloads, compresses to **600px WebP @ quality 75** with **1-year CDN `Cache-Control`**, uploads to `pins-public`, inserts rows with normalized tags, and updates your live Vercel site automatically.

### Weekly Schedule

`.github/workflows/curate-seed.yml` also runs automatically every **Sunday at 03:00 UTC**.

- If secrets are not yet configured, it exits cleanly (`exit 0`) without red workflow failures.
- Once total pins reach `max_total_pins`, it stops automatically so your Free-tier Storage is never filled.

---

## 2. Running Locally From Terminal

Ensure `.env.local` has your 3 Supabase variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).

### Baseline Catalog Seeder (Keyless)

```bash
pnpm run seed
```

- **Idempotent:** Every seeded pin gets a deterministic RFC 4122 UUID derived from `SHA-256(<source>:<id>)`. Re-running `pnpm run seed` skips existing IDs and creates **0 duplicates**.
- **Feed Ordering:** Interleaves seeded timestamps (`80%` lifestyle / `20%` verified museum art on early pages) prior to `2026-12-20` so any real user upload (`now()`) always appears first.
- **Demo Assets:** Generates `supabase/seed/demo-assets/` (`demo-ai-tagged.png`, `demo-human-artwork.png`, `demo-wip-proof.png`, gitignored).
- **Curator Account:** All seeded lifestyle pins are owned by `@maya_studio` (locked curator profile; never used for human login).

### Local Taste-Curator Run

Add `UNSPLASH_ACCESS_KEY` and/or `PIXABAY_API_KEY` to `.env.local`, then run:

```bash
CURATE_TOPICS="minimalist bedroom, editorial fashion, coffee shop" CURATE_PER_TOPIC=8 pnpm run seed:curate
```

Optional environment variables for `seed:curate`:

| Variable           | Default                    | Description                                    |
| ------------------ | -------------------------- | ---------------------------------------------- |
| `CURATE_TOPICS`    | 8 curated lifestyle topics | Comma-separated search phrases                 |
| `CURATE_PER_TOPIC` | `8` (max `20`)             | Max curated vertical photos per topic per API  |
| `MAX_TOTAL_PINS`   | `1500` (max `10000`)       | Storage safety cap; halts cleanly once reached |

---

## 3. Supabase Free Plan Capacity Estimates

| Resource     | Free Plan Limit | Usage per Pin (~600px WebP)    | Safe Target                                                  |
| ------------ | --------------- | ------------------------------ | ------------------------------------------------------------ |
| **Storage**  | `1 GB`          | ~40–50 KB                      | **1,000 – 3,000 pins** (~50–150 MB, 5–15% of limit)          |
| **Database** | `500 MB`        | ~1.5 KB (row + tags + GIN)     | 200,000+ rows (never the bottleneck)                         |
| **Egress**   | `5 GB / month`  | ~1.35 MB per fresh 30-pin page | ~3,700 uncached page loads/month; repeat views cached 1 year |

> **Tip:** Supabase pauses Free projects after **7 days of zero traffic**. Opening your live site once a week (or letting the weekly GitHub Actions workflow run) keeps the project active automatically.

---

## 4. Troubleshooting

- **`Curator profile @maya_studio not found`**: Run `pnpm run seed` once first so the curator profile exists before running `pnpm run seed:curate`.
- **`Storage safety cap reached`**: Raise `max_total_pins` in the workflow input (or delete older pins) if you intentionally want more than 1,500 pins.
- **Unsplash rate limits**: Unsplash Demo apps allow **50 requests/hour** — keeping `topics` to 6–10 items per run stays well within limits.
