import crypto from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { loadSupabaseIntegrationEnv } from "../integration/env";

function buildPngWithAiXmp(basePng: Buffer): Buffer {
  const xmpXml = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
    <x:xmpmeta xmlns:x="adobe:ns:meta/">
      <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
        <rdf:Description xmlns:iptcExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"
          iptcExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/>
      </rdf:RDF>
    </x:xmpmeta>
    <?xpacket end="w"?>`;

  const keyword = Buffer.from("XML:com.adobe.xmp\0", "latin1");
  const flagsAndLang = Buffer.from([0, 0, 0, 0]);
  const xmpBytes = Buffer.from(xmpXml, "utf8");
  const data = Buffer.concat([keyword, flagsAndLang, xmpBytes]);
  const type = Buffer.from("iTXt", "latin1");

  const crcInput = Buffer.concat([type, data]);
  let crc = 0xffffffff;
  for (const byte of crcInput) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  crc = (crc ^ 0xffffffff) >>> 0;

  const lengthBuf = Buffer.alloc(4);
  lengthBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc, 0);

  const iendOffset = basePng.lastIndexOf(Buffer.from("IEND", "latin1")) - 4;
  return Buffer.concat([
    basePng.subarray(0, iendOffset),
    lengthBuf,
    type,
    data,
    crcBuf,
    basePng.subarray(iendOffset),
  ]);
}

test.describe("M2 pins upload, detail, edit, and delete", () => {
  test("redirects visitors from /create to /login?next=%2Fcreate", async ({
    page,
  }) => {
    await page.goto("/create");
    await expect(page).toHaveURL(/\/login\?next=%2Fcreate/);
  });

  test("uploads AI-metadata image as AI even when declared human, uploads clean pin, edits, and deletes", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const env = loadSupabaseIntegrationEnv();
    test.skip(
      !env,
      "Live Supabase credentials not configured in .env.local or environment"
    );
    if (!env) return;

    const suffix = crypto.randomBytes(4).toString("hex");
    const email = `e2e-m2-${suffix}@example.com`;
    const password = `E2EPass!${suffix}99`;
    const username = `m2user_${suffix}`;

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
      throw new Error(`Failed to seed M2 E2E user: ${createError?.message}`);
    }
    const userId = created.user.id;

    const { error: profileError } = await serviceClient
      .from("profiles")
      .insert({
        id: userId,
        username,
        display_name: "M2 Creator",
      });
    if (profileError) {
      await serviceClient.auth.admin.deleteUser(userId);
      throw new Error(`Failed to seed M2 profile: ${profileError.message}`);
    }

    const cleanPng = await sharp({
      create: {
        width: 120,
        height: 160,
        channels: 3,
        background: { r: 200, g: 160, b: 120 },
      },
    })
      .png()
      .toBuffer();
    const aiTaggedPng = buildPngWithAiXmp(cleanPng);

    try {
      // Log in and return to /create
      await page.goto("/create");
      await expect(page).toHaveURL(/\/login\?next=%2Fcreate/);
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Log in" }).click();
      await expect(page).toHaveURL(/\/create$/, { timeout: 15_000 });

      // 1. Section 10 test: upload AI-metadata-tagged PNG declared "Human-made" -> status is "AI"
      await page.getByLabel(/Image \(JPEG, PNG, or WebP/i).setInputFiles({
        name: "ai-tagged.png",
        mimeType: "image/png",
        buffer: aiTaggedPng,
      });
      await page.getByLabel("Title").fill(`AI Tagged Study ${suffix}`);
      await page
        .getByLabel("Tags", { exact: false })
        .fill(`botanical, m2tag_${suffix}`);
      await page.getByLabel("Human-made").check();
      await page.getByRole("button", { name: "Publish pin" }).click();

      await expect(page).toHaveURL(/\/pin\/[0-9a-f-]+$/i, { timeout: 20_000 });
      await expect(
        page.getByRole("heading", { name: `AI Tagged Study ${suffix}` })
      ).toBeVisible();
      await expect(
        page.locator("article").getByTestId("pin-status-badge")
      ).toHaveText("AI");

      // 2. Upload a clean PNG declared "Human-made" with a shared tag -> status is unverified (no badge), related pin appears
      await page.goto("/create");
      await page.getByLabel(/Image \(JPEG, PNG, or WebP/i).setInputFiles({
        name: "clean-sketch.png",
        mimeType: "image/png",
        buffer: cleanPng,
      });
      await page.getByLabel("Title").fill(`Clean Sketch ${suffix}`);
      await page
        .getByLabel("Description", { exact: false })
        .fill("Graphite study on paper");
      await page
        .getByLabel("Source link", { exact: false })
        .fill("https://example.com/sketch");
      await page
        .getByLabel("Tags", { exact: false })
        .fill(`m2tag_${suffix}, graphite`);
      await page.getByLabel("Human-made").check();
      await page.getByRole("button", { name: "Publish pin" }).click();

      await expect(page).toHaveURL(/\/pin\/[0-9a-f-]+$/i, { timeout: 20_000 });
      const cleanPinUrl = page.url();
      await expect(
        page.getByRole("heading", { name: `Clean Sketch ${suffix}` })
      ).toBeVisible();
      await expect(page.getByText("#graphite")).toBeVisible();
      await expect(page.getByText(`AI Tagged Study ${suffix}`)).toBeVisible();

      // 3. Edit pin as owner (PIN-5) and verify persistence after reload
      await page.getByRole("button", { name: "Edit pin" }).click();
      await page
        .getByRole("textbox", { name: "Title" })
        .fill(`Edited Sketch ${suffix}`);
      await page.getByRole("button", { name: "Save pin changes" }).click();
      await expect(page.getByText("Pin updated.")).toBeVisible({
        timeout: 15_000,
      });
      await page.reload();
      await expect(
        page.getByRole("heading", { name: `Edited Sketch ${suffix}` })
      ).toBeVisible();

      // 4. Delete pin as owner (PIN-5)
      await page.getByRole("button", { name: "Delete pin" }).click();
      await page.getByRole("button", { name: "Confirm delete" }).click();
      await expect(page).toHaveURL(new RegExp(`/${username}$`), {
        timeout: 15_000,
      });

      await page.goto(cleanPinUrl);
      await expect(
        page.getByRole("heading", { name: "Page not found" })
      ).toBeVisible();
    } finally {
      const { data: publicFiles } = await serviceClient.storage
        .from("pins-public")
        .list(userId);
      if (publicFiles && publicFiles.length > 0) {
        await serviceClient.storage
          .from("pins-public")
          .remove(publicFiles.map((file) => `${userId}/${file.name}`));
      }
      const { data: stagingFiles } = await serviceClient.storage
        .from("pin-uploads")
        .list(userId);
      if (stagingFiles && stagingFiles.length > 0) {
        await serviceClient.storage
          .from("pin-uploads")
          .remove(stagingFiles.map((file) => `${userId}/${file.name}`));
      }
      await serviceClient.auth.admin.deleteUser(userId);
    }
  });
});
