"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { mimeToExtension } from "@/lib/validation/auth";
import {
  isValidUuid,
  MAX_UPLOADS_PER_HOUR,
  parseTagsInput,
  pinCreateSchema,
  pinEditSchema,
  pinUploadUrlRequestSchema,
  validateStagingPathForUser,
} from "@/lib/validation/pins";
import { countRecentUploadsByUser } from "./data";
import { processPinImage } from "./image";
import { determineInitialPinStatus } from "./status";
import type {
  PinActionState,
  PinDeclaration,
  SignedUploadUrlResult,
} from "./types";

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

async function syncPinTags(
  supabase:
    | Awaited<ReturnType<typeof createClient>>
    | ReturnType<typeof createAdminClient>,
  pinId: string,
  tagNames: string[],
  replaceExisting: boolean
): Promise<void> {
  if (replaceExisting) {
    await supabase.from("pin_tags").delete().eq("pin_id", pinId);
  }

  if (tagNames.length === 0) {
    return;
  }

  // Upsert tags safely (ignoreDuplicates avoids needing UPDATE privilege on public.tags)
  await supabase.from("tags").upsert(
    tagNames.map((name) => ({ name })),
    { onConflict: "name", ignoreDuplicates: true }
  );

  const { data: tagRows } = await supabase
    .from("tags")
    .select("id, name")
    .in("name", tagNames);

  if (!tagRows || tagRows.length === 0) {
    return;
  }

  const links = tagRows.map((row) => ({
    pin_id: pinId,
    tag_id: row.id as string,
  }));

  await supabase.from("pin_tags").insert(links);
}

export async function createPinUploadUrlAction(input: {
  fileSize: number;
  mimeType: string;
}): Promise<SignedUploadUrlResult> {
  if (!hasSupabasePublicEnv()) {
    return { error: "Supabase is not configured." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in to upload a pin." };
  }

  const parsed = pinUploadUrlRequestSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return { error: firstIssue?.message ?? "Invalid image file." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return {
      error:
        "Please finish setting up your profile in Settings before uploading.",
    };
  }

  const recentUploads = await countRecentUploadsByUser(user.id, 60);
  if (recentUploads >= MAX_UPLOADS_PER_HOUR) {
    return {
      error: `Upload limit reached (${MAX_UPLOADS_PER_HOUR} pins per hour). Please try again later.`,
    };
  }

  const ext = mimeToExtension(parsed.data.mimeType);
  const stagingPath = `${user.id}/${crypto.randomUUID()}.${ext}`;

  const { data, error } = await supabase.storage
    .from("pin-uploads")
    .createSignedUploadUrl(stagingPath);

  if (error || !data) {
    return { error: "Could not prepare upload URL. Please try again." };
  }

  return {
    path: data.path,
    token: data.token,
  };
}

export interface CreatePinInput {
  stagingPath: string;
  title: string;
  description: string;
  sourceUrl: string;
  tagsInput: string;
  declaration: PinDeclaration | string;
}

export async function createPinAction(
  input: CreatePinInput
): Promise<PinActionState> {
  if (!hasSupabasePublicEnv()) {
    return { error: "Supabase is not configured." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=%2Fcreate");
  }

  const parsed = pinCreateSchema.safeParse({
    stagingPath: input.stagingPath,
    title: input.title,
    description: input.description,
    sourceUrl: input.sourceUrl,
    tags: parseTagsInput(input.tagsInput),
    declaration: input.declaration,
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const { stagingPath, title, description, sourceUrl, tags, declaration } =
    parsed.data;

  if (!validateStagingPathForUser(user.id, stagingPath)) {
    return { error: "Invalid upload path. Please upload the image again." };
  }

  const recentUploads = await countRecentUploadsByUser(user.id, 60);
  if (recentUploads >= MAX_UPLOADS_PER_HOUR) {
    return {
      error: `Upload limit reached (${MAX_UPLOADS_PER_HOUR} pins per hour). Please try again later.`,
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
        "Please finish setting up your profile in Settings before uploading.",
    };
  }

  const admin = createAdminClient();
  const pinId = crypto.randomUUID();
  let publicImagePath: string | null = null;

  try {
    const { data: stagedBlob, error: downloadError } = await admin.storage
      .from("pin-uploads")
      .download(stagingPath);

    if (downloadError || !stagedBlob) {
      return {
        error:
          "Could not retrieve the uploaded image. Please try uploading again.",
      };
    }

    const rawBytes = new Uint8Array(await stagedBlob.arrayBuffer());
    let processed;
    try {
      processed = await processPinImage(rawBytes);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Uploaded file is not a valid JPEG, PNG, or WebP image.";
      return { error: message };
    }

    const status = determineInitialPinStatus(
      declaration,
      processed.hasAiMetadata
    );
    publicImagePath = `${user.id}/${pinId}.${processed.extension}`;

    const { error: publicUploadError } = await admin.storage
      .from("pins-public")
      .upload(publicImagePath, processed.buffer, {
        contentType: processed.mimeType,
        cacheControl: "31536000",
        upsert: false,
      });

    if (publicUploadError) {
      return { error: "Failed to publish image. Please try again." };
    }

    const { error: insertError } = await admin.from("pins").insert({
      id: pinId,
      owner_id: user.id,
      image_path: publicImagePath,
      width: processed.width,
      height: processed.height,
      title,
      description,
      source_url: sourceUrl,
      declaration,
      status,
    });

    if (insertError) {
      await admin.storage.from("pins-public").remove([publicImagePath]);
      return { error: "Failed to save pin details. Please try again." };
    }

    await syncPinTags(admin, pinId, tags, false);
  } finally {
    // Always remove raw staging original so unstripped/EXIF files do not persist
    await admin.storage.from("pin-uploads").remove([stagingPath]);
  }

  revalidatePath("/");
  revalidatePath(`/${profile.username}`);
  redirect(`/pin/${pinId}`);
}

export async function updatePinAction(
  pinId: string,
  _prevState: PinActionState,
  formData: FormData
): Promise<PinActionState> {
  if (!hasSupabasePublicEnv()) {
    return { error: "Supabase is not configured." };
  }

  if (!isValidUuid(pinId)) {
    return { error: "Invalid pin identifier." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/pin/${pinId}`)}`);
  }

  const parsed = pinEditSchema.safeParse({
    title: getStringField(formData, "title"),
    description: getStringField(formData, "description"),
    sourceUrl: getStringField(formData, "sourceUrl"),
    tags: parseTagsInput(getStringField(formData, "tags")),
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const { title, description, sourceUrl, tags } = parsed.data;

  // Uses authenticated client so RLS + column privileges enforce owner-only edits
  // and guarantee `status` and `image_path` remain immutable (HOM-9, HOM-10).
  const { data: updatedPin, error: updateError } = await supabase
    .from("pins")
    .update({
      title,
      description,
      source_url: sourceUrl,
    })
    .eq("id", pinId)
    .eq("owner_id", user.id)
    .select("id")
    .maybeSingle();

  if (updateError || !updatedPin) {
    return { error: "You do not have permission to edit this pin." };
  }

  await syncPinTags(supabase, pinId, tags, true);

  revalidatePath("/");
  revalidatePath(`/pin/${pinId}`);

  return { message: "Pin updated." };
}

export async function deletePinAction(pinId: string): Promise<void> {
  if (!hasSupabasePublicEnv() || !isValidUuid(pinId)) {
    redirect("/");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/pin/${pinId}`)}`);
  }

  const [{ data: pin }, { data: callerProfile }] = await Promise.all([
    supabase
      .from("pins")
      .select("id, owner_id, image_path")
      .eq("id", pinId)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("username, role")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  if (!pin) {
    redirect("/");
  }

  const isOwner = pin.owner_id === user.id;
  const isAdmin = callerProfile?.role === "admin";
  if (!isOwner && !isAdmin) {
    redirect(`/pin/${pinId}`);
  }

  const { data: ownerProfile } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", pin.owner_id)
    .maybeSingle();

  const { error: deleteError } = await supabase
    .from("pins")
    .delete()
    .eq("id", pinId);

  if (deleteError) {
    redirect(`/pin/${pinId}`);
  }

  const admin = createAdminClient();
  await admin.storage.from("pins-public").remove([pin.image_path as string]);

  revalidatePath("/");
  revalidatePath(`/pin/${pinId}`);
  if (ownerProfile?.username) {
    revalidatePath(`/${ownerProfile.username}`);
  }

  redirect(ownerProfile?.username ? `/${ownerProfile.username}` : "/");
}
