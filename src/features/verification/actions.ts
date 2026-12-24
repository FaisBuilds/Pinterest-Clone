"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import {
  detectImageMimeFromBytes,
  mimeToExtension,
} from "@/lib/validation/auth";
import { MAX_PIN_BYTES } from "@/lib/validation/pins";
import {
  HUMAN_ONLY_COOKIE_NAME,
  proofUploadUrlRequestSchema,
  validateProofPathForUserAndPin,
  verificationReviewSchema,
  verificationSubmitSchema,
} from "@/lib/validation/verification";
import type { VerificationActionState } from "./types";

export async function setHumanOnlyModeAction(
  enabled: boolean
): Promise<{ enabled: boolean; error?: string }> {
  const cookieStore = await cookies();
  cookieStore.set(HUMAN_ONLY_COOKIE_NAME, enabled ? "1" : "0", {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });

  if (hasSupabasePublicEnv()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { error } = await supabase
        .from("profiles")
        .update({ human_only: enabled })
        .eq("id", user.id);

      if (error) {
        return {
          enabled: !enabled,
          error: "Could not save Human-Only Mode preference.",
        };
      }
    }
  }

  revalidatePath("/", "layout");
  return { enabled };
}

export async function createProofUploadUrlAction(input: {
  pinId: string;
  fileSize: number;
  mimeType: string;
}): Promise<{ error?: string; path?: string; token?: string }> {
  if (!hasSupabasePublicEnv()) {
    return { error: "Supabase is not configured." };
  }

  const parsed = proofUploadUrlRequestSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid proof file." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in to request verification." };
  }

  const { data: pin } = await supabase
    .from("pins")
    .select("id, owner_id, status")
    .eq("id", parsed.data.pinId)
    .maybeSingle();

  if (!pin || pin.owner_id !== user.id) {
    return { error: "You can only submit proof for your own pin." };
  }

  if (pin.status !== "unverified") {
    return {
      error: "Only unverified pins can be submitted for human verification.",
    };
  }

  const { data: existingRequest } = await supabase
    .from("verification_requests")
    .select("id")
    .eq("pin_id", parsed.data.pinId)
    .maybeSingle();

  if (existingRequest) {
    return {
      error:
        "A verification request has already been submitted for this pin. Resubmission is not allowed.",
    };
  }

  const ext = mimeToExtension(parsed.data.mimeType);
  const proofPath = `${user.id}/${parsed.data.pinId}/${crypto.randomUUID()}.${ext}`;

  const { data, error } = await supabase.storage
    .from("proofs")
    .createSignedUploadUrl(proofPath);

  if (error || !data) {
    return { error: "Could not prepare proof upload. Please try again." };
  }

  return {
    path: data.path,
    token: data.token,
  };
}

export async function submitVerificationRequestAction(input: {
  pinId: string;
  proofPath: string;
  note: string;
}): Promise<VerificationActionState> {
  if (!hasSupabasePublicEnv()) {
    return { error: "Supabase is not configured." };
  }

  const parsed = verificationSubmitSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in to request verification." };
  }

  const { pinId, proofPath, note } = parsed.data;

  if (!validateProofPathForUserAndPin(user.id, pinId, proofPath)) {
    return { error: "Invalid proof image path." };
  }

  // Verify the uploaded proof file by content (magic bytes & size), not extension (Section 8)
  const { data: proofBlob, error: downloadError } = await supabase.storage
    .from("proofs")
    .download(proofPath);

  if (downloadError || !proofBlob) {
    return {
      error: "Could not verify uploaded proof file. Please try again.",
    };
  }

  const bytes = new Uint8Array(await proofBlob.arrayBuffer());
  if (
    bytes.byteLength === 0 ||
    bytes.byteLength > MAX_PIN_BYTES ||
    !detectImageMimeFromBytes(bytes)
  ) {
    await supabase.storage.from("proofs").remove([proofPath]);
    return {
      error: "Proof file must be a valid JPEG, PNG, or WebP image up to 10 MB.",
    };
  }

  // Uses authenticated client so RLS enforces pin ownership + status='unverified' + unique(pin_id)
  const { error: insertError } = await supabase
    .from("verification_requests")
    .insert({
      pin_id: pinId,
      proof_path: proofPath,
      note,
    });

  if (insertError) {
    await supabase.storage.from("proofs").remove([proofPath]);
    if (insertError.code === "23505") {
      return {
        error:
          "A verification request has already been submitted for this pin.",
      };
    }
    return {
      error:
        "Could not submit verification request. Only unverified pins owned by you can be submitted.",
    };
  }

  revalidatePath(`/pin/${pinId}`);
  revalidatePath("/admin/review");

  return {
    message: "Proof submitted for admin review.",
  };
}

export async function reviewVerificationRequestAction(input: {
  requestId: string;
  decision: "approved" | "rejected";
  reason?: string;
}): Promise<VerificationActionState> {
  if (!hasSupabasePublicEnv()) {
    return { error: "Supabase is not configured." };
  }

  const parsed = verificationReviewSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Invalid verification decision.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in as an admin." };
  }

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (callerProfile?.role !== "admin") {
    return { error: "Only admins can review verification requests." };
  }

  const admin = createAdminClient();
  const { data: updatedRequest, error: rpcError } = await admin.rpc(
    "review_verification_request",
    {
      p_request_id: parsed.data.requestId,
      p_decision: parsed.data.decision,
      p_reviewer_id: user.id,
      p_reason: parsed.data.decision === "rejected" ? parsed.data.reason : null,
    }
  );

  if (rpcError) {
    return { error: rpcError.message || "Could not complete review." };
  }

  const pinId = (updatedRequest as { pin_id?: string } | null)?.pin_id;

  revalidatePath("/admin/review");
  revalidatePath("/", "layout");
  if (pinId) {
    revalidatePath(`/pin/${pinId}`);
  }

  return {
    message:
      parsed.data.decision === "approved"
        ? "Pin approved and marked Verified human."
        : "Verification request rejected.",
  };
}
