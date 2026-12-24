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

interface RawPinRow {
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
}

interface RawRelatedPinRow {
  id: string;
  image_path: string;
  width: number;
  height: number;
  title: string;
  status: PinStatus;
}

export async function getPinDetailById(
  pinId: string
): Promise<PinDetail | null> {
  if (!hasSupabasePublicEnv() || !isValidUuid(pinId)) {
    return null;
  }

  const supabase = await createClient();
  const { data: pinData, error: pinError } = await supabase
    .from("pins")
    .select(
      "id, owner_id, image_path, width, height, title, description, source_url, declaration, status, created_at"
    )
    .eq("id", pinId)
    .maybeSingle();

  if (pinError || !pinData) {
    return null;
  }

  const pin = pinData as RawPinRow;

  const [creatorResult, pinTagsResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .eq("id", pin.owner_id)
      .maybeSingle(),
    supabase.from("pin_tags").select("tag_id").eq("pin_id", pin.id),
  ]);

  if (creatorResult.error || !creatorResult.data) {
    return null;
  }

  const tagIds = (pinTagsResult.data ?? []).map((row) => row.tag_id as string);
  let tags: PinTag[] = [];

  if (tagIds.length > 0) {
    const { data: tagRows } = await supabase
      .from("tags")
      .select("id, name")
      .in("id", tagIds)
      .order("name", { ascending: true });
    tags = (tagRows ?? []) as PinTag[];
  }

  const { data: publicUrlData } = supabase.storage
    .from("pins-public")
    .getPublicUrl(pin.image_path);

  return {
    ...pin,
    imageUrl: publicUrlData.publicUrl,
    creator: creatorResult.data as PinCreator,
    tags,
  };
}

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
