import crypto from "node:crypto";
import type { PinDeclaration, PinStatus } from "@/features/pins/types";

export interface MetObjectPayload {
  objectID: number;
  isPublicDomain?: boolean;
  primaryImageSmall?: string;
  title?: string;
  artistDisplayName?: string;
  objectDate?: string;
  objectEndDate?: number;
  department?: string;
  classification?: string;
  medium?: string;
  objectURL?: string;
}

export interface PexelsPhotoPayload {
  id: number;
  url?: string;
  photographer?: string;
  alt?: string;
  src?: {
    large?: string;
    medium?: string;
  };
}

export interface PicsumPhotoPayload {
  id: string;
  author?: string;
  width?: number;
  height?: number;
  url?: string;
  download_url?: string;
}

export interface ClevelandArtworkPayload {
  id: number;
  title?: string | null;
  creators?: Array<{ description?: string | null }> | null;
  creation_date?: string | null;
  creation_date_latest?: number | null;
  technique?: string | null;
  department?: string | null;
  type?: string | null;
  share_license_status?: string | null;
  url?: string | null;
  images?: {
    web?: {
      url?: string | null;
    } | null;
  } | null;
}

export interface OpenverseImagePayload {
  id: string;
  title?: string | null;
  creator?: string | null;
  license?: string | null;
  url?: string | null;
  foreign_landing_url?: string | null;
  thumbnail?: string | null;
}

export interface FlickrFeedItemPayload {
  title?: string | null;
  link?: string | null;
  media?: {
    m?: string | null;
  } | null;
  author?: string | null;
  tags?: string | null;
}

export interface UnsplashPhotoPayload {
  id: string;
  alt_description?: string | null;
  description?: string | null;
  width?: number;
  height?: number;
  urls?: {
    regular?: string | null;
    small?: string | null;
  } | null;
  links?: {
    html?: string | null;
  } | null;
  user?: {
    name?: string | null;
  } | null;
}

export interface PixabayHitPayload {
  id: number;
  pageURL?: string | null;
  tags?: string | null;
  user?: string | null;
  webformatURL?: string | null;
  largeImageURL?: string | null;
  imageWidth?: number;
  imageHeight?: number;
}

export interface SeedPinDraft {
  id: string;
  sourceKey: string;
  title: string;
  description: string;
  sourceUrl: string | null;
  declaration: PinDeclaration;
  status: PinStatus;
  tags: string[];
  imageUrl?: string;
}

/**
 * Generates a deterministic RFC 4122 UUID from a stable seed key so repeated
 * runs of `pnpm run seed` never create duplicate records.
 */
export function deterministicUuid(seedKey: string): string {
  const hash = crypto.createHash("sha256").update(seedKey).digest();
  const bytes = Uint8Array.from(hash.subarray(0, 16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

  const hex = Buffer.from(bytes).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function normalizeSeedTags(rawTags: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of rawTags) {
    const cleaned = raw
      .toLowerCase()
      .replace(/[^a-z0-9 -]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 40)
      .trim();

    if (!cleaned || seen.has(cleaned)) {
      continue;
    }
    seen.add(cleaned);
    result.push(cleaned);
    if (result.length >= 5) {
      break;
    }
  }

  return result;
}

export function mapMetObjectToSeedDraft(
  obj: MetObjectPayload
): SeedPinDraft | null {
  if (!obj.isPublicDomain || !obj.primaryImageSmall) {
    return null;
  }

  // Only verify documented historical works made well before generative AI
  if (typeof obj.objectEndDate === "number" && obj.objectEndDate > 2015) {
    return null;
  }

  const rawTitle = (obj.title ?? "").trim();
  if (!rawTitle) {
    return null;
  }

  const title = rawTitle.slice(0, 100);
  const artist = (obj.artistDisplayName ?? "Unknown artist").trim();
  const date = (obj.objectDate ?? "").trim();
  const medium = (obj.medium ?? "").trim();

  const descParts = [
    artist ? `Artist: ${artist}` : null,
    date ? `Date: ${date}` : null,
    medium ? `Medium: ${medium}` : null,
    "Source: The Metropolitan Museum of Art (CC0 Public Domain).",
  ].filter(Boolean);

  const description = descParts.join(" · ").slice(0, 500);
  const sourceKey = `met:${obj.objectID}`;

  const tags = normalizeSeedTags([
    "met-collection",
    obj.classification ?? "",
    obj.department ?? "",
    "painting",
    "art-history",
  ]);

  return {
    id: deterministicUuid(sourceKey),
    sourceKey,
    title,
    description,
    sourceUrl:
      obj.objectURL && /^https?:\/\//i.test(obj.objectURL)
        ? obj.objectURL
        : null,
    declaration: "human_made",
    status: "human_verified",
    tags,
    imageUrl: obj.primaryImageSmall,
  };
}

export function mapPexelsPhotoToSeedDraft(
  photo: PexelsPhotoPayload
): SeedPinDraft | null {
  const imageUrl = photo.src?.large ?? photo.src?.medium;
  if (!imageUrl) {
    return null;
  }

  const photographer = (photo.photographer ?? "Pexels contributor").trim();
  const rawAlt = (photo.alt ?? "").trim();
  const title = (rawAlt || `Photograph by ${photographer}`).slice(0, 100);
  const description =
    `Photo by ${photographer} on Pexels. Unverified stock photography reference.`.slice(
      0,
      500
    );
  const sourceKey = `pexels:${photo.id}`;

  const tags = normalizeSeedTags([
    "photography",
    "pexels",
    "reference",
    ...rawAlt
      .split(/\s+/)
      .filter((word) => word.length >= 4)
      .slice(0, 2),
  ]);

  return {
    id: deterministicUuid(sourceKey),
    sourceKey,
    title,
    description,
    sourceUrl: photo.url && /^https?:\/\//i.test(photo.url) ? photo.url : null,
    declaration: "not_sure",
    status: "unverified",
    tags,
    imageUrl,
  };
}

export function mapPicsumPhotoToSeedDraft(
  photo: PicsumPhotoPayload
): SeedPinDraft | null {
  const id = String(photo.id ?? "").trim();
  if (!id) {
    return null;
  }

  let imageUrl: string | null = null;
  if (
    typeof photo.width === "number" &&
    typeof photo.height === "number" &&
    photo.width > 0 &&
    photo.height > 0
  ) {
    const targetWidth = 900;
    const targetHeight = Math.max(
      450,
      Math.min(1400, Math.round((photo.height / photo.width) * targetWidth))
    );
    imageUrl = `https://picsum.photos/id/${encodeURIComponent(id)}/${targetWidth}/${targetHeight}`;
  } else if (photo.download_url && /^https?:\/\//i.test(photo.download_url)) {
    imageUrl = photo.download_url;
  }

  if (!imageUrl) {
    return null;
  }

  const author = (photo.author ?? "Unsplash contributor").trim();
  const title = `Photograph by ${author} (#${id})`.slice(0, 100);
  const description =
    `Photo by ${author} via Picsum (Unsplash license). Unverified contemporary photography reference.`.slice(
      0,
      500
    );
  const sourceKey = `picsum:${id}`;

  const tags = normalizeSeedTags([
    "photography",
    "unsplash",
    "reference",
    "modern",
    author,
  ]);

  return {
    id: deterministicUuid(sourceKey),
    sourceKey,
    title,
    description,
    sourceUrl: photo.url && /^https?:\/\//i.test(photo.url) ? photo.url : null,
    declaration: "not_sure",
    status: "unverified",
    tags,
    imageUrl,
  };
}

export function mapClevelandArtworkToSeedDraft(
  artwork: ClevelandArtworkPayload
): SeedPinDraft | null {
  const imageUrl = artwork.images?.web?.url?.trim();
  if (!imageUrl || !/^https?:\/\//i.test(imageUrl)) {
    return null;
  }

  if (artwork.share_license_status && artwork.share_license_status !== "CC0") {
    return null;
  }

  // Only auto-verify documented historical works made well before generative AI
  if (
    typeof artwork.creation_date_latest === "number" &&
    artwork.creation_date_latest > 2015
  ) {
    return null;
  }

  const rawTitle = (artwork.title ?? "").trim();
  if (!rawTitle) {
    return null;
  }

  const title = rawTitle.slice(0, 100);
  const artist = (
    artwork.creators?.[0]?.description ?? "Unknown artist"
  ).trim();
  const date = (artwork.creation_date ?? "").trim();
  const technique = (artwork.technique ?? "").trim();

  const descParts = [
    artist ? `Artist: ${artist}` : null,
    date ? `Date: ${date}` : null,
    technique ? `Technique: ${technique}` : null,
    "Source: The Cleveland Museum of Art (CC0 Open Access).",
  ].filter(Boolean);

  const description = descParts.join(" · ").slice(0, 500);
  const sourceKey = `cma:${artwork.id}`;

  const tags = normalizeSeedTags([
    "cleveland-art",
    artwork.type ?? "",
    artwork.department ?? "",
    "open-access",
    "design-history",
  ]);

  return {
    id: deterministicUuid(sourceKey),
    sourceKey,
    title,
    description,
    sourceUrl:
      artwork.url && /^https?:\/\//i.test(artwork.url) ? artwork.url : null,
    declaration: "human_made",
    status: "human_verified",
    tags,
    imageUrl,
  };
}

function isGenericCameraFilename(value: string): boolean {
  return (
    /^(?:img|dsc|dscf|dscn|pxl|mvimg|photo|image|p\d{4,}|[0-9a-f]{8,})[\s0-9_-]*$/i.test(
      value
    ) ||
    /^\d{4}[-_]\d{2}[-_]\d{2}/i.test(value) ||
    /\b(?:dsc|ilce|img)\d{3,}/i.test(value)
  );
}

function parseFlickrAuthor(raw: string | null | undefined): string {
  const value = (raw ?? "").trim();
  const match = /\("([^"]+)"\)/.exec(value);
  if (match?.[1]) {
    return match[1].trim();
  }
  return value || "Flickr photographer";
}

export function mapFlickrItemToSeedDraft(
  item: FlickrFeedItemPayload,
  category: {
    slug: string;
    label: string;
    extraTags: string[];
    keywords: string[];
  }
): SeedPinDraft | null {
  const link = (item.link ?? "").trim();
  const mediumUrl = (item.media?.m ?? "").trim();
  if (!link || !mediumUrl || !/^https?:\/\//i.test(mediumUrl)) {
    return null;
  }

  // Upgrade `_m.` (240px) thumbnail to `_z.` (640px) for crisp Pinterest cards
  const imageUrl = mediumUrl.replace(/_m(\.[a-z]+)$/i, "_z$1");
  const cleanedTitle = (item.title ?? "")
    .replace(/\.(jpe?g|png|webp|gif)$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const usableTitle =
    cleanedTitle.length >= 3 && !isGenericCameraFilename(cleanedTitle)
      ? cleanedTitle
      : `${category.label} Inspiration`;

  const title = usableTitle.slice(0, 100);
  const author = parseFlickrAuthor(item.author);
  const keywordSentence =
    category.keywords.length > 0
      ? ` Topics: ${category.keywords.join(", ")}.`
      : "";
  const description =
    `Photo by ${author} via Flickr Public Feed · ${category.label}.${keywordSentence}`.slice(
      0,
      500
    );

  const sourceKey = `flickr:${link}`;
  const sourceUrl = /^https?:\/\//i.test(link) ? link : null;
  const tags = normalizeSeedTags([category.slug, ...category.extraTags]);

  return {
    id: deterministicUuid(sourceKey),
    sourceKey,
    title,
    description,
    sourceUrl,
    declaration: "not_sure",
    status: "unverified",
    tags,
    imageUrl,
  };
}

export function mapUnsplashPhotoToSeedDraft(
  photo: UnsplashPhotoPayload,
  topic: string
): SeedPinDraft | null {
  const id = (photo.id ?? "").trim();
  const imageUrl = (photo.urls?.regular ?? photo.urls?.small ?? "").trim();
  if (!id || !imageUrl || !/^https?:\/\//i.test(imageUrl)) {
    return null;
  }

  const cleanTopic = topic.trim();
  const rawTitle = (photo.alt_description ?? photo.description ?? "")
    .replace(/\s+/g, " ")
    .trim();
  const capitalizedTitle = rawTitle
    ? rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1)
    : `${cleanTopic || "Curated"} Aesthetic`;

  const title = capitalizedTitle.slice(0, 100);
  const photographer = (photo.user?.name ?? "Unsplash creator").trim();
  const description =
    `Curated photo by ${photographer} on Unsplash · Topic: ${cleanTopic || "editorial"}.`.slice(
      0,
      500
    );
  const sourceKey = `unsplash:${id}`;
  const sourceUrl =
    photo.links?.html && /^https?:\/\//i.test(photo.links.html)
      ? photo.links.html
      : null;

  const topicWords = cleanTopic.split(/[\s,]+/).filter((w) => w.length >= 3);
  const tags = normalizeSeedTags([
    ...topicWords,
    "unsplash",
    "editorial",
    "aesthetic",
  ]);

  return {
    id: deterministicUuid(sourceKey),
    sourceKey,
    title,
    description,
    sourceUrl,
    declaration: "not_sure",
    status: "unverified",
    tags,
    imageUrl,
  };
}

export function mapPixabayHitToSeedDraft(
  hit: PixabayHitPayload,
  topic: string
): SeedPinDraft | null {
  const imageUrl = (hit.largeImageURL ?? hit.webformatURL ?? "").trim();
  if (!hit.id || !imageUrl || !/^https?:\/\//i.test(imageUrl)) {
    return null;
  }

  const cleanTopic = topic.trim();
  const rawTags = (hit.tags ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const leadTag = rawTags.slice(0, 3).join(" · ");
  const title = (
    leadTag
      ? leadTag.charAt(0).toUpperCase() + leadTag.slice(1)
      : `${cleanTopic || "Curated"} Inspiration`
  ).slice(0, 100);

  const creator = (hit.user ?? "Pixabay contributor").trim();
  const description =
    `Editor-curated photo by ${creator} on Pixabay · Topic: ${cleanTopic || "lifestyle"}. Tags: ${rawTags.join(", ")}.`.slice(
      0,
      500
    );
  const sourceKey = `pixabay:${hit.id}`;
  const sourceUrl =
    hit.pageURL && /^https?:\/\//i.test(hit.pageURL) ? hit.pageURL : null;

  const topicWords = cleanTopic.split(/[\s,]+/).filter((w) => w.length >= 3);
  const tags = normalizeSeedTags([...topicWords, ...rawTags, "pixabay"]);

  return {
    id: deterministicUuid(sourceKey),
    sourceKey,
    title,
    description,
    sourceUrl,
    declaration: "not_sure",
    status: "unverified",
    tags,
    imageUrl,
  };
}

export function mapOpenverseImageToSeedDraft(
  image: OpenverseImagePayload,
  category: {
    slug: string;
    label: string;
    extraTags: string[];
    keywords?: string[];
  }
): SeedPinDraft | null {
  const id = (image.id ?? "").trim();
  const imageUrl = (image.thumbnail ?? image.url ?? "").trim();
  if (!id || !imageUrl || !/^https?:\/\//i.test(imageUrl)) {
    return null;
  }

  const cleanedTitle = (image.title ?? "")
    .replace(/\.(jpe?g|png|webp|gif)$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const usableTitle =
    cleanedTitle.length >= 3 && !isGenericCameraFilename(cleanedTitle)
      ? cleanedTitle
      : `${category.label} Inspiration`;

  const title = usableTitle.slice(0, 100);
  const creator = (image.creator ?? "Openverse contributor").trim();
  const license = (image.license ?? "cc").toUpperCase();
  const keywordList = (
    category.keywords ?? [category.slug, ...category.extraTags]
  )
    .map((k) => k.trim())
    .filter(Boolean);
  const keywordSentence =
    keywordList.length > 0 ? ` Topics: ${keywordList.join(", ")}.` : "";

  const description =
    `Photo by ${creator} (CC ${license}) via Openverse · ${category.label}.${keywordSentence}`.slice(
      0,
      500
    );
  const sourceKey = `openverse:${id}`;

  const sourceCandidate = image.foreign_landing_url ?? image.url ?? null;
  const sourceUrl =
    sourceCandidate && /^https?:\/\//i.test(sourceCandidate)
      ? sourceCandidate
      : null;

  const tags = normalizeSeedTags([category.slug, ...category.extraTags]);

  return {
    id: deterministicUuid(sourceKey),
    sourceKey,
    title,
    description,
    sourceUrl,
    declaration: "not_sure",
    status: "unverified",
    tags,
    imageUrl,
  };
}

/**
 * Round-robin interleaves items across source buckets so the default home feed
 * displays a balanced mix of categories instead of clustering one source first.
 */
export function interleaveByBucket<T>(
  buckets: ReadonlyArray<ReadonlyArray<T>>
): T[] {
  const result: T[] = [];
  let maxLen = 0;
  for (const bucket of buckets) {
    if (bucket.length > maxLen) {
      maxLen = bucket.length;
    }
  }

  for (let i = 0; i < maxLen; i++) {
    for (const bucket of buckets) {
      const item = bucket[i];
      if (item !== undefined) {
        result.push(item);
      }
    }
  }

  return result;
}

export function buildPngWithAiXmp(basePng: Buffer): Buffer {
  const xmpXml = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
    <x:xmpmeta xmlns:x="adobe:ns:meta/">
      <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
        <rdf:Description xmlns:iptcExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"
          iptcExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/>
      </rdf:RDF>
    </x:xmpmeta>
    <?xpacket end="w"?>`;

  const keyword = Buffer.from("XML:com.adobe.xmp\0", "latin1");
  const flagsAndLang = Buffer.from([0, 0, 0, 0]);
  const xmpBytes = Buffer.from(xmpXml, "utf8");
  const data = Buffer.concat([keyword, flagsAndLang, xmpBytes]);
  const type = Buffer.from("iTXt", "latin1");

  const crcInput = Buffer.concat([type, data]);
  let crc = 0xffffffff;
  for (const byte of crcInput) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  crc = (crc ^ 0xffffffff) >>> 0;

  const lengthBuf = Buffer.alloc(4);
  lengthBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc, 0);

  const iendOffset = basePng.lastIndexOf(Buffer.from("IEND", "latin1")) - 4;
  return Buffer.concat([
    basePng.subarray(0, iendOffset),
    lengthBuf,
    type,
    data,
    crcBuf,
    basePng.subarray(iendOffset),
  ]);
}
