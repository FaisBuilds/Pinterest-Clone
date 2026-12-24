import type { PinStatus } from "@/features/auth/types";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import {
  encodeFeedCursor,
  FEED_PAGE_SIZE,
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
}

interface RawCreatorRow {
  id: string;
  username: string;
  display_name: string;
}

export interface FeedQueryOptions {
  cursor?: FeedCursor | null;
  limit?: number;
  humanOnly?: boolean;
}

export interface SearchQueryOptions extends FeedQueryOptions {
  query: string;
}

async function hydrateFeedPins(
  supabase: Awaited<ReturnType<typeof createClient>>,
  rows: RawFeedPinRow[],
  limit: number
): Promise<FeedPageResult> {
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;

  const ownerIds = Array.from(new Set(pageRows.map((row) => row.owner_id)));
  const creatorMap = new Map<string, FeedPinCreator>();

  if (ownerIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username, display_name")
      .in("id", ownerIds);

    for (const profile of (profiles ?? []) as RawCreatorRow[]) {
      creatorMap.set(profile.id, {
        username: profile.username,
        display_name: profile.display_name,
      });
    }
  }

  const items: FeedPinItem[] = pageRows.map((row) => {
    const { data: urlData } = supabase.storage
      .from("pins-public")
      .getPublicUrl(row.image_path);

    return {
      id: row.id,
      title: row.title,
      image_path: row.image_path,
      imageUrl: urlData.publicUrl,
      width: row.width,
      height: row.height,
      status: row.status,
      created_at: row.created_at,
      creator: creatorMap.get(row.owner_id) ?? null,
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
    .select(
      "id, owner_id, title, image_path, width, height, status, created_at"
    )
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

  return hydrateFeedPins(supabase, (data ?? []) as RawFeedPinRow[], limit);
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
    .select(
      "id, owner_id, title, image_path, width, height, status, created_at"
    )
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

  return hydrateFeedPins(supabase, (data ?? []) as RawFeedPinRow[], limit);
}
