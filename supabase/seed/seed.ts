import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { loadSupabaseIntegrationEnv } from "../../tests/integration/env";
import {
  buildPngWithAiXmp,
  deterministicUuid,
  interleaveByBucket,
  mapClevelandArtworkToSeedDraft,
  mapFlickrItemToSeedDraft,
  mapMetObjectToSeedDraft,
  mapPexelsPhotoToSeedDraft,
  mapPicsumPhotoToSeedDraft,
  type ClevelandArtworkPayload,
  type FlickrFeedItemPayload,
  type MetObjectPayload,
  type PexelsPhotoPayload,
  type PicsumPhotoPayload,
  type SeedPinDraft,
} from "./helpers";

const MET_TARGET_COUNT = 50;
const CLEVELAND_TARGET_COUNT = 40;
const LIFESTYLE_PER_CATEGORY_COUNT = 16;
const PEXELS_TARGET_COUNT = 40;
const PICSUM_TARGET_COUNT = 40;
const AI_TARGET_COUNT = 10;

const LIFESTYLE_CATEGORIES: ReadonlyArray<{
  slug: string;
  label: string;
  flickrTags: string;
  extraTags: string[];
  keywords: string[];
}> = [
  {
    slug: "cat",
    label: "Cats & Kittens",
    flickrTags: "cat,kitten",
    extraTags: ["kitten", "pets", "cute", "animal"],
    keywords: ["cat", "cats", "kitten", "kittens", "pets", "cute", "feline"],
  },
  {
    slug: "dog",
    label: "Dogs & Puppies",
    flickrTags: "dog,puppy",
    extraTags: ["puppy", "pets", "cute", "animal"],
    keywords: ["dog", "dogs", "puppy", "puppies", "pets", "cute", "canine"],
  },
  {
    slug: "fashion",
    label: "Women & Fashion",
    flickrTags: "fashion,women,outfit,dress",
    extraTags: ["women", "outfit", "dress", "streetwear"],
    keywords: [
      "women",
      "woman",
      "fashion",
      "outfit",
      "dress",
      "streetwear",
      "style",
    ],
  },
  {
    slug: "bag",
    label: "Bags & Accessories",
    flickrTags: "handbag,bag,tote,purse",
    extraTags: ["handbag", "tote", "accessories", "leather"],
    keywords: [
      "bag",
      "bags",
      "handbag",
      "tote",
      "purse",
      "accessories",
      "leather",
      "fashion",
    ],
  },
  {
    slug: "jewelry",
    label: "Jewelry & Shoes",
    flickrTags: "jewelry,sneakers,shoes",
    extraTags: ["shoes", "sneakers", "accessories", "fashion"],
    keywords: [
      "jewelry",
      "rings",
      "necklace",
      "shoes",
      "sneakers",
      "accessories",
      "fashion",
    ],
  },
  {
    slug: "portrait",
    label: "Portraits & Beauty",
    flickrTags: "portrait,woman,beauty",
    extraTags: ["women", "beauty", "photography", "aesthetic"],
    keywords: [
      "portrait",
      "portraits",
      "women",
      "woman",
      "beauty",
      "hair",
      "aesthetic",
      "photography",
    ],
  },
  {
    slug: "gym",
    label: "Gym & Fitness",
    flickrTags: "gym,fitness,workout",
    extraTags: ["fitness", "workout", "training", "health"],
    keywords: [
      "gym",
      "fitness",
      "workout",
      "training",
      "exercise",
      "health",
      "sport",
    ],
  },
  {
    slug: "tech",
    label: "Tech & Gadgets",
    flickrTags: "laptop,gadgets,camera,headphones,tech",
    extraTags: ["gadgets", "minimalist", "laptop", "camera"],
    keywords: [
      "tech",
      "technology",
      "gadgets",
      "laptop",
      "phone",
      "headphones",
      "camera",
      "minimalist",
    ],
  },
  {
    slug: "workspace",
    label: "Desk Setup & Workspace",
    flickrTags: "desk,workspace,homeoffice",
    extraTags: ["desk", "setup", "office", "minimalist"],
    keywords: [
      "workspace",
      "desk",
      "setup",
      "home office",
      "minimalist",
      "productivity",
      "tech",
    ],
  },
  {
    slug: "interior",
    label: "Interior & Cozy Rooms",
    flickrTags: "interior,livingroom,bedroom,homedecor",
    extraTags: ["room", "living-room", "bedroom", "home-decor"],
    keywords: [
      "interior",
      "room",
      "living room",
      "bedroom",
      "home decor",
      "cozy",
      "minimalist",
    ],
  },
  {
    slug: "architecture",
    label: "Architecture",
    flickrTags: "architecture,modern,building",
    extraTags: ["modern", "building", "house", "design"],
    keywords: [
      "architecture",
      "modern",
      "building",
      "house",
      "facade",
      "exterior",
      "design",
    ],
  },
  {
    slug: "food",
    label: "Food & Recipes",
    flickrTags: "food,dessert,cake,brunch,pasta",
    extraTags: ["recipe", "dessert", "breakfast", "cake"],
    keywords: [
      "food",
      "recipe",
      "recipes",
      "brunch",
      "breakfast",
      "pasta",
      "dessert",
      "cake",
    ],
  },
  {
    slug: "coffee",
    label: "Coffee & Cafes",
    flickrTags: "coffee,latte,espresso,cafe",
    extraTags: ["latte", "cafe", "food", "aesthetic"],
    keywords: [
      "coffee",
      "latte",
      "espresso",
      "cafe",
      "pastry",
      "drinks",
      "food",
    ],
  },
  {
    slug: "plants",
    label: "Plants & Flowers",
    flickrTags: "houseplants,flowers,botanical,monstera",
    extraTags: ["flowers", "botanical", "nature", "garden"],
    keywords: [
      "plants",
      "plant",
      "flowers",
      "flower",
      "bouquet",
      "botanical",
      "nature",
      "garden",
    ],
  },
  {
    slug: "travel",
    label: "Travel & Beaches",
    flickrTags: "beach,travel,mountain,ocean",
    extraTags: ["beach", "mountain", "ocean", "wanderlust"],
    keywords: [
      "travel",
      "beach",
      "ocean",
      "mountain",
      "vacation",
      "landscape",
      "wanderlust",
    ],
  },
  {
    slug: "car",
    label: "Cars & Bikes",
    flickrTags: "sportscar,motorcycle,supercar,car",
    extraTags: ["cars", "motorcycle", "bike", "automotive"],
    keywords: [
      "car",
      "cars",
      "sports car",
      "bike",
      "motorcycle",
      "automotive",
      "vehicle",
    ],
  },
  {
    slug: "books",
    label: "Books & Cozy Aesthetic",
    flickrTags: "books,reading,library,bookshop",
    extraTags: ["reading", "cozy", "aesthetic", "library"],
    keywords: [
      "books",
      "book",
      "reading",
      "library",
      "cozy",
      "aesthetic",
      "study",
    ],
  },
  {
    slug: "streetwear",
    label: "Streetwear & Style",
    flickrTags: "streetwear,streetstyle,jacket,fashion",
    extraTags: ["fashion", "outfit", "jacket", "sneakers"],
    keywords: [
      "streetwear",
      "fashion",
      "outfit",
      "jacket",
      "sneakers",
      "urban",
      "style",
    ],
  },
  {
    slug: "illustration",
    label: "Illustration & Design",
    flickrTags: "illustration,graphicdesign,poster,typography",
    extraTags: ["design", "poster", "art", "typography"],
    keywords: [
      "illustration",
      "graphic design",
      "poster",
      "typography",
      "art",
      "creative",
    ],
  },
  {
    slug: "city",
    label: "Sunset & Night Cities",
    flickrTags: "skyline,sunset,neon,nightstreet",
    extraTags: ["sunset", "neon", "night", "urban"],
    keywords: [
      "city",
      "skyline",
      "sunset",
      "neon",
      "night",
      "street",
      "urban",
      "photography",
    ],
  },
];

const AI_SAMPLE_SPECS: ReadonlyArray<{
  key: string;
  title: string;
  description: string;
  tags: string[];
  colors: [string, string, string];
  aspect: [number, number];
}> = [
  {
    key: "ai:sample-1",
    title: "Synthetic Neon Courtyard",
    description:
      "Team-generated AI sample demonstrating automatic AI labelling.",
    tags: ["ai-art", "architecture", "neon"],
    colors: ["#1e1b4b", "#7c3aed", "#ec4899"],
    aspect: [640, 800],
  },
  {
    key: "ai:sample-2",
    title: "Algorithmic Glass Terrarium",
    description: "Team-generated AI sample for Human-Only Mode filtering demo.",
    tags: ["ai-art", "botanical", "glass"],
    colors: ["#064e3b", "#10b981", "#a7f3d0"],
    aspect: [640, 860],
  },
  {
    key: "ai:sample-3",
    title: "Synthetic Ceramic Vessel Study",
    description: "Team-generated AI pottery concept.",
    tags: ["ai-art", "ceramics", "minimal"],
    colors: ["#7c2d12", "#ea580c", "#fed7aa"],
    aspect: [640, 740],
  },
  {
    key: "ai:sample-4",
    title: "Generated Retro Futurist Train",
    description: "Team-generated AI illustration sample.",
    tags: ["ai-art", "scifi", "illustration"],
    colors: ["#0f172a", "#0284c7", "#7dd3fc"],
    aspect: [640, 820],
  },
  {
    key: "ai:sample-5",
    title: "Algorithmic Cloud Library",
    description: "Team-generated AI interior concept.",
    tags: ["ai-art", "interior", "surreal"],
    colors: ["#312e81", "#6366f1", "#e0e7ff"],
    aspect: [640, 780],
  },
  {
    key: "ai:sample-6",
    title: "Synthetic Paper Lantern Alley",
    description: "Team-generated AI street scene.",
    tags: ["ai-art", "lighting", "night"],
    colors: ["#450a0a", "#dc2626", "#fde047"],
    aspect: [640, 880],
  },
  {
    key: "ai:sample-7",
    title: "Generated Pastel Desert Dunes",
    description: "Team-generated AI landscape study.",
    tags: ["ai-art", "landscape", "pastel"],
    colors: ["#831843", "#f472b6", "#fde68a"],
    aspect: [640, 700],
  },
  {
    key: "ai:sample-8",
    title: "Algorithmic Clockwork Owl",
    description: "Team-generated AI mechanical creature concept.",
    tags: ["ai-art", "concept-art", "steampunk"],
    colors: ["#422006", "#ca8a04", "#fef08a"],
    aspect: [640, 840],
  },
  {
    key: "ai:sample-9",
    title: "Synthetic Underwater Conservatory",
    description: "Team-generated AI architectural concept.",
    tags: ["ai-art", "architecture", "ocean"],
    colors: ["#083344", "#06b6d4", "#cffafe"],
    aspect: [640, 760],
  },
  {
    key: "ai:sample-10",
    title: "Generated Origami Horizon",
    description: "Team-generated AI geometric artwork.",
    tags: ["ai-art", "geometric", "abstract"],
    colors: ["#3b0764", "#a855f7", "#f5d0fe"],
    aspect: [640, 800],
  },
];

const ORIGINAL_DEMO_PINS: ReadonlyArray<{
  key: string;
  title: string;
  description: string;
  tags: string[];
  colors: [string, string, string];
  withPendingProof: boolean;
  proofNote: string;
}> = [
  {
    key: "demo:original-1",
    title: "Charcoal Portrait Study on Cotton Paper",
    description:
      "Original student studio sketch with work-in-progress proof submitted for admin verification.",
    tags: ["charcoal", "sketchbook", "portrait", "original"],
    colors: ["#27272a", "#71717a", "#f4f4f5"],
    withPendingProof: true,
    proofNote:
      "Photo of my sketchbook next to charcoal pencils during the early shading stage.",
  },
  {
    key: "demo:original-2",
    title: "Gouache Botanical Leaf Reference",
    description:
      "Original hand-painted gouache study submitted with palette proof for admin review.",
    tags: ["gouache", "botanical", "painting", "original"],
    colors: ["#14532d", "#22c55e", "#ecfccb"],
    withPendingProof: true,
    proofNote:
      "Work-in-progress shot showing palette mixing tray and pencil underdrawing.",
  },
  {
    key: "demo:original-3",
    title: "Ink Architectural Facade Sketch",
    description:
      "Original fineliner drawing ready for live proof submission during lab demo.",
    tags: ["ink", "architecture", "sketchbook", "original"],
    colors: ["#1e293b", "#64748b", "#e2e8f0"],
    withPendingProof: false,
    proofNote: "",
  },
  {
    key: "demo:original-4",
    title: "Watercolor Tea Cup Still Life",
    description:
      "Original watercolor study ready for live verification submission during demo.",
    tags: ["watercolor", "still-life", "painting", "original"],
    colors: ["#1e3a8a", "#60a5fa", "#fef3c7"],
    withPendingProof: false,
    proofNote: "",
  },
];

function loadOptionalEnvVar(key: string): string | undefined {
  if (process.env[key]) {
    return process.env[key];
  }
  const envLocalPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envLocalPath)) {
    return undefined;
  }
  const lines = fs.readFileSync(envLocalPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    if (line.slice(0, eq).trim() === key) {
      return line
        .slice(eq + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
    }
  }
  return undefined;
}

async function generateSyntheticWebp(
  title: string,
  subtitle: string,
  colors: [string, string, string],
  width: number,
  height: number
): Promise<{ buffer: Buffer; width: number; height: number }> {
  const safeTitle = title.replace(/[&<>"]/g, "");
  const safeSubtitle = subtitle.replace(/[&<>"]/g, "");
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${colors[0]}" />
          <stop offset="55%" stop-color="${colors[1]}" />
          <stop offset="100%" stop-color="${colors[2]}" />
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#bg)" />
      <circle cx="${Math.round(width * 0.72)}" cy="${Math.round(height * 0.28)}" r="${Math.round(width * 0.24)}" fill="rgba(255,255,255,0.16)" />
      <rect x="${Math.round(width * 0.12)}" y="${Math.round(height * 0.56)}" width="${Math.round(width * 0.76)}" height="${Math.round(height * 0.28)}" rx="24" fill="rgba(0,0,0,0.28)" />
      <text x="${Math.round(width * 0.16)}" y="${Math.round(height * 0.68)}" font-family="sans-serif" font-size="24" font-weight="600" fill="#ffffff">${safeTitle.slice(0, 32)}</text>
      <text x="${Math.round(width * 0.16)}" y="${Math.round(height * 0.75)}" font-family="sans-serif" font-size="16" fill="rgba(255,255,255,0.85)">${safeSubtitle}</text>
    </svg>
  `;

  const { data, info } = await sharp(Buffer.from(svg))
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true });

  return { buffer: data, width: info.width, height: info.height };
}

async function generateDemoAssetsOnDisk(): Promise<void> {
  const dir = path.resolve(process.cwd(), "supabase/seed/demo-assets");
  fs.mkdirSync(dir, { recursive: true });

  const aiBase = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#312e81"/><stop offset="100%" stop-color="#ec4899"/></linearGradient></defs><rect width="600" height="750" fill="url(#g)"/><text x="48" y="390" font-family="sans-serif" font-size="34" font-weight="700" fill="#fff">AI Metadata Demo</text></svg>`
    )
  )
    .png()
    .toBuffer();

  fs.writeFileSync(
    path.join(dir, "demo-ai-tagged.png"),
    buildPngWithAiXmp(aiBase)
  );

  const humanArtwork = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750"><rect width="600" height="750" fill="#f5f5f4"/><rect x="60" y="80" width="480" height="590" rx="16" fill="#d6d3d1" stroke="#57534e" stroke-width="4"/><text x="96" y="390" font-family="sans-serif" font-size="30" font-weight="600" fill="#292524">Original Human Sketch</text></svg>`
    )
  )
    .png()
    .toBuffer();

  fs.writeFileSync(path.join(dir, "demo-human-artwork.png"), humanArtwork);

  const wipProof = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#fef3c7"/><rect x="40" y="40" width="560" height="400" rx="12" fill="#fffbeb" stroke="#92400e" stroke-width="3"/><text x="72" y="220" font-family="sans-serif" font-size="28" font-weight="600" fill="#78350f">Work-in-Progress Proof</text><text x="72" y="265" font-family="sans-serif" font-size="18" fill="#92400e">Pencil underdrawing + desk photo</text></svg>`
    )
  )
    .png()
    .toBuffer();

  fs.writeFileSync(path.join(dir, "demo-wip-proof.png"), wipProof);
  console.log("Generated demo assets in supabase/seed/demo-assets/");
}

async function ensureSeedUser(
  admin: SupabaseClient,
  config: {
    email: string;
    password: string;
    username: string;
    displayName: string;
    bio: string;
    role: "member" | "admin";
  }
): Promise<string> {
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id")
    .eq("username", config.username)
    .maybeSingle();

  if (existingProfile?.id) {
    return existingProfile.id as string;
  }

  const { data: listed } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });
  let userId = listed?.users.find(
    (u) => u.email?.toLowerCase() === config.email.toLowerCase()
  )?.id;

  if (!userId) {
    const { data: created, error } = await admin.auth.admin.createUser({
      email: config.email,
      password: config.password,
      email_confirm: true,
    });
    if (error || !created.user) {
      throw new Error(
        `Failed to create seed user ${config.email}: ${error?.message}`
      );
    }
    userId = created.user.id;
  }

  const { error: upsertErr } = await admin.from("profiles").upsert(
    {
      id: userId,
      username: config.username,
      display_name: config.displayName,
      bio: config.bio,
      role: config.role,
    },
    { onConflict: "id" }
  );

  if (upsertErr) {
    throw new Error(
      `Failed to upsert profile ${config.username}: ${upsertErr.message}`
    );
  }

  return userId;
}

async function fetchAndCompressImage(
  imageUrl: string
): Promise<{ buffer: Buffer; width: number; height: number } | null> {
  try {
    const response = await fetch(imageUrl, {
      signal: AbortSignal.timeout(15_000),
      headers: { "User-Agent": "PinboardStudentProjectSeed/1.0" },
    });
    if (!response.ok) {
      return null;
    }
    const rawBuffer = Buffer.from(await response.arrayBuffer());
    const { data, info } = await sharp(rawBuffer, {
      limitInputPixels: 50_000_000,
    })
      .rotate()
      .resize({ width: 600, withoutEnlargement: true })
      .webp({ quality: 75 })
      .toBuffer({ resolveWithObject: true });

    if (info.width <= 0 || info.height <= 0) {
      return null;
    }

    return { buffer: data, width: info.width, height: info.height };
  } catch {
    return null;
  }
}

async function syncTagsForPin(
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

async function fetchMetDrafts(targetCount: number): Promise<SeedPinDraft[]> {
  const queries = ["painting", "drawing", "landscape"];
  const candidateIds: number[] = [];
  const seenIds = new Set<number>();

  for (const query of queries) {
    try {
      const searchRes = await fetch(
        `https://collectionapi.metmuseum.org/public/collection/v1.1/search?hasImages=true&isPublicDomain=true&limit=100&q=${encodeURIComponent(query)}`,
        { signal: AbortSignal.timeout(15_000) }
      );
      if (!searchRes.ok) continue;
      const body = (await searchRes.json()) as { objectIDs?: number[] | null };
      for (const id of (body.objectIDs ?? []).slice(0, 120)) {
        if (!seenIds.has(id)) {
          seenIds.add(id);
          candidateIds.push(id);
        }
      }
      if (candidateIds.length >= targetCount * 3) break;
    } catch {
      continue;
    }
  }

  const drafts: SeedPinDraft[] = [];
  const batchSize = 8;

  for (
    let i = 0;
    i < candidateIds.length && drafts.length < targetCount;
    i += batchSize
  ) {
    const batch = candidateIds.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(async (objectId) => {
        try {
          const res = await fetch(
            `https://collectionapi.metmuseum.org/public/collection/v1/objects/${objectId}`,
            { signal: AbortSignal.timeout(12_000) }
          );
          if (!res.ok) return null;
          const payload = (await res.json()) as MetObjectPayload;
          return mapMetObjectToSeedDraft(payload);
        } catch {
          return null;
        }
      })
    );

    for (const draft of results) {
      if (draft && drafts.length < targetCount) {
        drafts.push(draft);
      }
    }
  }

  return drafts;
}

async function fetchPexelsDrafts(
  apiKey: string,
  targetCount: number
): Promise<SeedPinDraft[]> {
  try {
    const res = await fetch(
      `https://api.pexels.com/v1/curated?per_page=${Math.min(targetCount, 80)}`,
      {
        signal: AbortSignal.timeout(15_000),
        headers: { Authorization: apiKey },
      }
    );
    if (!res.ok) {
      console.warn(
        `Pexels API returned HTTP ${res.status}; skipping Pexels seed.`
      );
      return [];
    }
    const body = (await res.json()) as { photos?: PexelsPhotoPayload[] };
    const drafts: SeedPinDraft[] = [];
    for (const photo of body.photos ?? []) {
      const mapped = mapPexelsPhotoToSeedDraft(photo);
      if (mapped && drafts.length < targetCount) {
        drafts.push(mapped);
      }
    }
    return drafts;
  } catch (err) {
    console.warn("Failed to fetch Pexels seed photos:", err);
    return [];
  }
}

async function fetchPicsumDrafts(targetCount: number): Promise<SeedPinDraft[]> {
  const drafts: SeedPinDraft[] = [];
  const seenIds = new Set<string>();

  for (const page of [2, 3]) {
    if (drafts.length >= targetCount) break;
    try {
      const res = await fetch(
        `https://picsum.photos/v2/list?page=${page}&limit=40`,
        {
          signal: AbortSignal.timeout(15_000),
          headers: { "User-Agent": "PinboardStudentProjectSeed/1.0" },
        }
      );
      if (!res.ok) {
        console.warn(
          `Picsum API returned HTTP ${res.status} on page ${page}; continuing.`
        );
        continue;
      }
      const photos = (await res.json()) as PicsumPhotoPayload[];
      for (const photo of photos) {
        const mapped = mapPicsumPhotoToSeedDraft(photo);
        if (mapped && !seenIds.has(mapped.id) && drafts.length < targetCount) {
          seenIds.add(mapped.id);
          drafts.push(mapped);
        }
      }
    } catch (err) {
      console.warn(`Failed to fetch Picsum page ${page}:`, err);
    }
  }

  return drafts;
}

async function fetchClevelandDrafts(
  targetCount: number
): Promise<SeedPinDraft[]> {
  const types = ["Photograph", "Print", "Ceramic", "Textile", "Drawing"];
  const drafts: SeedPinDraft[] = [];
  const seenIds = new Set<string>();

  for (const type of types) {
    if (drafts.length >= targetCount) break;
    try {
      const url = `https://openaccess-api.clevelandart.org/api/artworks/?has_image=1&cc0=1&type=${encodeURIComponent(type)}&limit=12`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(15_000),
        headers: { "User-Agent": "PinboardStudentProjectSeed/1.0" },
      });
      if (!res.ok) {
        console.warn(
          `Cleveland Museum API returned HTTP ${res.status} for type "${type}"; continuing.`
        );
        continue;
      }
      const body = (await res.json()) as {
        data?: ClevelandArtworkPayload[];
      };
      for (const artwork of body.data ?? []) {
        const mapped = mapClevelandArtworkToSeedDraft(artwork);
        if (mapped && !seenIds.has(mapped.id) && drafts.length < targetCount) {
          seenIds.add(mapped.id);
          drafts.push(mapped);
        }
      }
    } catch (err) {
      console.warn(`Failed to fetch Cleveland Museum type "${type}":`, err);
    }
  }

  return drafts;
}

async function runWithConcurrency<T, R>(
  items: ReadonlyArray<T>,
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (true) {
      const current = nextIndex;
      nextIndex += 1;
      if (current >= items.length) {
        return;
      }
      const item = items[current];
      if (item !== undefined) {
        results[current] = await worker(item);
      }
    }
  }

  const workerCount = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

async function fetchFlickrLifestyleDrafts(
  perCategory: number
): Promise<SeedPinDraft[][]> {
  const seenIds = new Set<string>();

  const rawResults = await runWithConcurrency(
    LIFESTYLE_CATEGORIES,
    4,
    async (category) => {
      const bucket: SeedPinDraft[] = [];
      try {
        const url = `https://www.flickr.com/services/feeds/photos_public.gne?format=json&nojsoncallback=1&tagmode=any&tags=${encodeURIComponent(category.flickrTags)}`;
        const res = await fetch(url, {
          signal: AbortSignal.timeout(15_000),
          headers: { "User-Agent": "PinboardStudentProjectSeed/1.0" },
        });
        if (!res.ok) {
          console.warn(
            `Flickr feed returned HTTP ${res.status} for "${category.slug}"; continuing.`
          );
          return bucket;
        }
        const rawText = await res.text();
        // Flickr public JSON occasionally contains invalid `\'` escapes
        const body = JSON.parse(rawText.replace(/\\'/g, "'")) as {
          items?: FlickrFeedItemPayload[];
        };
        for (const item of body.items ?? []) {
          const mapped = mapFlickrItemToSeedDraft(item, category);
          if (mapped && bucket.length < perCategory) {
            bucket.push(mapped);
          }
        }
      } catch (err) {
        console.warn(`Failed to fetch Flickr "${category.slug}":`, err);
      }
      return bucket;
    }
  );

  // Deduplicate across categories cleanly
  return rawResults.map((bucket) =>
    bucket.filter((draft) => {
      if (seenIds.has(draft.id)) {
        return false;
      }
      seenIds.add(draft.id);
      return true;
    })
  );
}

async function upsertPinWithImage(
  admin: SupabaseClient,
  ownerId: string,
  draft: SeedPinDraft,
  imageProvider: () => Promise<{
    buffer: Buffer;
    width: number;
    height: number;
  } | null>,
  existingIds: Set<string>
): Promise<"inserted" | "skipped" | "failed"> {
  if (existingIds.has(draft.id)) {
    return "skipped";
  }

  const image = await imageProvider();
  if (!image) {
    return "failed";
  }

  const imagePath = `${ownerId}/seed-${draft.id}.webp`;
  const { error: uploadError } = await admin.storage
    .from("pins-public")
    .upload(imagePath, image.buffer, {
      contentType: "image/webp",
      cacheControl: "31536000",
      upsert: true,
    });

  if (uploadError) {
    console.warn(`Failed uploading ${draft.sourceKey}: ${uploadError.message}`);
    return "failed";
  }

  const { error: insertError } = await admin.from("pins").insert({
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

  if (insertError) {
    if (insertError.code === "23505") {
      return "skipped";
    }
    console.warn(`Failed inserting ${draft.sourceKey}: ${insertError.message}`);
    return "failed";
  }

  await syncTagsForPin(admin, draft.id, draft.tags);
  existingIds.add(draft.id);
  return "inserted";
}

async function main(): Promise<void> {
  const env = loadSupabaseIntegrationEnv();
  if (!env) {
    throw new Error(
      "Missing Supabase credentials in .env.local or environment (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY)."
    );
  }

  await generateDemoAssetsOnDisk();

  const admin = createClient(env.url, env.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 1. Ensure seed curator and admin accounts (never hardcode real passwords in source)
  const adminEmail =
    loadOptionalEnvVar("SEED_ADMIN_EMAIL") ?? "admin@seed.local.invalid";
  const adminPassword =
    loadOptionalEnvVar("SEED_ADMIN_PASSWORD") ??
    `Seed-${crypto.randomBytes(18).toString("base64url")}!9`;
  const memberEmail =
    loadOptionalEnvVar("SEED_MEMBER_EMAIL") ?? "curator@seed.local.invalid";
  const memberPassword =
    loadOptionalEnvVar("SEED_MEMBER_PASSWORD") ??
    `Locked-${crypto.randomBytes(24).toString("base64url")}!0`;

  const [adminUserId, memberUserId] = await Promise.all([
    ensureSeedUser(admin, {
      email: adminEmail,
      password: adminPassword,
      username: "pinboard_admin",
      displayName: "Pinboard Admin",
      bio: "Curator and verification reviewer for Pinboard.",
      role: "admin",
    }),
    ensureSeedUser(admin, {
      email: memberEmail,
      password: memberPassword,
      username: "maya_studio",
      displayName: "Maya Lin Studio",
      bio: "Art & design student collecting verified human references.",
      role: "member",
    }),
  ]);

  console.log(
    `Seed accounts ready: @pinboard_admin (${adminEmail}) & @maya_studio (${memberEmail})`
  );

  // Load existing pin IDs once for fast idempotency checks
  const { data: existingRows } = await admin.from("pins").select("id");
  const existingPinIds = new Set(
    (existingRows ?? []).map((row) => row.id as string)
  );

  // 2. Seed ~50 Met Collection CC0 pins (human_verified)
  console.log(
    `Checking Met Collection seed (${MET_TARGET_COUNT} human_verified pins)...`
  );
  const metDrafts = await fetchMetDrafts(MET_TARGET_COUNT);
  let metInserted = 0;
  let metSkipped = 0;

  for (const draft of metDrafts) {
    const outcome = await upsertPinWithImage(
      admin,
      adminUserId,
      draft,
      () => fetchAndCompressImage(draft.imageUrl ?? ""),
      existingPinIds
    );
    if (outcome === "inserted") metInserted++;
    if (outcome === "skipped") metSkipped++;
  }
  console.log(
    `Met Collection pins: ${metInserted} inserted, ${metSkipped} already existed (fetched ${metDrafts.length}).`
  );

  // 3. Seed ~40 Cleveland Museum of Art CC0 works (human_verified, keyless)
  console.log(
    `Checking Cleveland Museum of Art seed (${CLEVELAND_TARGET_COUNT} human_verified pins)...`
  );
  const clevelandDrafts = await fetchClevelandDrafts(CLEVELAND_TARGET_COUNT);
  let clevelandInserted = 0;
  let clevelandSkipped = 0;
  for (const draft of clevelandDrafts) {
    const outcome = await upsertPinWithImage(
      admin,
      adminUserId,
      draft,
      () => fetchAndCompressImage(draft.imageUrl ?? ""),
      existingPinIds
    );
    if (outcome === "inserted") clevelandInserted++;
    if (outcome === "skipped") clevelandSkipped++;
  }
  console.log(
    `Cleveland Museum of Art pins: ${clevelandInserted} inserted, ${clevelandSkipped} already existed (fetched ${clevelandDrafts.length}).`
  );

  // 3b. Seed ~300 Flickr public lifestyle pins across 20 Pinterest categories (keyless, concurrent)
  console.log(
    `Checking Flickr lifestyle seed (${LIFESTYLE_CATEGORIES.length * LIFESTYLE_PER_CATEGORY_COUNT} unverified pins across ${LIFESTYLE_CATEGORIES.length} categories)...`
  );
  const lifestyleBuckets = await fetchFlickrLifestyleDrafts(
    LIFESTYLE_PER_CATEGORY_COUNT
  );
  const openverseDrafts = interleaveByBucket(lifestyleBuckets);
  const lifestyleOutcomes = await runWithConcurrency(
    openverseDrafts,
    6,
    (draft) =>
      upsertPinWithImage(
        admin,
        memberUserId,
        draft,
        () => fetchAndCompressImage(draft.imageUrl ?? ""),
        existingPinIds
      )
  );
  const lifestyleInserted = lifestyleOutcomes.filter(
    (o) => o === "inserted"
  ).length;
  const lifestyleSkipped = lifestyleOutcomes.filter(
    (o) => o === "skipped"
  ).length;
  console.log(
    `Flickr lifestyle pins: ${lifestyleInserted} inserted, ${lifestyleSkipped} already existed (fetched ${openverseDrafts.length}).`
  );

  // 4. Seed ~40 modern photography pins (unverified): Pexels if API key set, otherwise keyless Picsum (Unsplash)
  const pexelsKey = loadOptionalEnvVar("PEXELS_API_KEY");
  const hasRealPexelsKey =
    pexelsKey &&
    pexelsKey.trim().length > 0 &&
    pexelsKey.trim() !== "your-pexels-api-key";
  let photoDraftIds: string[] = [];

  if (hasRealPexelsKey) {
    console.log(
      `Checking Pexels seed (${PEXELS_TARGET_COUNT} unverified pins)...`
    );
    const pexelsDrafts = await fetchPexelsDrafts(
      pexelsKey.trim(),
      PEXELS_TARGET_COUNT
    );
    photoDraftIds = pexelsDrafts.map((d) => d.id);
    let pexelsInserted = 0;
    let pexelsSkipped = 0;
    for (const draft of pexelsDrafts) {
      const outcome = await upsertPinWithImage(
        admin,
        memberUserId,
        draft,
        () => fetchAndCompressImage(draft.imageUrl ?? ""),
        existingPinIds
      );
      if (outcome === "inserted") pexelsInserted++;
      if (outcome === "skipped") pexelsSkipped++;
    }
    console.log(
      `Pexels pins: ${pexelsInserted} inserted, ${pexelsSkipped} already existed.`
    );
  } else {
    console.log(
      `Checking Picsum (Unsplash) seed (${PICSUM_TARGET_COUNT} unverified pins)...`
    );
    const picsumDrafts = await fetchPicsumDrafts(PICSUM_TARGET_COUNT);
    photoDraftIds = picsumDrafts.map((d) => d.id);
    let picsumInserted = 0;
    let picsumSkipped = 0;
    for (const draft of picsumDrafts) {
      const outcome = await upsertPinWithImage(
        admin,
        memberUserId,
        draft,
        () => fetchAndCompressImage(draft.imageUrl ?? ""),
        existingPinIds
      );
      if (outcome === "inserted") picsumInserted++;
      if (outcome === "skipped") picsumSkipped++;
    }
    console.log(
      `Picsum (Unsplash) pins: ${picsumInserted} inserted, ${picsumSkipped} already existed (fetched ${picsumDrafts.length}).`
    );
  }

  // 4. Seed 10 AI pins
  let aiInserted = 0;
  let aiSkipped = 0;
  for (const spec of AI_SAMPLE_SPECS.slice(0, AI_TARGET_COUNT)) {
    const draft: SeedPinDraft = {
      id: deterministicUuid(spec.key),
      sourceKey: spec.key,
      title: spec.title,
      description: spec.description,
      sourceUrl: null,
      declaration: "ai",
      status: "ai",
      tags: spec.tags,
    };
    const outcome = await upsertPinWithImage(
      admin,
      memberUserId,
      draft,
      () =>
        generateSyntheticWebp(
          spec.title,
          "Team-generated AI sample",
          spec.colors,
          spec.aspect[0],
          spec.aspect[1]
        ),
      existingPinIds
    );
    if (outcome === "inserted") aiInserted++;
    if (outcome === "skipped") aiSkipped++;
  }
  console.log(`AI pins: ${aiInserted} inserted, ${aiSkipped} already existed.`);

  // 5. Seed 4 original hand-made demo pins (+ 2 pending verification requests with private proof images)
  let demoInserted = 0;
  let demoSkipped = 0;
  const demoPinIds: string[] = [];

  for (const spec of ORIGINAL_DEMO_PINS) {
    const pinId = deterministicUuid(spec.key);
    demoPinIds.push(pinId);
    const draft: SeedPinDraft = {
      id: pinId,
      sourceKey: spec.key,
      title: spec.title,
      description: spec.description,
      sourceUrl: null,
      declaration: "human_made",
      status: "unverified",
      tags: spec.tags,
    };
    const outcome = await upsertPinWithImage(
      admin,
      memberUserId,
      draft,
      () =>
        generateSyntheticWebp(
          spec.title,
          "Original studio artwork",
          spec.colors,
          640,
          800
        ),
      existingPinIds
    );
    if (outcome === "inserted") demoInserted++;
    if (outcome === "skipped") demoSkipped++;

    if (spec.withPendingProof) {
      const { data: existingReq } = await admin
        .from("verification_requests")
        .select("id")
        .eq("pin_id", pinId)
        .maybeSingle();

      if (!existingReq) {
        const proofImage = await generateSyntheticWebp(
          `WIP Proof: ${spec.title}`,
          "Work-in-progress process photo",
          ["#78350f", "#d97706", "#fef3c7"],
          640,
          480
        );
        const proofPath = `${memberUserId}/${pinId}/seed-proof.webp`;
        await admin.storage
          .from("proofs")
          .upload(proofPath, proofImage.buffer, {
            contentType: "image/webp",
            upsert: true,
          });
        await admin.from("verification_requests").insert({
          pin_id: pinId,
          proof_path: proofPath,
          note: spec.proofNote,
        });
      }
    }
  }
  console.log(
    `Original demo pins: ${demoInserted} inserted, ${demoSkipped} already existed.`
  );

  // 6. Seed 2 starter boards for @maya_studio (1 public, 1 private)
  const publicBoardId = deterministicUuid("board:maya:classical-paintings");
  const privateBoardId = deterministicUuid("board:maya:private-study-notes");

  await admin.from("boards").upsert(
    [
      {
        id: publicBoardId,
        owner_id: memberUserId,
        name: "Classical Paintings",
        slug: "classical-paintings",
        is_private: false,
      },
      {
        id: privateBoardId,
        owner_id: memberUserId,
        name: "Private Study Notes",
        slug: "private-study-notes",
        is_private: true,
      },
    ],
    { onConflict: "id", ignoreDuplicates: true }
  );

  const verifiedMetPinIds = metDrafts.slice(0, 8).map((d) => d.id);
  if (verifiedMetPinIds.length > 0) {
    await admin.from("board_pins").upsert(
      verifiedMetPinIds.map((pinId) => ({
        board_id: publicBoardId,
        pin_id: pinId,
      })),
      { onConflict: "board_id,pin_id", ignoreDuplicates: true }
    );
  }

  if (demoPinIds.length > 0) {
    await admin.from("board_pins").upsert(
      demoPinIds.slice(0, 3).map((pinId) => ({
        board_id: privateBoardId,
        pin_id: pinId,
      })),
      { onConflict: "board_id,pin_id", ignoreDuplicates: true }
    );
  }

  // 7. Interleave seeded pin timestamps with lifestyle-first weighting (~80% vibrant
  // real-world Pinterest categories + ~20% verified museum art on early pages,
  // with untitled Picsum photos and synthetic demo cards placed further down).
  // All timestamps stay before 2026-12-20 so real user uploads always appear first.
  const aiPinIds = AI_SAMPLE_SPECS.slice(0, AI_TARGET_COUNT).map((spec) =>
    deterministicUuid(spec.key)
  );
  const lifestyleIds = openverseDrafts
    .map((d) => d.id)
    .filter((id) => existingPinIds.has(id));
  const museumIds = interleaveByBucket([
    metDrafts.map((d) => d.id),
    clevelandDrafts.map((d) => d.id),
  ]).filter((id) => existingPinIds.has(id));

  // Split lifestyle pins into 4 parallel streams against 1 museum stream (~80/20 ratio)
  const lifestyleStreams: [string[], string[], string[], string[]] = [
    [],
    [],
    [],
    [],
  ];
  lifestyleIds.forEach((id, idx) => {
    const stream = lifestyleStreams[idx % 4];
    if (stream) {
      stream.push(id);
    }
  });

  const primaryFeedIds = interleaveByBucket([
    lifestyleStreams[0],
    lifestyleStreams[1],
    lifestyleStreams[2],
    lifestyleStreams[3],
    museumIds,
  ]);
  const secondaryFeedIds = interleaveByBucket([
    photoDraftIds,
    aiPinIds,
    demoPinIds,
  ]).filter((id) => existingPinIds.has(id));

  const seenOrdered = new Set<string>();
  const orderedSeedIds: string[] = [];
  for (const id of [...primaryFeedIds, ...secondaryFeedIds]) {
    if (!seenOrdered.has(id)) {
      seenOrdered.add(id);
      orderedSeedIds.push(id);
    }
  }

  const baseTimestampMs = Date.parse("2026-12-20T12:00:00.000Z");
  const stepMs = 10 * 60 * 1000;
  const batchSize = 25;
  for (let i = 0; i < orderedSeedIds.length; i += batchSize) {
    const slice = orderedSeedIds.slice(i, i + batchSize);
    await Promise.all(
      slice.map((pinId, offset) => {
        const ts = new Date(
          baseTimestampMs - (i + offset) * stepMs
        ).toISOString();
        return admin.from("pins").update({ created_at: ts }).eq("id", pinId);
      })
    );
  }
  console.log(
    `Interleaved feed timestamps across ${orderedSeedIds.length} seeded pins.`
  );

  console.log("Seed complete (idempotent).");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
