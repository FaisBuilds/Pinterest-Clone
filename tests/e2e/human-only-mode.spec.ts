import crypto from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { loadSupabaseIntegrationEnv } from "../integration/env";

test.describe("M5 Human-Only Mode and verification workflow", () => {
  test("Human-Only Mode toggle defaults to off and persists via cookie for visitors", async ({
    page,
  }) => {
    await page.goto("/");
    const toggle = page.getByTestId("human-only-toggle");
    await expect(toggle).toHaveAttribute("aria-checked", "false");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("hom-active-banner")).toBeVisible();

    await page.reload();
    await expect(page.getByTestId("human-only-toggle")).toHaveAttribute(
      "aria-checked",
      "true"
    );
  });

  test("filters all HOM-4 surfaces in DB, shows HOM-5 direct link warning, and completes proof + admin approve/reject", async ({
    page,
    browser,
  }) => {
    test.setTimeout(60_000);
    const env = loadSupabaseIntegrationEnv();
    test.skip(
      !env,
      "Live Supabase credentials not configured in .env.local or environment"
    );
    if (!env) return;

    const suffix = crypto.randomBytes(4).toString("hex");
    const creatorEmail = `e2e-m5-creator-${suffix}@example.com`;
    const adminEmail = `e2e-m5-admin-${suffix}@example.com`;
    const password = `E2EPass!${suffix}99`;
    const creatorUsername = `m5creator_${suffix}`;
    const adminUsername = `m5admin_${suffix}`;

    const serviceClient = createClient(env.url, env.serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const [creatorAuth, adminAuth] = await Promise.all([
      serviceClient.auth.admin.createUser({
        email: creatorEmail,
        password,
        email_confirm: true,
      }),
      serviceClient.auth.admin.createUser({
        email: adminEmail,
        password,
        email_confirm: true,
      }),
    ]);

    if (
      creatorAuth.error ||
      !creatorAuth.data.user ||
      adminAuth.error ||
      !adminAuth.data.user
    ) {
      throw new Error("Failed to seed M5 test users");
    }

    const creatorId = creatorAuth.data.user.id;
    const adminId = adminAuth.data.user.id;

    const { error: profileSeedError } = await serviceClient
      .from("profiles")
      .insert([
        {
          id: creatorId,
          username: creatorUsername,
          display_name: "M5 Creator",
          role: "member",
        },
        {
          id: adminId,
          username: adminUsername,
          display_name: "M5 Admin",
          role: "admin",
        },
      ]);

    if (profileSeedError) {
      await serviceClient.auth.admin.deleteUser(creatorId);
      await serviceClient.auth.admin.deleteUser(adminId);
      throw new Error(
        `Failed to seed M5 profiles: ${profileSeedError.message}`
      );
    }

    const samplePng = await sharp({
      create: {
        width: 120,
        height: 150,
        channels: 3,
        background: { r: 190, g: 150, b: 170 },
      },
    })
      .png()
      .toBuffer();

    const imagePaths = [
      `${creatorId}/m5-verified-${suffix}.png`,
      `${creatorId}/m5-unverified-approve-${suffix}.png`,
      `${creatorId}/m5-unverified-reject-${suffix}.png`,
      `${creatorId}/m5-ai-${suffix}.png`,
    ];

    try {
      for (const path of imagePaths) {
        const res = await serviceClient.storage
          .from("pins-public")
          .upload(path, samplePng, { contentType: "image/png" });
        if (res.error) {
          throw new Error(
            `Failed to upload M5 pin image: ${res.error.message}`
          );
        }
      }

      const sharedTag = `homtest${suffix}`;
      const verifiedTitle = `Verified Ink ${suffix}`;
      const unverifiedApproveTitle = `Unverified Sketch Approve ${suffix}`;
      const unverifiedRejectTitle = `Unverified Sketch Reject ${suffix}`;
      const aiTitle = `AI Render ${suffix}`;

      const { data: pins, error: pinErr } = await serviceClient
        .from("pins")
        .insert([
          {
            owner_id: creatorId,
            image_path: imagePaths[0],
            width: 120,
            height: 150,
            title: verifiedTitle,
            description: `Study ${sharedTag}`,
            declaration: "human_made",
            status: "human_verified",
          },
          {
            owner_id: creatorId,
            image_path: imagePaths[1],
            width: 120,
            height: 150,
            title: unverifiedApproveTitle,
            description: `Study ${sharedTag}`,
            declaration: "human_made",
            status: "unverified",
          },
          {
            owner_id: creatorId,
            image_path: imagePaths[2],
            width: 120,
            height: 150,
            title: unverifiedRejectTitle,
            description: `Study ${sharedTag}`,
            declaration: "human_made",
            status: "unverified",
          },
          {
            owner_id: creatorId,
            image_path: imagePaths[3],
            width: 120,
            height: 150,
            title: aiTitle,
            description: `Study ${sharedTag}`,
            declaration: "ai",
            status: "ai",
          },
        ])
        .select("id, title");

      if (pinErr || !pins || pins.length !== 4) {
        throw new Error(`Failed to seed M5 pins: ${pinErr?.message}`);
      }

      const verifiedPin = pins.find((p) => p.title === verifiedTitle);
      const approvePin = pins.find((p) => p.title === unverifiedApproveTitle);
      const rejectPin = pins.find((p) => p.title === unverifiedRejectTitle);
      const aiPin = pins.find((p) => p.title === aiTitle);

      if (!verifiedPin || !approvePin || !rejectPin || !aiPin) {
        throw new Error("Missing seeded M5 pins");
      }

      // Attach shared tag to all 4 pins and save all 4 to a public board
      const { data: tagRow } = await serviceClient
        .from("tags")
        .insert({ name: sharedTag })
        .select("id")
        .single();

      if (tagRow) {
        await serviceClient.from("pin_tags").insert(
          pins.map((pin) => ({
            pin_id: pin.id,
            tag_id: tagRow.id,
          }))
        );
      }

      const boardSlug = `hom-board-${suffix}`;
      const { data: boardRow } = await serviceClient
        .from("boards")
        .insert({
          owner_id: creatorId,
          name: `HOM Board ${suffix}`,
          slug: boardSlug,
          is_private: false,
        })
        .select("id")
        .single();

      if (boardRow) {
        await serviceClient.from("board_pins").insert(
          pins.map((pin) => ({
            board_id: boardRow.id,
            pin_id: pin.id,
          }))
        );
      }

      // 1. Visitor turns Human-Only Mode ON -> verify ALL 5 HOM-4 surfaces + /api/feed
      await page.goto("/");
      await page.getByTestId("human-only-toggle").click();
      await expect(page.getByTestId("hom-active-banner")).toBeVisible();

      // Surface 1: Home feed
      await expect(page.getByText(verifiedTitle)).toBeVisible();
      await expect(page.getByText(unverifiedApproveTitle)).toHaveCount(0);
      await expect(page.getByText(aiTitle)).toHaveCount(0);

      // DB-level /api/feed check
      const apiRes = await page.request.get("/api/feed?limit=30");
      expect(apiRes.ok()).toBe(true);
      const apiFeed = (await apiRes.json()) as {
        items: Array<{ status: string }>;
      };
      for (const item of apiFeed.items) {
        expect(item.status).toBe("human_verified");
      }

      // Surface 2: Search
      await page.goto(`/search?q=${sharedTag}`);
      await expect(page.getByText(verifiedTitle)).toBeVisible();
      await expect(page.getByText(unverifiedApproveTitle)).toHaveCount(0);
      await expect(page.getByText(aiTitle)).toHaveCount(0);

      // Surface 3: Related pins on verified pin detail
      await page.goto(`/pin/${verifiedPin.id}`);
      await expect(
        page.getByRole("heading", { name: verifiedTitle })
      ).toBeVisible();
      await expect(page.getByText(unverifiedApproveTitle)).toHaveCount(0);
      await expect(page.getByText(aiTitle)).toHaveCount(0);

      // Surface 4: Board
      await page.goto(`/${creatorUsername}/${boardSlug}`);
      await expect(page.getByText(verifiedTitle)).toBeVisible();
      await expect(page.getByText(unverifiedApproveTitle)).toHaveCount(0);
      await expect(page.getByText(aiTitle)).toHaveCount(0);

      // Surface 5: Profile
      await page.goto(`/${creatorUsername}`);
      await expect(page.getByText(verifiedTitle)).toBeVisible();
      await expect(page.getByText(unverifiedApproveTitle)).toHaveCount(0);
      await expect(page.getByText(aiTitle)).toHaveCount(0);

      // HOM-5: Direct link to hidden AI pin shows warning + "View anyway" button
      await page.goto(`/pin/${aiPin.id}`);
      await expect(page.getByTestId("hom-hidden-pin-warning")).toBeVisible();
      await page.getByRole("link", { name: "View anyway" }).click();
      await expect(page.getByRole("heading", { name: aiTitle })).toBeVisible();
      await expect(
        page.locator("article").getByTestId("pin-status-badge")
      ).toHaveText("AI");

      // 2. Creator logs in, checks non-admin /admin/review denial, submits proof on both unverified pins
      await page.goto("/login");
      await page.getByLabel("Email").fill(creatorEmail);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Log in" }).click();
      await expect(page).toHaveURL(/\/$/, { timeout: 15_000 });

      // Non-admin denied on /admin/review
      await page.goto("/admin/review");
      await expect(page.getByTestId("admin-access-denied")).toBeVisible();

      // Submit proof for approvePin
      await page.goto(`/pin/${approvePin.id}?view=anyway`);
      await page.getByLabel(/Proof image/i).setInputFiles({
        name: "proof-1.png",
        mimeType: "image/png",
        buffer: samplePng,
      });
      await page
        .getByLabel(/Note for reviewer/i)
        .fill("Original sketchbook photo");
      await page
        .getByRole("button", { name: "Submit proof for review" })
        .click();
      await expect(page.getByTestId("verification-status-card")).toContainText(
        "Pending review",
        { timeout: 15_000 }
      );

      // Submit proof for rejectPin
      await page.goto(`/pin/${rejectPin.id}?view=anyway`);
      await page.getByLabel(/Proof image/i).setInputFiles({
        name: "proof-2.png",
        mimeType: "image/png",
        buffer: samplePng,
      });
      await page
        .getByRole("button", { name: "Submit proof for review" })
        .click();
      await expect(page.getByTestId("verification-status-card")).toContainText(
        "Pending review",
        { timeout: 15_000 }
      );

      // 3. Admin logs in, approves pin #1 and rejects pin #2 with reason
      const adminContext = await browser.newContext();
      const adminPage = await adminContext.newPage();
      try {
        await adminPage.goto("/login?next=%2Fadmin%2Freview");
        await adminPage.getByLabel("Email").fill(adminEmail);
        await adminPage.getByLabel("Password").fill(password);
        await adminPage.getByRole("button", { name: "Log in" }).click();
        await expect(adminPage).toHaveURL(/\/admin\/review$/, {
          timeout: 15_000,
        });

        const approveCard = adminPage.getByTestId(
          `admin-review-card-${approvePin.id}`
        );
        await expect(approveCard).toBeVisible({ timeout: 15_000 });
        await approveCard.getByRole("button", { name: "Approve" }).click();
        await expect(approveCard).toHaveCount(0, { timeout: 15_000 });

        const rejectCard = adminPage.getByTestId(
          `admin-review-card-${rejectPin.id}`
        );
        await expect(rejectCard).toBeVisible();
        await rejectCard.getByRole("button", { name: "Reject" }).click();
        await rejectCard
          .getByLabel(/Rejection reason/i)
          .fill("Proof image is too blurry to verify.");
        await rejectCard
          .getByRole("button", { name: "Confirm reject" })
          .click();
        await expect(rejectCard).toHaveCount(0, { timeout: 15_000 });
      } finally {
        await adminContext.close();
      }

      // 4. Verify approved pin now has "Verified human" badge and appears in Human-Only Mode
      await page.goto(`/pin/${approvePin.id}`);
      await expect(
        page.locator("article").getByTestId("pin-status-badge")
      ).toHaveText("Verified human");

      // Toggle creator's Human-Only Mode ON (saved to profile) and verify approved pin shows on /
      const creatorToggle = page.getByTestId("human-only-toggle");
      if ((await creatorToggle.getAttribute("aria-checked")) !== "true") {
        await creatorToggle.click();
        await expect(creatorToggle).toHaveAttribute("aria-checked", "true");
        await expect(creatorToggle).toBeEnabled({ timeout: 15_000 });
      }
      await page.goto("/");
      await expect(page.getByText(unverifiedApproveTitle)).toBeVisible();
      await expect(page.getByText(unverifiedRejectTitle)).toHaveCount(0);

      // Verify rejected pin shows rejection reason and NO resubmission form
      await page.goto(`/pin/${rejectPin.id}?view=anyway`);
      await expect(page.getByTestId("verification-status-card")).toContainText(
        "Proof image is too blurry to verify."
      );
      await expect(page.getByTestId("verification-request-form")).toHaveCount(
        0
      );
    } finally {
      await serviceClient.storage.from("pins-public").remove(imagePaths);
      for (const pinFolder of [creatorId]) {
        const { data: proofSubfolders } = await serviceClient.storage
          .from("proofs")
          .list(pinFolder);
        for (const sub of proofSubfolders ?? []) {
          const { data: files } = await serviceClient.storage
            .from("proofs")
            .list(`${pinFolder}/${sub.name}`);
          if (files && files.length > 0) {
            await serviceClient.storage
              .from("proofs")
              .remove(
                files.map((file) => `${pinFolder}/${sub.name}/${file.name}`)
              );
          }
        }
      }
      await serviceClient.auth.admin.deleteUser(creatorId);
      await serviceClient.auth.admin.deleteUser(adminId);
    }
  });
});
