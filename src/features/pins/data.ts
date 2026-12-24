import { cache } from "react";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/validation/pins";
import type {
  PinCreator,
  PinDeclaration,
  PinDetail,
  PinStatus,
  PinTag,
  RelatedPin,
} from "./types";

interface RawEmbeddedPinTagRow {
  tags: PinTag | PinTag[] | null;
}

interface RawPinDetailRow {
  id: string;
  owner_id: string;
  image_path: string;
  width: number;
  height: number;
  title: string;
  description: string;
  source_url: string | null;
  declaration: PinDeclaration;
  status: PinStatus;
  created_at: string;
  creator: PinCreator | PinCreator[] | null;
  pin_tags: RawEmbeddedPinTagRow[] | null;
}

interface RawRelatedPinRow {
  id: string;
  image_path: string;
  width: number;
  height: number;
  title: string;
  status: PinStatus;
}

export const getPinDetailById = cache(
  async (pinId: string): Promise<PinDetail | null> => {
    if (!hasSupabasePublicEnv() || !isValidUuid(pinId)) {
      return null;
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("pins")
      .select(
        "id, owner_id, image_path, width, height, title, description, source_url, declaration, status, created_at, creator:profiles!pins_owner_id_fkey(id, username, display_name, avatar_url), pin_tags(tags(id, name))"
      )
      .eq("id", pinId)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    const row = data as unknown as RawPinDetailRow;
    const creator = Array.isArray(row.creator)
      ? (row.creator[0] ?? null)
      : row.creator;

    if (!creator) {
      return null;
    }

    const tags: PinTag[] = [];
    for (const link of row.pin_tags ?? []) {
      const embedded = Array.isArray(link.tags) ? link.tags[0] : link.tags;
      if (embedded && embedded.id && embedded.name) {
        tags.push(embedded);
      }
    }
    tags.sort((a, b) => a.name.localeCompare(b.name));

    const { data: publicUrlData } = supabase.storage
      .from("pins-public")
      .getPublicUrl(row.image_path);

    return {
      id: row.id,
      owner_id: row.owner_id,
      image_path: row.image_path,
      width: row.width,
      height: row.height,
      title: row.title,
      description: row.description,
      source_url: row.source_url,
      declaration: row.declaration,
      status: row.status,
      created_at: row.created_at,
      imageUrl: publicUrlData.publicUrl,
      creator,
      tags,
    };
  }
);

export async function getRelatedPinsByTags(
  pinId: string,
  tagIds: string[],
  options: { limit?: number; humanOnly?: boolean } = {}
): Promise<RelatedPin[]> {
  if (!hasSupabasePublicEnv() || tagIds.length === 0 || !isValidUuid(pinId)) {
    return [];
  }

  const limit = options.limit ?? 12;
  const supabase = await createClient();
  const { data: linkRows, error: linkError } = await supabase
    .from("pin_tags")
    .select("pin_id")
    .in("tag_id", tagIds)
    .neq("pin_id", pinId)
    .limit(limit * 3);

  if (linkError || !linkRows || linkRows.length === 0) {
    return [];
  }

  const uniquePinIds = Array.from(
    new Set(linkRows.map((row) => row.pin_id as string))
  );

  let pinsQuery = supabase
    .from("pins")
    .select("id, image_path, width, height, title, status")
    .in("id", uniquePinIds)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);

  if (options.humanOnly) {
    pinsQuery = pinsQuery.eq("status", "human_verified");
  }

  const { data: pinsData, error: pinsError } = await pinsQuery;

  if (pinsError || !pinsData) {
    return [];
  }

  return (pinsData as RawRelatedPinRow[]).map((pin) => {
    const { data: publicUrlData } = supabase.storage
      .from("pins-public")
      .getPublicUrl(pin.image_path);
    return {
      ...pin,
      imageUrl: publicUrlData.publicUrl,
    };
  });
}

export async function countRecentUploadsByUser(
  userId: string,
  windowMinutes = 60
): Promise<number> {
  if (!hasSupabasePublicEnv()) {
    return 0;
  }

  const sinceIso = new Date(
    Date.now() - windowMinutes * 60 * 1000
  ).toISOString();
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("pins")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", userId)
    .gte("created_at", sinceIso);

  if (error || count === null) {
    return 0;
  }

  return count;
}
