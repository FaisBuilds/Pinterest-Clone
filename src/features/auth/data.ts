import { cookies } from "next/headers";
import { cache } from "react";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { usernameSchema } from "@/lib/validation/auth";
import type { Profile, ProfileBoardSummary, ProfilePinSummary } from "./types";

const PROFILE_COLUMNS =
  "id, username, display_name, avatar_url, bio, role, human_only, created_at, updated_at";

export interface AuthSessionUser {
  id: string;
  email: string | null;
}

export const getCurrentUser = cache(
  async (): Promise<AuthSessionUser | null> => {
    if (!hasSupabasePublicEnv()) {
      return null;
    }

    // Fast path for visitors without a Supabase session cookie
    const cookieStore = await cookies();
    const hasAuthCookie = cookieStore
      .getAll()
      .some(
        (cookie) =>
          cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token")
      );
    if (!hasAuthCookie) {
      return null;
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    if (error || !data?.claims?.sub) {
      return null;
    }

    const emailClaim = data.claims.email;
    return {
      id: data.claims.sub,
      email: typeof emailClaim === "string" ? emailClaim : null,
    };
  }
);

export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const user = await getCurrentUser();
  if (!user) {
    return null;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", user.id)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as Profile;
});

export async function getProfileByUsername(
  rawUsername: string
): Promise<Profile | null> {
  if (!hasSupabasePublicEnv()) {
    return null;
  }

  const parsed = usernameSchema.safeParse(rawUsername);
  if (!parsed.success) {
    return null;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("username", parsed.data)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as Profile;
}

export async function getProfileCreatedPins(
  ownerId: string,
  options: { humanOnly?: boolean } = {}
): Promise<ProfilePinSummary[]> {
  if (!hasSupabasePublicEnv()) {
    return [];
  }

  const supabase = await createClient();
  let query = supabase
    .from("pins")
    .select("id, image_path, width, height, title, status, created_at")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(60);

  if (options.humanOnly) {
    query = query.eq("status", "human_verified");
  }

  const { data, error } = await query;

  if (error || !data) {
    return [];
  }

  return data as ProfilePinSummary[];
}

export async function getProfileBoards(
  ownerId: string
): Promise<ProfileBoardSummary[]> {
  if (!hasSupabasePublicEnv()) {
    return [];
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("boards")
    .select("id, name, slug, is_private, created_at")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data as ProfileBoardSummary[];
}

export async function getPublicPinImageUrl(imagePath: string): Promise<string> {
  const supabase = await createClient();
  const { data } = supabase.storage.from("pins-public").getPublicUrl(imagePath);
  return data.publicUrl;
}
