"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import {
  detectImageMimeFromBytes,
  loginSchema,
  MAX_AVATAR_BYTES,
  mimeToExtension,
  profileUpdateSchema,
  sanitizeNextPath,
  signUpSchema,
} from "@/lib/validation/auth";
import type { AuthActionState } from "./types";

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function hasServiceRoleKey(): boolean {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Boolean(
    key &&
    key.trim().length > 0 &&
    key.trim() !== "your-supabase-service-role-key"
  );
}

export async function signUpAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = signUpSchema.safeParse({
    email: getStringField(formData, "email"),
    password: getStringField(formData, "password"),
    username: getStringField(formData, "username"),
    displayName: getStringField(formData, "displayName"),
    next: getStringField(formData, "next") || undefined,
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  if (!hasSupabasePublicEnv()) {
    return {
      error:
        "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.",
    };
  }

  const { email, password, username, displayName, next } = parsed.data;
  const supabase = await createClient();

  const { data: existingUsername } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();

  if (existingUsername) {
    return {
      error: "That username is already taken.",
      fieldErrors: { username: ["That username is already taken."] },
    };
  }

  const { data: authData, error: authError } = await supabase.auth.signUp({
    email,
    password,
  });

  if (authError || !authData.user) {
    return {
      error:
        authError?.message ?? "Unable to create account. Please try again.",
    };
  }

  const resolvedDisplayName = displayName || username;

  if (authData.session) {
    const { error: profileError } = await supabase.from("profiles").insert({
      id: authData.user.id,
      username,
      display_name: resolvedDisplayName,
    });

    if (profileError) {
      if (profileError.code === "23505") {
        return {
          error: "That username is already taken.",
          fieldErrors: { username: ["That username is already taken."] },
        };
      }
      return {
        error:
          "Account created, but we could not finish setting up your profile.",
      };
    }

    const destination = sanitizeNextPath(next, `/${username}`);
    revalidatePath("/");
    redirect(destination);
  }

  // Email confirmation is enabled: reserve the profile row via server-only admin client
  // when available so the user's chosen username is ready after confirming email.
  if (hasServiceRoleKey() && (authData.user.identities?.length ?? 0) > 0) {
    const admin = createAdminClient();
    await admin.from("profiles").upsert(
      {
        id: authData.user.id,
        username,
        display_name: resolvedDisplayName,
        role: "member",
      },
      { onConflict: "id", ignoreDuplicates: true }
    );
  }

  return {
    message:
      "Account created! Check your email to confirm your address, then log in.",
  };
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = loginSchema.safeParse({
    email: getStringField(formData, "email"),
    password: getStringField(formData, "password"),
    next: getStringField(formData, "next") || undefined,
  });

  if (!parsed.success) {
    return {
      error: "Please enter a valid email and password.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  if (!hasSupabasePublicEnv()) {
    return {
      error:
        "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.",
    };
  }

  const { email, password, next } = parsed.data;
  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return {
      error: "Invalid email or password.",
    };
  }

  const destination = sanitizeNextPath(next, "/");
  revalidatePath("/");
  redirect(destination);
}

export async function logoutAction(): Promise<void> {
  if (hasSupabasePublicEnv()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  revalidatePath("/");
  redirect("/");
}

export async function updateProfileAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!hasSupabasePublicEnv()) {
    return { error: "Supabase is not configured." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=%2Fsettings");
  }

  const parsed = profileUpdateSchema.safeParse({
    username: getStringField(formData, "username"),
    displayName: getStringField(formData, "displayName"),
    bio: getStringField(formData, "bio"),
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("username, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  let nextAvatarUrl: string | undefined;
  const avatarEntry = formData.get("avatar");

  if (avatarEntry instanceof File && avatarEntry.size > 0) {
    if (avatarEntry.size > MAX_AVATAR_BYTES) {
      return {
        error: "Avatar image must be 2 MB or smaller.",
        fieldErrors: { avatar: ["Avatar image must be 2 MB or smaller."] },
      };
    }

    const bytes = new Uint8Array(await avatarEntry.arrayBuffer());
    const detectedMime = detectImageMimeFromBytes(bytes);

    if (!detectedMime) {
      return {
        error: "Avatar must be a valid JPEG, PNG, or WebP image.",
        fieldErrors: {
          avatar: ["Avatar must be a valid JPEG, PNG, or WebP image."],
        },
      };
    }

    const extension = mimeToExtension(detectedMime);
    const storagePath = `${user.id}/avatar-${Date.now()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(storagePath, bytes, {
        contentType: detectedMime,
        upsert: false,
      });

    if (uploadError) {
      return {
        error: "Failed to upload avatar image. Please try again.",
      };
    }

    const { data: publicUrlData } = supabase.storage
      .from("avatars")
      .getPublicUrl(storagePath);
    nextAvatarUrl = publicUrlData.publicUrl;
  }

  const { username, displayName, bio } = parsed.data;
  const updatePayload: {
    username: string;
    display_name: string;
    bio: string;
    avatar_url?: string;
  } = {
    username,
    display_name: displayName,
    bio,
  };

  if (nextAvatarUrl !== undefined) {
    updatePayload.avatar_url = nextAvatarUrl;
  }

  const { error: writeError } = existingProfile
    ? await supabase.from("profiles").update(updatePayload).eq("id", user.id)
    : await supabase.from("profiles").insert({
        id: user.id,
        ...updatePayload,
      });

  if (writeError) {
    if (writeError.code === "23505") {
      return {
        error: "That username is already taken.",
        fieldErrors: { username: ["That username is already taken."] },
      };
    }
    return {
      error: "Could not save profile changes. Please try again.",
    };
  }

  revalidatePath("/");
  revalidatePath("/settings");
  if (existingProfile?.username) {
    revalidatePath(`/${existingProfile.username}`);
  }
  revalidatePath(`/${username}`);

  return {
    message: "Profile saved.",
  };
}
