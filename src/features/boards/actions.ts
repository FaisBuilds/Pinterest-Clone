"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import {
  boardCreateSchema,
  boardPinToggleSchema,
  boardUpdateSchema,
  pickUniqueSlug,
  slugifyBoardName,
} from "@/lib/validation/boards";
import { isValidUuid } from "@/lib/validation/pins";
import type { BoardActionState } from "./types";

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function getBooleanField(formData: FormData, key: string): boolean {
  const value = formData.get(key);
  return value === "on" || value === "true" || value === "1";
}

async function resolveUniqueBoardSlug(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ownerId: string,
  name: string,
  excludeBoardId?: string
): Promise<string> {
  const baseSlug = slugifyBoardName(name);
  let query = supabase
    .from("boards")
    .select("id, slug")
    .eq("owner_id", ownerId)
    .like("slug", `${baseSlug}%`);

  if (excludeBoardId) {
    query = query.neq("id", excludeBoardId);
  }

  const { data } = await query;
  const existing = new Set((data ?? []).map((row) => row.slug as string));

  return pickUniqueSlug(
    baseSlug,
    existing,
    crypto.randomBytes(3).toString("hex")
  );
}

export async function createBoardAction(
  _prevState: BoardActionState,
  formData: FormData
): Promise<BoardActionState> {
  if (!hasSupabasePublicEnv()) {
    return { error: "Supabase is not configured." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const parsed = boardCreateSchema.safeParse({
    name: getStringField(formData, "name"),
    isPrivate: getBooleanField(formData, "isPrivate"),
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return {
      error:
        "Please complete your profile in Settings before creating a board.",
    };
  }

  const slug = await resolveUniqueBoardSlug(
    supabase,
    user.id,
    parsed.data.name
  );

  const { data: createdBoard, error: createError } = await supabase
    .from("boards")
    .insert({
      owner_id: user.id,
      name: parsed.data.name,
      slug,
      is_private: parsed.data.isPrivate,
    })
    .select("id, slug")
    .single();

  if (createError || !createdBoard) {
    return { error: "Could not create board. Please try again." };
  }

  // Optional pinId allows creating a board and immediately saving a pin to it
  const pinId = getStringField(formData, "pinId").trim();
  if (pinId && isValidUuid(pinId)) {
    await supabase.from("board_pins").insert({
      board_id: createdBoard.id as string,
      pin_id: pinId,
    });
    revalidatePath(`/pin/${pinId}`);
  }

  revalidatePath(`/${profile.username}`);
  revalidatePath(`/${profile.username}/${createdBoard.slug as string}`);

  return {
    message: pinId
      ? `Created "${parsed.data.name}" and saved pin.`
      : `Created board "${parsed.data.name}".`,
  };
}

export async function updateBoardAction(
  boardId: string,
  _prevState: BoardActionState,
  formData: FormData
): Promise<BoardActionState> {
  if (!hasSupabasePublicEnv()) {
    return { error: "Supabase is not configured." };
  }

  if (!isValidUuid(boardId)) {
    return { error: "Invalid board identifier." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const parsed = boardUpdateSchema.safeParse({
    name: getStringField(formData, "name"),
    isPrivate: getBooleanField(formData, "isPrivate"),
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const [{ data: existingBoard }, { data: profile }] = await Promise.all([
    supabase
      .from("boards")
      .select("id, owner_id, name, slug")
      .eq("id", boardId)
      .eq("owner_id", user.id)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  if (!existingBoard || !profile) {
    return { error: "You do not have permission to edit this board." };
  }

  const oldSlug = existingBoard.slug as string;
  const nextSlug =
    existingBoard.name === parsed.data.name
      ? oldSlug
      : await resolveUniqueBoardSlug(
          supabase,
          user.id,
          parsed.data.name,
          boardId
        );

  const { error: updateError } = await supabase
    .from("boards")
    .update({
      name: parsed.data.name,
      slug: nextSlug,
      is_private: parsed.data.isPrivate,
    })
    .eq("id", boardId)
    .eq("owner_id", user.id);

  if (updateError) {
    return { error: "Could not update board. Please try again." };
  }

  revalidatePath(`/${profile.username}`);
  revalidatePath(`/${profile.username}/${oldSlug}`);
  revalidatePath(`/${profile.username}/${nextSlug}`);

  if (nextSlug !== oldSlug) {
    redirect(`/${profile.username}/${nextSlug}`);
  }

  return { message: "Board updated." };
}

export async function deleteBoardAction(boardId: string): Promise<void> {
  if (!hasSupabasePublicEnv() || !isValidUuid(boardId)) {
    redirect("/");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  await supabase
    .from("boards")
    .delete()
    .eq("id", boardId)
    .eq("owner_id", user.id);

  if (profile?.username) {
    revalidatePath(`/${profile.username}`);
    redirect(`/${profile.username}`);
  }

  redirect("/");
}

export async function savePinToBoardAction(input: {
  boardId: string;
  pinId: string;
}): Promise<BoardActionState> {
  if (!hasSupabasePublicEnv()) {
    return { error: "Supabase is not configured." };
  }

  const parsed = boardPinToggleSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Invalid board or pin." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in to save pins." };
  }

  const { data: board } = await supabase
    .from("boards")
    .select("id, slug, owner_id")
    .eq("id", parsed.data.boardId)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!board) {
    return { error: "Board not found or not owned by you." };
  }

  const { error } = await supabase.from("board_pins").insert({
    board_id: parsed.data.boardId,
    pin_id: parsed.data.pinId,
  });

  // 23505 = already saved on this board (BRD-2: pin appears once per board)
  if (error && error.code !== "23505") {
    return { error: "Could not save pin to board." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  revalidatePath(`/pin/${parsed.data.pinId}`);
  if (profile?.username) {
    revalidatePath(`/${profile.username}/${board.slug as string}`);
  }

  return { message: "Saved to board." };
}

export async function removePinFromBoardAction(input: {
  boardId: string;
  pinId: string;
}): Promise<BoardActionState> {
  if (!hasSupabasePublicEnv()) {
    return { error: "Supabase is not configured." };
  }

  const parsed = boardPinToggleSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Invalid board or pin." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in to modify boards." };
  }

  const { data: board } = await supabase
    .from("boards")
    .select("id, slug, owner_id")
    .eq("id", parsed.data.boardId)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!board) {
    return { error: "Board not found or not owned by you." };
  }

  const { error } = await supabase
    .from("board_pins")
    .delete()
    .eq("board_id", parsed.data.boardId)
    .eq("pin_id", parsed.data.pinId);

  if (error) {
    return { error: "Could not remove pin from board." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  revalidatePath(`/pin/${parsed.data.pinId}`);
  if (profile?.username) {
    revalidatePath(`/${profile.username}/${board.slug as string}`);
  }

  return { message: "Removed from board." };
}
