import crypto from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { loadSupabaseIntegrationEnv } from "../integration/env";

test.describe("M4 boards: create, rename, delete, save/remove pins, and privacy", () => {
  test("creates public & private boards, saves pin, renames, removes pin, enforces privacy, and deletes", async ({
    page,
    browser,
  }) => {
    const env = loadSupabaseIntegrationEnv();
    test.skip(
      !env,
      "Live Supabase credentials not configured in .env.local or environment"
    );
    if (!env) return;

    const suffix = crypto.randomBytes(4).toString("hex");
    const email = `e2e-m4-${suffix}@example.com`;
    const password = `E2EPass!${suffix}99`;
    const username = `m4user_${suffix}`;

    const serviceClient = createClient(env.url, env.serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: created, error: createError } =
      await serviceClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
    if (createError || !created.user) {
      throw new Error(`Failed to seed M4 user: ${createError?.message}`);
    }
    const userId = created.user.id;

    const { error: profileError } = await serviceClient
      .from("profiles")
      .insert({
        id: userId,
        username,
        display_name: "M4 Curator",
      });
    if (profileError) {
      await serviceClient.auth.admin.deleteUser(userId);
      throw new Error(`Failed to seed M4 profile: ${profileError.message}`);
    }

    const samplePng = await sharp({
      create: {
        width: 120,
        height: 150,
        channels: 3,
        background: { r: 130, g: 160, b: 200 },
      },
    })
      .png()
      .toBuffer();

    const pinImagePath = `${userId}/m4-pin-${suffix}.png`;

    try {
      const upload = await serviceClient.storage
        .from("pins-public")
        .upload(pinImagePath, samplePng, { contentType: "image/png" });
      if (upload.error) {
        throw new Error(
          `Failed to upload M4 pin image: ${upload.error.message}`
        );
      }

      const { data: seededPin, error: pinError } = await serviceClient
        .from("pins")
        .insert({
          owner_id: userId,
          image_path: pinImagePath,
          width: 120,
          height: 150,
          title: `M4 Studio Sketch ${suffix}`,
          description: "Reference for board test",
          declaration: "human_made",
          status: "human_verified",
        })
        .select("id")
        .single();
      if (pinError || !seededPin) {
        throw new Error(`Failed to seed M4 pin: ${pinError?.message}`);
      }
      const pinId = seededPin.id as string;

      // 1. Log in as Owner
      await page.goto(`/login?next=${encodeURIComponent(`/${username}`)}`);
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Log in" }).click();
      await expect(page).toHaveURL(new RegExp(`/${username}$`), {
        timeout: 15_000,
      });

      // 2. Create a Public board and a Private board from profile (BRD-1, BRD-3)
      const publicBoardName = `Public Refs ${suffix}`;
      const privateBoardName = `Secret Vault ${suffix}`;

      await page.getByRole("button", { name: "New board" }).click();
      await page.getByLabel("Board name").fill(publicBoardName);
      await page.getByRole("button", { name: "Create board" }).click();
      await expect(
        page.getByRole("link", { name: new RegExp(publicBoardName) })
      ).toBeVisible({
        timeout: 15_000,
      });

      await page.getByLabel("Board name").fill(privateBoardName);
      await page.getByLabel(/Make this board private/i).check();
      await page.getByRole("button", { name: "Create board" }).click();
      await expect(
        page.getByRole("link", { name: new RegExp(privateBoardName) })
      ).toBeVisible({
        timeout: 15_000,
      });

      // 3. Open the pin and save it to both boards (BRD-2), then reload and verify persistence
      await page.goto(`/pin/${pinId}`);
      await page.getByRole("button", { name: "Save" }).click();
      const savePanel = page.getByTestId("save-to-board-panel");
      await expect(savePanel).toBeVisible();

      const publicRow = savePanel.locator("li", { hasText: publicBoardName });
      await publicRow.getByRole("button", { name: "Save" }).click();
      await expect(
        publicRow.getByRole("button", { name: "Saved" })
      ).toBeVisible({
        timeout: 15_000,
      });

      const privateRow = savePanel.locator("li", { hasText: privateBoardName });
      await privateRow.getByRole("button", { name: "Save" }).click();
      await expect(
        privateRow.getByRole("button", { name: "Saved" })
      ).toBeVisible({ timeout: 15_000 });

      await page.reload();
      await expect(
        page.getByRole("button", { name: "Saved (2)" })
      ).toBeVisible();

      // 4. Open public board -> verify saved pin, rename board, remove pin (BRD-1, BRD-2)
      const publicSlug = `public-refs-${suffix}`;
      const renamedBoardName = `Renamed Refs ${suffix}`;
      const renamedSlug = `renamed-refs-${suffix}`;
      await page.goto(`/${username}/${publicSlug}`);
      await expect(
        page.getByRole("heading", { name: publicBoardName })
      ).toBeVisible();
      await expect(page.getByText(`M4 Studio Sketch ${suffix}`)).toBeVisible();

      await page.getByRole("button", { name: "Edit board" }).click();
      await page.getByLabel("Board name").fill(renamedBoardName);
      await page.getByRole("button", { name: "Save board changes" }).click();
      await expect(page).toHaveURL(new RegExp(`/${username}/${renamedSlug}$`), {
        timeout: 15_000,
      });
      await expect(
        page.getByRole("heading", { name: renamedBoardName })
      ).toBeVisible();

      // Remove saved pin from board
      await page.getByRole("button", { name: "Remove from board" }).click();
      await expect(page.getByTestId("board-empty-state")).toBeVisible({
        timeout: 15_000,
      });

      // 5. Verify Private board is visible to Owner AND hidden from an anonymous visitor (BRD-3)
      const privateSlug = `secret-vault-${suffix}`;
      await page.goto(`/${username}/${privateSlug}`);
      await expect(
        page.getByRole("heading", { name: privateBoardName })
      ).toBeVisible();
      await expect(page.getByText(`M4 Studio Sketch ${suffix}`)).toBeVisible();

      const visitorContext = await browser.newContext();
      const visitorPage = await visitorContext.newPage();
      try {
        await visitorPage.goto(`/${username}/${privateSlug}`);
        await expect(
          visitorPage.getByRole("heading", { name: "Page not found" })
        ).toBeVisible();

        await visitorPage.goto(`/${username}`);
        await expect(visitorPage.getByText(renamedBoardName)).toBeVisible();
        await expect(visitorPage.getByText(privateBoardName)).not.toBeVisible();
      } finally {
        await visitorContext.close();
      }

      // 6. Delete the private board as Owner (BRD-1)
      await page.getByRole("button", { name: "Delete board" }).click();
      await page.getByRole("button", { name: "Confirm delete" }).click();
      await expect(page).toHaveURL(new RegExp(`/${username}$`), {
        timeout: 15_000,
      });
      await expect(
        page.getByRole("link", { name: new RegExp(privateBoardName) })
      ).toHaveCount(0);
    } finally {
      await serviceClient.storage.from("pins-public").remove([pinImagePath]);
      await serviceClient.auth.admin.deleteUser(userId);
    }
  });
});
