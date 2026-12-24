import type { PinStatus } from "@/features/auth/types";
import type { FeedPinCreator, FeedPinItem } from "@/features/search/types";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { usernameSchema } from "@/lib/validation/auth";
import { BOARD_SLUG_REGEX } from "@/lib/validation/boards";
import { isValidUuid } from "@/lib/validation/pins";
import type { BoardDetail, BoardOwner, UserBoardOption } from "./types";

interface RawBoardRow {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  is_private: boolean;
  created_at: string;
}

interface RawSavedPinRow {
  id: string;
  owner_id: string;
  title: string;
  image_path: string;
  width: number;
  height: number;
  status: PinStatus;
  created_at: string;
}

export async function getBoardDetail(
  rawUsername: string,
  rawSlug: string,
  options: { humanOnly?: boolean } = {}
): Promise<BoardDetail | null> {
  if (!hasSupabasePublicEnv()) {
    return null;
  }

  const parsedUsername = usernameSchema.safeParse(rawUsername);
  const slug = rawSlug.trim().toLowerCase();
  if (!parsedUsername.success || !BOARD_SLUG_REGEX.test(slug)) {
    return null;
  }

  const supabase = await createClient();

  const { data: ownerData, error: ownerError } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url")
    .eq("username", parsedUsername.data)
    .maybeSingle();

  if (ownerError || !ownerData) {
    return null;
  }

  const owner = ownerData as BoardOwner;

  // RLS enforces BRD-3: private boards return null for anon and non-owner users.
  const { data: boardData, error: boardError } = await supabase
    .from("boards")
    .select("id, owner_id, name, slug, is_private, created_at")
    .eq("owner_id", owner.id)
    .eq("slug", slug)
    .maybeSingle();

  if (boardError || !boardData) {
    return null;
  }

  const board = boardData as RawBoardRow;

  const { data: boardPinRows } = await supabase
    .from("board_pins")
    .select("pin_id, saved_at")
    .eq("board_id", board.id)
    .order("saved_at", { ascending: false });

  const orderedPinIds = (boardPinRows ?? []).map((row) => row.pin_id as string);
  if (orderedPinIds.length === 0) {
    return {
      ...board,
      owner,
      pins: [],
    };
  }

  let pinsQuery = supabase
    .from("pins")
    .select(
      "id, owner_id, title, image_path, width, height, status, created_at"
    )
    .in("id", orderedPinIds);

  if (options.humanOnly) {
    pinsQuery = pinsQuery.eq("status", "human_verified");
  }

  const { data: pinRows } = await pinsQuery;
  const typedPins = (pinRows ?? []) as RawSavedPinRow[];

  const pinCreatorIds = Array.from(
    new Set(typedPins.map((pin) => pin.owner_id))
  );
  const creatorMap = new Map<string, FeedPinCreator>();

  if (pinCreatorIds.length > 0) {
    const { data: creators } = await supabase
      .from("profiles")
      .select("id, username, display_name")
      .in("id", pinCreatorIds);

    for (const creator of (creators ?? []) as Array<{
      id: string;
      username: string;
      display_name: string;
    }>) {
      creatorMap.set(creator.id, {
        username: creator.username,
        display_name: creator.display_name,
      });
    }
  }

  const pinById = new Map<string, FeedPinItem>();
  for (const row of typedPins) {
    const { data: urlData } = supabase.storage
      .from("pins-public")
      .getPublicUrl(row.image_path);

    pinById.set(row.id, {
      id: row.id,
      title: row.title,
      image_path: row.image_path,
      imageUrl: urlData.publicUrl,
      width: row.width,
      height: row.height,
      status: row.status,
      created_at: row.created_at,
      creator: creatorMap.get(row.owner_id) ?? null,
    });
  }

  const orderedPins: FeedPinItem[] = [];
  for (const pinId of orderedPinIds) {
    const item = pinById.get(pinId);
    if (item) {
      orderedPins.push(item);
    }
  }

  return {
    ...board,
    owner,
    pins: orderedPins,
  };
}

export async function getUserBoardsWithPinStatus(
  userId: string,
  pinId: string
): Promise<UserBoardOption[]> {
  if (!hasSupabasePublicEnv() || !isValidUuid(userId) || !isValidUuid(pinId)) {
    return [];
  }

  const supabase = await createClient();
  const [{ data: boards }, { data: savedLinks }] = await Promise.all([
    supabase
      .from("boards")
      .select("id, name, slug, is_private")
      .eq("owner_id", userId)
      .order("created_at", { ascending: false }),
    supabase.from("board_pins").select("board_id").eq("pin_id", pinId),
  ]);

  const savedBoardIds = new Set(
    (savedLinks ?? []).map((row) => row.board_id as string)
  );

  return (
    (boards ?? []) as Array<{
      id: string;
      name: string;
      slug: string;
      is_private: boolean;
    }>
  ).map((board) => ({
    ...board,
    containsPin: savedBoardIds.has(board.id),
  }));
}
