import { io } from "next/cache";
import { cookies } from "next/headers";
import { cache } from "react";
import { getCurrentProfile } from "@/features/auth/data";
import {
  HUMAN_ONLY_COOKIE_NAME,
  parseHumanOnlyCookie,
} from "@/lib/validation/verification";

/**
 * Resolves the active Human-Only Mode setting (HOM-1 & HOM-2):
 * - Signed-in members: persisted in `profiles.human_only`
 * - Visitors: persisted in the `human_only` cookie
 * - Default: false (off)
 */
export const getHumanOnlyMode = cache(async (): Promise<boolean> => {
  await io();
  const cookieStore = await cookies();
  const profile = await getCurrentProfile();

  if (profile) {
    return profile.human_only;
  }

  return parseHumanOnlyCookie(cookieStore.get(HUMAN_ONLY_COOKIE_NAME)?.value);
});
