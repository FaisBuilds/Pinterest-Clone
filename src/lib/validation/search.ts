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
