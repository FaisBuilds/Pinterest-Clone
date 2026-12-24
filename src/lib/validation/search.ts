import { z } from "zod";
import { isValidUuid } from "./pins";

export const FEED_PAGE_SIZE = 30;
export const MAX_FEED_PAGE_SIZE = 30;
export const MAX_SEARCH_QUERY_LENGTH = 120;

const ISO_TIMESTAMP_REGEX =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/;

export const feedCursorSchema = z.object({
  createdAt: z.string().regex(ISO_TIMESTAMP_REGEX, "Invalid cursor timestamp."),
  id: z.string().refine(isValidUuid, "Invalid cursor id."),
});

export type FeedCursor = z.infer<typeof feedCursorSchema>;

export function encodeFeedCursor(cursor: FeedCursor): string {
  const json = JSON.stringify({
    createdAt: cursor.createdAt,
    id: cursor.id,
  });
  return Buffer.from(json, "utf8").toString("base64url");
}

export function decodeFeedCursor(
  raw: string | null | undefined
): FeedCursor | null {
  if (!raw || raw.trim().length === 0 || raw.length > 512) {
    return null;
  }

  try {
    const json = Buffer.from(raw.trim(), "base64url").toString("utf8");
    const parsedJson: unknown = JSON.parse(json);
    const result = feedCursorSchema.safeParse(parsedJson);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export const searchQuerySchema = z
  .string()
  .trim()
  .max(MAX_SEARCH_QUERY_LENGTH, "Search query is too long.");

export const feedRequestSchema = z.object({
  cursor: z.string().trim().max(512).optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_FEED_PAGE_SIZE)
    .default(FEED_PAGE_SIZE),
});

export const searchRequestSchema = feedRequestSchema.extend({
  q: searchQuerySchema.default(""),
});

export interface FeedCategory {
  readonly slug: string;
  readonly label: string;
  readonly query: string;
}

const DEFAULT_FEED_CATEGORY: FeedCategory = {
  slug: "all",
  label: "All",
  query: "",
};

export const FEED_CATEGORIES: readonly FeedCategory[] = [
  DEFAULT_FEED_CATEGORY,
  { slug: "interior", label: "Interior", query: "interior OR room" },
  { slug: "fashion", label: "Fashion", query: "fashion OR women OR outfit" },
  {
    slug: "bags",
    label: "Bags & Style",
    query: "bag OR handbag OR jewelry OR shoes",
  },
  { slug: "pets", label: "Cats & Pets", query: "cat OR kitten OR dog OR pets" },
  { slug: "food", label: "Food & Coffee", query: "food OR coffee OR dessert" },
  { slug: "architecture", label: "Architecture", query: "architecture" },
  {
    slug: "nature",
    label: "Plants & Flowers",
    query: "plants OR flowers OR botanical",
  },
  { slug: "travel", label: "Travel", query: "travel OR beach OR mountain" },
  { slug: "workspace", label: "Workspace", query: "workspace OR desk" },
  { slug: "tech", label: "Tech", query: "tech OR gadgets" },
  { slug: "gym", label: "Gym & Fitness", query: "gym OR fitness OR workout" },
  { slug: "portraits", label: "Portraits", query: "portrait OR beauty" },
  { slug: "cars", label: "Cars & Bikes", query: "car OR motorcycle OR bike" },
  { slug: "books", label: "Books & Cozy", query: "books OR cozy OR reading" },
  {
    slug: "art",
    label: "Art & Design",
    query: "painting OR illustration OR ceramic",
  },
  { slug: "ai-art", label: "AI Art", query: "ai-art" },
] as const;

export const POPULAR_SEARCH_TERMS: readonly string[] = [
  "cat",
  "women",
  "bag",
  "interior",
  "coffee",
  "fashion",
  "plants",
  "travel",
  "workspace",
  "tech",
  "gym",
  "portrait",
  "car",
  "books",
  "architecture",
  "art",
] as const;

/**
 * Sanitizes a raw user search term for safe inclusion inside a PostgREST
 * `ilike` fallback filter (strips PostgREST operator delimiters and wildcards).
 */
export function sanitizeIlikePattern(raw: string): string {
  return raw
    .trim()
    .replace(/[%_\\,()*"']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function resolveFeedCategory(
  raw: string | string[] | undefined
): FeedCategory {
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  if (!value) {
    return DEFAULT_FEED_CATEGORY;
  }
  return (
    FEED_CATEGORIES.find((cat) => cat.slug === value) ?? DEFAULT_FEED_CATEGORY
  );
}

/**
 * Computes responsive masonry column count per FEED-1:
 * ~2 columns on mobile (360px+) up to 6 columns on wide desktop.
 */
export function getMasonryColumnCount(containerWidth: number): number {
  if (containerWidth >= 1440) return 6;
  if (containerWidth >= 1200) return 5;
  if (containerWidth >= 900) return 4;
  if (containerWidth >= 640) return 3;
  return 2;
}
