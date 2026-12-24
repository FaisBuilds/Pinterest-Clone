/**
 * Standalone Taste-Curator Seeder (runs outside the Next.js app — locally or
 * via `.github/workflows/curate-seed.yml` without opening an IDE).
 *
 * Fetches high-taste vertical/editorial photography from Unsplash and/or
 * Pixabay (editors_choice + popular sorting), compresses to 600px WebP with
 * 1-year CDN cache headers, and inserts idempotently into Supabase while
 * respecting MAX_TOTAL_PINS so Free-tier Storage stays safe.
 */
import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { loadSupabaseIntegrationEnv } from "../../tests/integration/env";
import {
  mapPixabayHitToSeedDraft,
  mapUnsplashPhotoToSeedDraft,
  type PixabayHitPayload,
  type SeedPinDraft,
  type UnsplashPhotoPayload,
} from "./helpers";

const DEFAULT_TASTE_TOPICS = [
  "quiet luxury interior",
  "editorial street fashion",
  "iced matcha coffee cafe",
  "minimalist desk workspace",
  "cute cat portrait",
  "leather handbag aesthetic",
  "modern minimalist architecture",
  "aesthetic botanical flowers",
];

function readOptionalEnv(name: string): string | undefined {
  if (process.env[name]?.trim()) {
    return process.env[name]?.trim();
  }
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return undefined;
  for (const raw of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    if (line.slice(0, eq).trim() === name) {
      return line
        .slice(eq + 1)
        .trim()
        .replace(/^['"]|['"]$/g, "");
    }
  }
  return undefined;
}

async function fetchUnsplashTopic(
  accessKey: string,
  topic: string,
  perTopic: number
): Promise<SeedPinDraft[]> {
  try {
    const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(topic)}&per_page=${Math.min(perTopic, 20)}&orientation=portrait&order_by=popular&content_filter=high`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: `Client-ID ${accessKey}`,
        "Accept-Version": "v1",
      },
    });
    if (!res.ok) {
      console.warn(`Unsplash returned HTTP ${res.status} for "${topic}"`);
      return [];
    }
    const body = (await res.json()) as { results?: UnsplashPhotoPayload[] };
    const drafts: SeedPinDraft[] = [];
    for (const photo of body.results ?? []) {
      const mapped = mapUnsplashPhotoToSeedDraft(photo, topic);
      if (mapped) drafts.push(mapped);
    }
    return drafts;
  } catch (err) {
    console.warn(`Unsplash fetch failed for "${topic}":`, err);
    return [];
  }
}

async function fetchPixabayTopic(
  apiKey: string,
  topic: string,
  perTopic: number
): Promise<SeedPinDraft[]> {
  try {
    const url = `https://pixabay.com/api/?key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(topic)}&image_type=photo&orientation=vertical&editors_choice=true&order=popular&safesearch=true&per_page=${Math.min(Math.max(perTopic, 3), 20)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) {
      console.warn(`Pixabay returned HTTP ${res.status} for "${topic}"`);
      return [];
    }
    const body = (await res.json()) as { hits?: PixabayHitPayload[] };
    const drafts: SeedPinDraft[] = [];
    for (const hit of body.hits ?? []) {
      const mapped = mapPixabayHitToSeedDraft(hit, topic);
      if (mapped) drafts.push(mapped);
    }
    return drafts;
  } catch (err) {
    console.warn(`Pixabay fetch failed for "${topic}":`, err);
    return [];
  }
}

async function compressToFastWebp(
  imageUrl: string
): Promise<{ buffer: Buffer; width: number; height: number } | null> {
  try {
    const res = await fetch(imageUrl, {
      signal: AbortSignal.timeout(15_000),
      headers: { "User-Agent": "PinboardTasteCurator/1.0" },
    });
    if (!res.ok) return null;
    const raw = Buffer.from(await res.arrayBuffer());
    const { data, info } = await sharp(raw, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize({ width: 600, withoutEnlargement: true })
      .webp({ quality: 75 })
      .toBuffer({ resolveWithObject: true });

    if (info.width <= 0 || info.height <= 0) return null;
    return { buffer: data, width: info.width, height: info.height };
  } catch {
    return null;
  }
}

async function syncTags(
  admin: SupabaseClient,
  pinId: string,
  tagNames: string[]
): Promise<void> {
  if (tagNames.length === 0) return;
  await admin.from("tags").upsert(
    tagNames.map((name) => ({ name })),
    { onConflict: "name", ignoreDuplicates: true }
  );
  const { data: tagRows } = await admin
    .from("tags")
    .select("id")
    .in("name", tagNames);
  if (!tagRows || tagRows.length === 0) return;
  await admin.from("pin_tags").upsert(
    tagRows.map((row) => ({ pin_id: pinId, tag_id: row.id as string })),
    { onConflict: "pin_id,tag_id", ignoreDuplicates: true }
  );
}

async function main(): Promise<void> {
  const env = loadSupabaseIntegrationEnv();
  if (!env) {
    throw new Error(
      "Missing Supabase env vars (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY)."
    );
  }

  const unsplashKey = readOptionalEnv("UNSPLASH_ACCESS_KEY");
  const pixabayKey = readOptionalEnv("PIXABAY_API_KEY");
  if (!unsplashKey && !pixabayKey) {
    throw new Error(
      "Provide at least one curated photo key: UNSPLASH_ACCESS_KEY or PIXABAY_API_KEY (in GitHub Secrets or local .env.local)."
    );
  }

  const rawTopics = readOptionalEnv("CURATE_TOPICS");
  const topics = rawTopics
    ? rawTopics
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    : DEFAULT_TASTE_TOPICS;

  const perTopic = Math.min(
    Math.max(Number(readOptionalEnv("CURATE_PER_TOPIC") ?? "8") || 8, 1),
    20
  );
  const maxTotalPins = Math.min(
    Math.max(Number(readOptionalEnv("MAX_TOTAL_PINS") ?? "1500") || 1500, 100),
    10000
  );

  const admin = createClient(env.url, env.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { count: currentTotal } = await admin
    .from("pins")
    .select("id", { count: "exact", head: true });
  const existingCount = currentTotal ?? 0;

  if (existingCount >= maxTotalPins) {
    console.log(
      `Storage safety cap reached (${existingCount} / ${maxTotalPins} pins). Skipping curation.`
    );
    return;
  }

  const { data: curatorProfile } = await admin
    .from("profiles")
    .select("id")
    .eq("username", "maya_studio")
    .maybeSingle();

  if (!curatorProfile?.id) {
    throw new Error(
      "Curator profile @maya_studio not found. Run `pnpm run seed` once first."
    );
  }

  const ownerId = curatorProfile.id as string;
  const { data: existingRows } = await admin.from("pins").select("id");
  const existingIds = new Set(
    (existingRows ?? []).map((row) => row.id as string)
  );

  let inserted = 0;
  let skipped = 0;
  const remainingBudget = maxTotalPins - existingCount;

  for (const topic of topics) {
    if (inserted >= remainingBudget) break;
    const drafts: SeedPinDraft[] = [];

    if (unsplashKey) {
      drafts.push(...(await fetchUnsplashTopic(unsplashKey, topic, perTopic)));
    }
    if (pixabayKey) {
      drafts.push(...(await fetchPixabayTopic(pixabayKey, topic, perTopic)));
    }

    for (const draft of drafts) {
      if (inserted >= remainingBudget) break;
      if (existingIds.has(draft.id)) {
        skipped++;
        continue;
      }

      const image = await compressToFastWebp(draft.imageUrl ?? "");
      if (!image) continue;

      const imagePath = `${ownerId}/curated-${draft.id}.webp`;
      const { error: uploadErr } = await admin.storage
        .from("pins-public")
        .upload(imagePath, image.buffer, {
          contentType: "image/webp",
          cacheControl: "31536000",
          upsert: true,
        });
      if (uploadErr) continue;

      const { error: insertErr } = await admin.from("pins").insert({
        id: draft.id,
        owner_id: ownerId,
        image_path: imagePath,
        width: image.width,
        height: image.height,
        title: draft.title,
        description: draft.description,
        source_url: draft.sourceUrl,
        declaration: draft.declaration,
        status: draft.status,
      });
      if (insertErr) continue;

      await syncTags(admin, draft.id, draft.tags);
      existingIds.add(draft.id);
      inserted++;
    }
  }

  console.log(
    `Taste curation complete: ${inserted} new pins inserted, ${skipped} already existed. Total pins: ${existingCount + inserted}/${maxTotalPins}.`
  );
}

main().catch((err) => {
  console.error("Taste curator failed:", err);
  process.exit(1);
});
