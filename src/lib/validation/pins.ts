import { z } from "zod";

export const MAX_PIN_BYTES = 10 * 1024 * 1024;
export const MAX_PIN_TAGS = 5;
export const MAX_UPLOADS_PER_HOUR = 20;

export const PIN_DECLARATIONS = ["human_made", "ai", "not_sure"] as const;
export type PinDeclaration = (typeof PIN_DECLARATIONS)[number];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STAGING_PATH_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export function validateStagingPathForUser(
  userId: string,
  stagingPath: string
): boolean {
  if (!isValidUuid(userId)) {
    return false;
  }
  if (!STAGING_PATH_REGEX.test(stagingPath)) {
    return false;
  }
  return stagingPath.toLowerCase().startsWith(`${userId.toLowerCase()}/`);
}

export function parseTagsInput(raw: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const segment of raw.split(",")) {
    const normalized = segment.trim().replace(/^#+/, "").trim().toLowerCase();
    if (!normalized || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    tags.push(normalized);
  }

  return tags;
}

export const tagSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Tag cannot be empty.")
  .max(40, "Each tag must be 40 characters or fewer.");

export const sourceUrlSchema = z
  .string()
  .trim()
  .max(2048, "Source link is too long.")
  .transform((value) => (value.length === 0 ? null : value))
  .refine(
    (value) => {
      if (value === null) return true;
      try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Source link must be a valid http:// or https:// URL." }
  );

export const pinEditSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required.")
    .max(100, "Title must be 100 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer."),
  sourceUrl: sourceUrlSchema,
  tags: z
    .array(tagSchema)
    .max(MAX_PIN_TAGS, `You can add up to ${MAX_PIN_TAGS} tags.`),
});

export const pinCreateSchema = pinEditSchema.extend({
  declaration: z.enum(PIN_DECLARATIONS, {
    error: "Please select how this image was made.",
  }),
  stagingPath: z.string().trim().min(1, "Please upload an image first."),
});

export const pinUploadUrlRequestSchema = z.object({
  fileSize: z
    .number()
    .int()
    .positive("Image file cannot be empty.")
    .max(MAX_PIN_BYTES, "Image must be 10 MB or smaller."),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"], {
    error: "Only JPEG, PNG, and WebP images are allowed.",
  }),
});
