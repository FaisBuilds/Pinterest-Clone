import type { PinStatus } from "@/features/auth/types";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import {
  encodeFeedCursor,
  FEED_PAGE_SIZE,
  sanitizeIlikePattern,
  type FeedCursor,
} from "@/lib/validation/search";
import type { FeedPageResult, FeedPinCreator, FeedPinItem } from "./types";

interface RawFeedPinRow {
  id: string;
  owner_id: string;
  title: string;
  image_path: string;
  width: number;
  height: number;
  status: PinStatus;
  created_at: string;
  creator: FeedPinCreator | FeedPinCreator[] | null;
}

export interface FeedQueryOptions {
  cursor?: FeedCursor | null;
  limit?: number;
  humanOnly?: boolean;
}

export interface SearchQueryOptions extends FeedQueryOptions {
  query: string;
}

const FEED_PIN_SELECT =
  "id, owner_id, title, image_path, width, height, status, created_at, creator:profiles!pins_owner_id_fkey(username, display_name)";

function hydrateFeedPins(
  supabase: Awaited<ReturnType<typeof createClient>>,
  rows: RawFeedPinRow[],
  limit: number
): FeedPageResult {
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;

  const items: FeedPinItem[] = pageRows.map((row) => {
    const { data: urlData } = supabase.storage
      .from("pins-public")
      .getPublicUrl(row.image_path);

    const creator = Array.isArray(row.creator)
      ? (row.creator[0] ?? null)
      : row.creator;

    return {
      id: row.id,
      title: row.title,
      image_path: row.image_path,
      imageUrl: urlData.publicUrl,
      width: row.width,
      height: row.height,
      status: row.status,
      created_at: row.created_at,
      creator,
    };
  });

  const lastRow = pageRows[pageRows.length - 1];
  const nextCursor =
    hasMore && lastRow
      ? encodeFeedCursor({
          createdAt: lastRow.created_at,
          id: lastRow.id,
        })
      : null;

  return { items, nextCursor };
}

export async function getFeedPage(
  options: FeedQueryOptions = {}
): Promise<FeedPageResult> {
  if (!hasSupabasePublicEnv()) {
    return { items: [], nextCursor: null };
  }

  const limit = Math.min(Math.max(options.limit ?? FEED_PAGE_SIZE, 1), 30);
  const supabase = await createClient();

  let query = supabase
    .from("pins")
    .select(FEED_PIN_SELECT)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);

  if (options.humanOnly) {
    query = query.eq("status", "human_verified");
  }

  if (options.cursor) {
    const { createdAt, id } = options.cursor;
    query = query.or(
      `created_at.lt."${createdAt}",and(created_at.eq."${createdAt}",id.lt.${id})`
    );
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to load feed: ${error.message}`);
  }

  return hydrateFeedPins(
    supabase,
    (data ?? []) as unknown as RawFeedPinRow[],
    limit
  );
}

export async function searchPinsPage(
  options: SearchQueryOptions
): Promise<FeedPageResult> {
  const trimmed = options.query.trim();
  if (!trimmed || !hasSupabasePublicEnv()) {
    return { items: [], nextCursor: null };
  }

  const limit = Math.min(Math.max(options.limit ?? FEED_PAGE_SIZE, 1), 30);
  const supabase = await createClient();

  let query = supabase
    .from("pins")
    .select(FEED_PIN_SELECT)
    .textSearch("search_vector", trimmed, {
      type: "websearch",
      config: "english",
    })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);

  if (options.humanOnly) {
    query = query.eq("status", "human_verified");
  }

  if (options.cursor) {
    const { createdAt, id } = options.cursor;
    query = query.or(
      `created_at.lt."${createdAt}",and(created_at.eq."${createdAt}",id.lt.${id})`
    );
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to search pins: ${error.message}`);
  }

  const ftsRows = (data ?? []) as unknown as RawFeedPinRow[];

  // Fallback to safe substring ILIKE match when FTS finds zero rows on page 1
  // (e.g., partial words, compound words, or brand/model names).
  if (ftsRows.length === 0 && !options.cursor) {
    const safePattern = sanitizeIlikePattern(trimmed);
    if (safePattern.length >= 2) {
      let fallbackQuery = supabase
        .from("pins")
        .select(FEED_PIN_SELECT)
        .or(`title.ilike.%${safePattern}%,description.ilike.%${safePattern}%`)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(limit + 1);

      if (options.humanOnly) {
        fallbackQuery = fallbackQuery.eq("status", "human_verified");
      }

      const { data: fallbackData, error: fallbackError } = await fallbackQuery;
      if (!fallbackError && fallbackData && fallbackData.length > 0) {
        return hydrateFeedPins(
          supabase,
          fallbackData as unknown as RawFeedPinRow[],
          limit
        );
      }
    }
  }

  return hydrateFeedPins(supabase, ftsRows, limit);
}
