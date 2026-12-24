// @vitest-environment node
import crypto from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadSupabaseIntegrationEnv } from "./env";

const env = loadSupabaseIntegrationEnv();
const requireIntegration = process.env.REQUIRE_SUPABASE_INTEGRATION === "true";

// Minimal valid 1x1 PNG image (67 bytes) for storage upload tests
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6p8AAAAASUVORK5CYII=",
  "base64"
);

function createAuthedSupabaseClient(
  url: string,
  anonKey: string
): SupabaseClient {
  return createClient(url, anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

describe("Supabase RLS, column privileges, triggers, and Storage security", () => {
  if (!env) {
    if (requireIntegration) {
      it("requires live Supabase credentials when REQUIRE_SUPABASE_INTEGRATION=true", () => {
        throw new Error(
          "Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY. Copy .env.example to .env.local, fill in your test Supabase credentials, apply supabase/migrations/*, and re-run `pnpm run test:integration`."
        );
      });
    } else {
      it.skip("skipped because live Supabase credentials are not configured in .env.local or env", () => {
        // Run `pnpm run test:integration` once Supabase credentials are configured.
      });
    }
    return;
  }

  const runSuffix = crypto.randomBytes(4).toString("hex");
  const password = `TestPass!${runSuffix}99`;

  const serviceClient = createClient(env.url, env.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const anonClient = createAuthedSupabaseClient(env.url, env.anonKey);
  const aliceClient = createAuthedSupabaseClient(env.url, env.anonKey);
  const bobClient = createAuthedSupabaseClient(env.url, env.anonKey);
  const adminClient = createAuthedSupabaseClient(env.url, env.anonKey);
  const attackerClient = createAuthedSupabaseClient(env.url, env.anonKey);

  const createdUserIds: string[] = [];
  const uploadedProofPaths: string[] = [];
  const uploadedStagingPaths: string[] = [];

  let aliceId = "";
  let bobId = "";
  let adminId = "";
  let attackerId = "";
  let alicePinId = "";
  let alicePrivateBoardId = "";
  let alicePublicBoardId = "";
  let aliceVerificationRequestId = "";
  let aliceProofPath = "";
  let aliceStagingPath = "";

  async function createAuthUser(
    label: string,
    client: SupabaseClient
  ): Promise<string> {
    const email = `rls-${label}-${runSuffix}@example.com`;
    const { data, error } = await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) {
      throw new Error(`Failed to create ${label} user: ${error?.message}`);
    }
    createdUserIds.push(data.user.id);

    const signIn = await client.auth.signInWithPassword({ email, password });
    if (signIn.error) {
      throw new Error(`Failed to sign in ${label}: ${signIn.error.message}`);
    }

    return data.user.id;
  }

  beforeAll(async () => {
    aliceId = await createAuthUser("alice", aliceClient);
    bobId = await createAuthUser("bob", bobClient);
    adminId = await createAuthUser("admin", adminClient);
    attackerId = await createAuthUser("attacker", attackerClient);

    // Create profiles for alice, bob, and admin (attacker deliberately has no profile yet
    // so we can test role escalation on INSERT).
    const { error: profileSeedError } = await serviceClient
      .from("profiles")
      .insert([
        {
          id: aliceId,
          username: `alice_${runSuffix}`,
          display_name: "Alice",
          role: "member",
        },
        {
          id: bobId,
          username: `bob_${runSuffix}`,
          display_name: "Bob",
          role: "member",
        },
        {
          id: adminId,
          username: `admin_${runSuffix}`,
          display_name: "Admin",
          role: "admin",
        },
      ]);
    if (profileSeedError) {
      throw new Error(`Failed to seed profiles: ${profileSeedError.message}`);
    }

    // Create an unverified pin owned by Alice
    const { data: pinData, error: pinError } = await aliceClient
      .from("pins")
      .insert({
        owner_id: aliceId,
        image_path: `${aliceId}/sample-pin.png`,
        width: 800,
        height: 1000,
        title: "Original Charcoal Study",
        description: "Hand-drawn study on cotton paper",
        declaration: "human_made",
      })
      .select("id, status")
      .single();

    if (pinError || !pinData) {
      throw new Error(`Failed to create Alice's pin: ${pinError?.message}`);
    }
    alicePinId = pinData.id;

    // Create one private board and one public board owned by Alice, saving her pin to both
    const { data: privateBoard, error: privateBoardError } = await aliceClient
      .from("boards")
      .insert({
        owner_id: aliceId,
        name: "Secret References",
        slug: `secret-refs-${runSuffix}`,
        is_private: true,
      })
      .select("id")
      .single();

    if (privateBoardError || !privateBoard) {
      throw new Error(
        `Failed to create private board: ${privateBoardError?.message}`
      );
    }
    alicePrivateBoardId = privateBoard.id;

    const { data: publicBoard, error: publicBoardError } = await aliceClient
      .from("boards")
      .insert({
        owner_id: aliceId,
        name: "Public Gallery",
        slug: `public-gallery-${runSuffix}`,
        is_private: false,
      })
      .select("id")
      .single();

    if (publicBoardError || !publicBoard) {
      throw new Error(
        `Failed to create public board: ${publicBoardError?.message}`
      );
    }
    alicePublicBoardId = publicBoard.id;

    const { error: savePinsError } = await aliceClient
      .from("board_pins")
      .insert([
        { board_id: alicePrivateBoardId, pin_id: alicePinId },
        { board_id: alicePublicBoardId, pin_id: alicePinId },
      ]);
    if (savePinsError) {
      throw new Error(
        `Failed to save pins to boards: ${savePinsError.message}`
      );
    }

    // Upload a private proof file and staging upload for Alice
    aliceProofPath = `${aliceId}/${alicePinId}/proof.png`;
    const proofUpload = await aliceClient.storage
      .from("proofs")
      .upload(aliceProofPath, TINY_PNG, { contentType: "image/png" });
    if (proofUpload.error) {
      throw new Error(
        `Failed to upload Alice's proof file: ${proofUpload.error.message}`
      );
    }
    uploadedProofPaths.push(aliceProofPath);

    aliceStagingPath = `${aliceId}/raw-upload-${runSuffix}.png`;
    const stagingUpload = await aliceClient.storage
      .from("pin-uploads")
      .upload(aliceStagingPath, TINY_PNG, { contentType: "image/png" });
    if (stagingUpload.error) {
      throw new Error(
        `Failed to upload Alice's staging file: ${stagingUpload.error.message}`
      );
    }
    uploadedStagingPaths.push(aliceStagingPath);

    // Submit a legitimate verification request for Alice's unverified pin
    const { data: reqData, error: reqError } = await aliceClient
      .from("verification_requests")
      .insert({
        pin_id: alicePinId,
        proof_path: aliceProofPath,
        note: "Work-in-progress photo from my sketchbook",
      })
      .select("id, state")
      .single();

    if (reqError || !reqData) {
      throw new Error(
        `Failed to create verification request: ${reqError?.message}`
      );
    }
    aliceVerificationRequestId = reqData.id;
  }, 60_000);

  afterAll(async () => {
    if (uploadedProofPaths.length > 0) {
      await serviceClient.storage.from("proofs").remove(uploadedProofPaths);
    }
    if (uploadedStagingPaths.length > 0) {
      await serviceClient.storage
        .from("pin-uploads")
        .remove(uploadedStagingPaths);
    }
    for (const userId of createdUserIds) {
      await serviceClient.auth.admin.deleteUser(userId);
    }
  }, 60_000);

  describe("profiles.role protection", () => {
    it("rejects setting role='admin' on profile INSERT", async () => {
      const { error } = await attackerClient.from("profiles").insert({
        id: attackerId,
        username: `attacker_${runSuffix}`,
        display_name: "Attacker",
        role: "admin",
      });

      expect(error).not.toBeNull();

      const { data: persisted } = await serviceClient
        .from("profiles")
        .select("id, role")
        .eq("id", attackerId)
        .maybeSingle();
      expect(persisted).toBeNull();
    });

    it("rejects escalating role='admin' on profile UPDATE", async () => {
      const { error } = await bobClient
        .from("profiles")
        .update({ role: "admin" })
        .eq("id", bobId);

      expect(error).not.toBeNull();

      const { data: bobProfile } = await serviceClient
        .from("profiles")
        .select("role")
        .eq("id", bobId)
        .single();
      expect(bobProfile?.role).toBe("member");
    });

    it("prevents updating another user's profile", async () => {
      const { data } = await bobClient
        .from("profiles")
        .update({ display_name: "Hacked Alice" })
        .eq("id", aliceId)
        .select("id");

      expect(data ?? []).toHaveLength(0);

      const { data: aliceProfile } = await serviceClient
        .from("profiles")
        .select("display_name")
        .eq("id", aliceId)
        .single();
      expect(aliceProfile?.display_name).toBe("Alice");
    });
  });

  describe("pins.status and HOM-10 image_path protection", () => {
    it("rejects setting status='human_verified' on pin INSERT", async () => {
      const { error } = await aliceClient.from("pins").insert({
        owner_id: aliceId,
        image_path: `${aliceId}/forged.png`,
        width: 500,
        height: 500,
        title: "Forged Verified Pin",
        declaration: "human_made",
        status: "human_verified",
      });

      expect(error).not.toBeNull();
    });

    it("forces status='ai' when a member declares declaration='ai' without passing status", async () => {
      const { data, error } = await aliceClient
        .from("pins")
        .insert({
          owner_id: aliceId,
          image_path: `${aliceId}/declared-ai.png`,
          width: 500,
          height: 500,
          title: "Declared AI Artwork",
          declaration: "ai",
        })
        .select("id, status")
        .single();

      expect(error).toBeNull();
      expect(data?.status).toBe("ai");
    });

    it("rejects modifying pins.status on UPDATE even by the pin owner", async () => {
      const { error } = await aliceClient
        .from("pins")
        .update({ status: "human_verified" })
        .eq("id", alicePinId);

      expect(error).not.toBeNull();

      const { data: pin } = await serviceClient
        .from("pins")
        .select("status")
        .eq("id", alicePinId)
        .single();
      expect(pin?.status).toBe("unverified");
    });

    it("rejects replacing pins.image_path on UPDATE (HOM-10)", async () => {
      const { error } = await aliceClient
        .from("pins")
        .update({ image_path: `${aliceId}/swapped-ai-image.png` })
        .eq("id", alicePinId);

      expect(error).not.toBeNull();
    });

    it("allows the owner to update title and description while keeping status unchanged", async () => {
      const { data, error } = await aliceClient
        .from("pins")
        .update({ title: "Updated Charcoal Study" })
        .eq("id", alicePinId)
        .select("title, status")
        .single();

      expect(error).toBeNull();
      expect(data?.title).toBe("Updated Charcoal Study");
      expect(data?.status).toBe("unverified");
    });
  });

  describe("private boards isolation (BRD-3)", () => {
    it("hides Alice's private board from Bob and anon, while allowing Alice to read it", async () => {
      const [bobRes, anonRes, aliceRes] = await Promise.all([
        bobClient.from("boards").select("id").eq("id", alicePrivateBoardId),
        anonClient.from("boards").select("id").eq("id", alicePrivateBoardId),
        aliceClient
          .from("boards")
          .select("id, is_private")
          .eq("id", alicePrivateBoardId),
      ]);

      expect(bobRes.error).toBeNull();
      expect(bobRes.data).toEqual([]);

      expect(anonRes.error).toBeNull();
      expect(anonRes.data).toEqual([]);

      expect(aliceRes.error).toBeNull();
      expect(aliceRes.data).toHaveLength(1);
      expect(aliceRes.data?.[0]?.is_private).toBe(true);
    });

    it("hides saved pins inside Alice's private board from Bob and anon", async () => {
      const [bobRes, anonRes, bobPublicRes] = await Promise.all([
        bobClient
          .from("board_pins")
          .select("pin_id")
          .eq("board_id", alicePrivateBoardId),
        anonClient
          .from("board_pins")
          .select("pin_id")
          .eq("board_id", alicePrivateBoardId),
        bobClient
          .from("board_pins")
          .select("pin_id")
          .eq("board_id", alicePublicBoardId),
      ]);

      expect(bobRes.error).toBeNull();
      expect(bobRes.data).toEqual([]);

      expect(anonRes.error).toBeNull();
      expect(anonRes.data).toEqual([]);

      // Public board pins remain visible to Bob
      expect(bobPublicRes.error).toBeNull();
      expect(bobPublicRes.data).toHaveLength(1);
    });

    it("prevents Bob from modifying or saving into Alice's private board", async () => {
      const { data: updated } = await bobClient
        .from("boards")
        .update({ is_private: false })
        .eq("id", alicePrivateBoardId)
        .select("id");
      expect(updated ?? []).toHaveLength(0);

      const { error: insertPinErr } = await bobClient
        .from("board_pins")
        .insert({ board_id: alicePrivateBoardId, pin_id: alicePinId });
      expect(insertPinErr).not.toBeNull();
    });
  });

  describe("verification_requests & private proof files protection", () => {
    it("prevents Bob and anon from reading Alice's verification request row", async () => {
      const [bobRes, anonRes, aliceRes, adminRes] = await Promise.all([
        bobClient
          .from("verification_requests")
          .select("id, proof_path")
          .eq("id", aliceVerificationRequestId),
        anonClient
          .from("verification_requests")
          .select("id, proof_path")
          .eq("id", aliceVerificationRequestId),
        aliceClient
          .from("verification_requests")
          .select("id, state")
          .eq("id", aliceVerificationRequestId),
        adminClient
          .from("verification_requests")
          .select("id, state")
          .eq("id", aliceVerificationRequestId),
      ]);

      expect(bobRes.data ?? []).toHaveLength(0);
      expect(anonRes.error).not.toBeNull();
      expect(aliceRes.data).toHaveLength(1);
      expect(adminRes.data).toHaveLength(1);
    });

    it("prevents Bob and anon from downloading or signing Alice's proof file", async () => {
      const [bobDownload, bobSigned, anonDownload, bobUploadSpoof] =
        await Promise.all([
          bobClient.storage.from("proofs").download(aliceProofPath),
          bobClient.storage.from("proofs").createSignedUrl(aliceProofPath, 60),
          anonClient.storage.from("proofs").download(aliceProofPath),
          bobClient.storage
            .from("proofs")
            .upload(`${aliceId}/${alicePinId}/spoof.png`, TINY_PNG, {
              contentType: "image/png",
            }),
        ]);

      expect(bobDownload.error).not.toBeNull();
      expect(bobSigned.error).not.toBeNull();
      expect(anonDownload.error).not.toBeNull();
      expect(bobUploadSpoof.error).not.toBeNull();

      // Also verify direct unauthenticated public URL access fails
      const publicProofUrl = `${env.url}/storage/v1/object/public/proofs/${aliceProofPath}`;
      const rawResponse = await fetch(publicProofUrl);
      expect(rawResponse.ok).toBe(false);
    });

    it("prevents Bob from downloading Alice's private staging file in pin-uploads", async () => {
      const { error } = await bobClient.storage
        .from("pin-uploads")
        .download(aliceStagingPath);

      expect(error).not.toBeNull();
    });

    it("allows Alice (owner) and Admin to download Alice's proof file", async () => {
      const [aliceDownload, adminDownload] = await Promise.all([
        aliceClient.storage.from("proofs").download(aliceProofPath),
        adminClient.storage.from("proofs").download(aliceProofPath),
      ]);

      expect(aliceDownload.error).toBeNull();
      expect(aliceDownload.data?.size).toBeGreaterThan(0);

      expect(adminDownload.error).toBeNull();
      expect(adminDownload.data?.size).toBeGreaterThan(0);
    });

    it("rejects resubmission, direct state tampering, and non-admin review RPC", async () => {
      // Duplicate verification request for the same pin (no resubmission)
      const { error: resubmitError } = await aliceClient
        .from("verification_requests")
        .insert({
          pin_id: alicePinId,
          proof_path: aliceProofPath,
          note: "Second attempt",
        });
      expect(resubmitError).not.toBeNull();

      // Direct UPDATE on verification_requests by member
      const { error: directUpdateError } = await aliceClient
        .from("verification_requests")
        .update({ state: "approved" })
        .eq("id", aliceVerificationRequestId);
      expect(directUpdateError).not.toBeNull();

      // Non-admin calling review_verification_request RPC directly
      const { error: nonAdminRpcError } = await bobClient.rpc(
        "review_verification_request",
        {
          p_request_id: aliceVerificationRequestId,
          p_decision: "approved",
          p_reviewer_id: bobId,
          p_reason: null,
        }
      );
      expect(nonAdminRpcError).not.toBeNull();

      // Even via service_role, passing a non-admin reviewer ID is rejected
      const { error: nonAdminReviewerError } = await serviceClient.rpc(
        "review_verification_request",
        {
          p_request_id: aliceVerificationRequestId,
          p_decision: "approved",
          p_reviewer_id: bobId,
          p_reason: null,
        }
      );
      expect(nonAdminReviewerError).not.toBeNull();
    });

    it("allows trusted server code with an Admin reviewer to approve a verification request", async () => {
      const { error: approveError } = await serviceClient.rpc(
        "review_verification_request",
        {
          p_request_id: aliceVerificationRequestId,
          p_decision: "approved",
          p_reviewer_id: adminId,
          p_reason: null,
        }
      );

      expect(approveError).toBeNull();

      const { data: pin } = await serviceClient
        .from("pins")
        .select("status")
        .eq("id", alicePinId)
        .single();
      expect(pin?.status).toBe("human_verified");
    });
  });
});
