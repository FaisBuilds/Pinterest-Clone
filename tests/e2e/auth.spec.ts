import crypto from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadSupabaseIntegrationEnv } from "../integration/env";

const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6p8AAAAASUVORK5CYII=",
  "base64"
);

test.describe("M1 authentication and basic profiles", () => {
  test("redirects visitors from /settings to /login?next=%2Fsettings (AUTH-2)", async ({
    page,
  }) => {
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/login\?next=%2Fsettings/);
    await expect(
      page.getByText("Log in to Pinboard", { exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Sign up" }).last()
    ).toHaveAttribute("href", "/signup?next=%2Fsettings");
  });

  test("rejects reserved username on /signup via server Zod validation", async ({
    page,
  }) => {
    await page.goto("/signup");
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Username").fill("admin");
    await page.getByLabel("Password").fill("valid-password-123");
    await page.getByRole("button", { name: "Sign up" }).click();

    await expect(
      page.getByText("This username is reserved. Please choose another.")
    ).toBeVisible();
  });

  test("shows not-found page for unknown profile routes", async ({ page }) => {
    await page.goto("/nonexistent_profile_xyz_999");
    await expect(
      page.getByRole("heading", { name: "Page not found" })
    ).toBeVisible();
  });

  test("full auth, redirect-back, profile edit, avatar upload, and logout flow", async ({
    page,
  }) => {
    const env = loadSupabaseIntegrationEnv();
    test.skip(
      !env,
      "Live Supabase credentials not configured in .env.local or environment"
    );

    if (!env) return;

    const suffix = crypto.randomBytes(4).toString("hex");
    const email = `e2e-m1-${suffix}@example.com`;
    const password = `E2EPass!${suffix}99`;
    const initialUsername = `m1user_${suffix}`;
    const updatedDisplayName = `Maya E2E ${suffix}`;
    const updatedBio = "Collecting hand-drawn charcoal studies.";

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
      throw new Error(`Failed to seed E2E user: ${createError?.message}`);
    }

    const userId = created.user.id;
    const { error: profileError } = await serviceClient
      .from("profiles")
      .insert({
        id: userId,
        username: initialUsername,
        display_name: "Initial Name",
      });
    if (profileError) {
      await serviceClient.auth.admin.deleteUser(userId);
      throw new Error(`Failed to seed E2E profile: ${profileError.message}`);
    }

    try {
      // 1. Protected route redirects to /login?next=%2Fsettings (AUTH-2)
      await page.goto("/settings");
      await expect(page).toHaveURL(/\/login\?next=%2Fsettings/);

      // 2. Log in and return directly to /settings (AUTH-1, AUTH-2)
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Log in" }).click();
      await expect(page).toHaveURL(/\/settings$/, { timeout: 15_000 });

      // 3. Edit display name, bio, and upload avatar PNG (AUTH-3)
      await page.getByLabel("Display name").fill(updatedDisplayName);
      await page.getByLabel("Bio").fill(updatedBio);
      await page.getByLabel("Avatar image").setInputFiles({
        name: "avatar.png",
        mimeType: "image/png",
        buffer: TINY_PNG,
      });
      await page.getByRole("button", { name: "Save changes" }).click();
      await expect(page.getByText("Profile saved.")).toBeVisible({
        timeout: 15_000,
      });

      // 4. Reload /settings and verify persistence
      await page.reload();
      await expect(page.getByLabel("Display name")).toHaveValue(
        updatedDisplayName
      );
      await expect(page.getByLabel("Bio")).toHaveValue(updatedBio);

      // 5. Visit public profile page /[username] (AUTH-4)
      await page.goto(`/${initialUsername}`);
      await expect(
        page.getByRole("heading", { name: updatedDisplayName })
      ).toBeVisible();
      await expect(
        page.getByRole("main").getByText(`@${initialUsername}`)
      ).toBeVisible();
      await expect(page.getByText(updatedBio)).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Created pins" })
      ).toBeVisible();
      await expect(page.getByRole("heading", { name: "Boards" })).toBeVisible();

      // 6. Log out and verify /settings redirects again (AUTH-1, AUTH-2)
      await page.getByRole("button", { name: "Log out" }).click();
      await expect(page).toHaveURL(/\/$/, { timeout: 15_000 });
      await page.goto("/settings");
      await expect(page).toHaveURL(/\/login\?next=%2Fsettings/);
    } finally {
      const { data: avatarFiles } = await serviceClient.storage
        .from("avatars")
        .list(userId);
      if (avatarFiles && avatarFiles.length > 0) {
        await serviceClient.storage
          .from("avatars")
          .remove(avatarFiles.map((file) => `${userId}/${file.name}`));
      }
      await serviceClient.auth.admin.deleteUser(userId);
    }
  });
});
