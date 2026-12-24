import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/validation/pins";
import type {
  AdminPendingVerificationItem,
  PinVerificationRequest,
} from "./types";

export async function getVerificationRequestForPin(
  pinId: string
): Promise<PinVerificationRequest | null> {
  if (!hasSupabasePublicEnv() || !isValidUuid(pinId)) {
    return null;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("verification_requests")
    .select(
      "id, pin_id, proof_path, note, state, reviewer_id, reason, created_at, reviewed_at"
    )
    .eq("pin_id", pinId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as PinVerificationRequest;
}

export async function getPendingVerificationRequests(): Promise<
  AdminPendingVerificationItem[]
> {
  if (!hasSupabasePublicEnv()) {
    return [];
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (callerProfile?.role !== "admin") {
    return [];
  }

  const { data: requestRows, error: reqError } = await supabase
    .from("verification_requests")
    .select("id, pin_id, proof_path, note, created_at")
    .eq("state", "pending")
    .order("created_at", { ascending: true });

  if (reqError || !requestRows || requestRows.length === 0) {
    return [];
  }

  const typedRequests = requestRows as Array<{
    id: string;
    pin_id: string;
    proof_path: string;
    note: string;
    created_at: string;
  }>;

  const pinIds = typedRequests.map((req) => req.pin_id);
  const { data: pinRows } = await supabase
    .from("pins")
    .select("id, owner_id, title, image_path, width, height")
    .in("id", pinIds);

  const typedPins = (pinRows ?? []) as Array<{
    id: string;
    owner_id: string;
    title: string;
    image_path: string;
    width: number;
    height: number;
  }>;

  const pinById = new Map(typedPins.map((pin) => [pin.id, pin]));
  const ownerIds = Array.from(new Set(typedPins.map((pin) => pin.owner_id)));

  const { data: profileRows } = await supabase
    .from("profiles")
    .select("id, username, display_name")
    .in("id", ownerIds);

  const creatorById = new Map(
    (
      (profileRows ?? []) as Array<{
        id: string;
        username: string;
        display_name: string;
      }>
    ).map((profile) => [profile.id, profile])
  );

  const admin = createAdminClient();
  const items: AdminPendingVerificationItem[] = [];

  for (const req of typedRequests) {
    const pin = pinById.get(req.pin_id);
    if (!pin) continue;
    const creator = creatorById.get(pin.owner_id);
    if (!creator) continue;

    const [{ data: signedProof }, { data: pinPublicUrl }] = await Promise.all([
      admin.storage.from("proofs").createSignedUrl(req.proof_path, 300),
      Promise.resolve(
        supabase.storage.from("pins-public").getPublicUrl(pin.image_path)
      ),
    ]);

    items.push({
      id: req.id,
      pin_id: req.pin_id,
      proof_path: req.proof_path,
      proofSignedUrl: signedProof?.signedUrl ?? null,
      note: req.note,
      created_at: req.created_at,
      pin: {
        id: pin.id,
        title: pin.title,
        imageUrl: pinPublicUrl.publicUrl,
        width: pin.width,
        height: pin.height,
        owner_id: pin.owner_id,
      },
      creator: {
        username: creator.username,
        display_name: creator.display_name,
      },
    });
  }

  return items;
}
