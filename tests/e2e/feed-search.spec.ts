import crypto from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { loadSupabaseIntegrationEnv } from "../integration/env";

test.describe("M3 feed, masonry grid, pagination, and full-text search", () => {
  test("header search form navigates to /search?q= and renders empty state for unmatched queries", async ({
    page,
  }) => {
    await page.goto("/");
    const searchInput = page.getByRole("searchbox", { name: "Search pins" });
    await searchInput.fill("zzzunmatchedquery99999");
    await searchInput.press("Enter");

    await expect(page).toHaveURL(/\/search\?q=zzzunmatchedquery99999/);
    await expect(
      page.getByText('No pins matched "zzzunmatchedquery99999"')
    ).toBeVisible();
  });

  test("renders seeded pins in home masonry feed, searches title/description/tags, and paginates with cursor", async ({
    page,
    request,
  }) => {
    const env = loadSupabaseIntegrationEnv();
    test.skip(
      !env,
      "Live Supabase credentials not configured in .env.local or environment"
    );
    if (!env) return;

    const suffix = crypto.randomBytes(4).toString("hex");
    const email = `e2e-m3-${suffix}@example.com`;
    const password = `E2EPass!${suffix}99`;
    const username = `m3user_${suffix}`;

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
      throw new Error(`Failed to seed M3 user: ${createError?.message}`);
    }
    const userId = created.user.id;

    const { error: profileError } = await serviceClient
      .from("profiles")
      .insert({
        id: userId,
        username,
        display_name: "M3 Tester",
      });
    if (profileError) {
      await serviceClient.auth.admin.deleteUser(userId);
      throw new Error(`Failed to seed M3 profile: ${profileError.message}`);
    }

    const samplePng = await sharp({
      create: {
        width: 120,
        height: 150,
        channels: 3,
        background: { r: 160, g: 190, b: 170 },
      },
    })
      .png()
      .toBuffer();

    const imagePaths = [
      `${userId}/m3-pin-1-${suffix}.png`,
      `${userId}/m3-pin-2-${suffix}.png`,
      `${userId}/m3-pin-3-${suffix}.png`,
    ];

    try {
      for (const path of imagePaths) {
        const upload = await serviceClient.storage
          .from("pins-public")
          .upload(path, samplePng, { contentType: "image/png" });
        if (upload.error) {
          throw new Error(
            `Failed to upload test image: ${upload.error.message}`
          );
        }
      }

      const uniqueTitleToken = `terrarium${suffix}`;
      const uniqueDescToken = `calligraphy${suffix}`;
      const uniqueTagToken = `origami${suffix}`;

      const { data: insertedPins, error: insertError } = await serviceClient
        .from("pins")
        .insert([
          {
            owner_id: userId,
            image_path: imagePaths[0],
            width: 120,
            height: 150,
            title: `Glass ${uniqueTitleToken} study`,
            description: "Moss and fern sketches",
            declaration: "human_made",
            status: "human_verified",
          },
          {
            owner_id: userId,
            image_path: imagePaths[1],
            width: 120,
            height: 180,
            title: `Brush practice ${suffix}`,
            description: `Traditional ${uniqueDescToken} notes on rice paper`,
            declaration: "human_made",
            status: "unverified",
          },
          {
            owner_id: userId,
            image_path: imagePaths[2],
            width: 120,
            height: 120,
            title: `Paper crane ${suffix}`,
            description: "Folded geometric study",
            declaration: "human_made",
            status: "unverified",
          },
        ])
        .select("id, title");

      if (insertError || !insertedPins || insertedPins.length !== 3) {
        throw new Error(`Failed to seed M3 pins: ${insertError?.message}`);
      }

      const thirdPin = insertedPins.find((pin) =>
        pin.title.startsWith(`Paper crane ${suffix}`)
      );
      if (!thirdPin) {
        throw new Error("Could not locate third seeded pin");
      }

      // Attach unique tag to the third pin (triggers search_vector refresh)
      const { data: tagRow, error: tagError } = await serviceClient
        .from("tags")
        .insert({ name: uniqueTagToken })
        .select("id")
        .single();
      if (tagError || !tagRow) {
        throw new Error(`Failed to seed M3 tag: ${tagError?.message}`);
      }

      const { error: pinTagError } = await serviceClient
        .from("pin_tags")
        .insert({ pin_id: thirdPin.id, tag_id: tagRow.id });
      if (pinTagError) {
        throw new Error(`Failed to link M3 pin tag: ${pinTagError.message}`);
      }

      // 1. Verify home feed renders seeded pins in masonry grid
      await page.goto("/");
      await expect(page.getByTestId("pin-masonry-grid")).toBeVisible();
      await expect(
        page.getByText(`Glass ${uniqueTitleToken} study`)
      ).toBeVisible();

      // 2. Full-text search by title
      await page.goto(`/search?q=${uniqueTitleToken}`);
      await expect(
        page.getByText(`Glass ${uniqueTitleToken} study`)
      ).toBeVisible();
      await expect(page.getByText(`Paper crane ${suffix}`)).not.toBeVisible();

      // 3. Full-text search by description
      await page.goto(`/search?q=${uniqueDescToken}`);
      await expect(page.getByText(`Brush practice ${suffix}`)).toBeVisible();
      await expect(
        page.getByText(`Glass ${uniqueTitleToken} study`)
      ).not.toBeVisible();

      // 4. Full-text search by tag
      await page.goto(`/search?q=${uniqueTagToken}`);
      await expect(page.getByText(`Paper crane ${suffix}`)).toBeVisible();
      await expect(
        page.getByText(`Brush practice ${suffix}`)
      ).not.toBeVisible();

      // 5. Verify keyset cursor pagination on /api/feed returns non-overlapping pages
      const page1Res = await request.get("/api/feed?limit=2");
      expect(page1Res.ok()).toBe(true);
      const page1 = (await page1Res.json()) as {
        items: Array<{ id: string }>;
        nextCursor: string | null;
      };
      expect(page1.items).toHaveLength(2);
      expect(page1.nextCursor).not.toBeNull();

      const page2Res = await request.get(
        `/api/feed?limit=2&cursor=${encodeURIComponent(page1.nextCursor ?? "")}`
      );
      expect(page2Res.ok()).toBe(true);
      const page2 = (await page2Res.json()) as {
        items: Array<{ id: string }>;
        nextCursor: string | null;
      };
      expect(page2.items.length).toBeGreaterThanOrEqual(1);

      const page1Ids = new Set(page1.items.map((item) => item.id));
      for (const item of page2.items) {
        expect(page1Ids.has(item.id)).toBe(false);
      }
    } finally {
      await serviceClient.storage.from("pins-public").remove(imagePaths);
      await serviceClient.auth.admin.deleteUser(userId);
    }
  });
});
