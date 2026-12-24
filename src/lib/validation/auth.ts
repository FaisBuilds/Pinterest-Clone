import { z } from "zod";

export const RESERVED_USERNAMES = [
  "admin",
  "login",
  "signup",
  "create",
  "pin",
  "search",
  "settings",
  "api",
  "auth",
] as const;

const RESERVED_USERNAME_SET = new Set<string>(RESERVED_USERNAMES);

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export type AllowedImageMime = "image/jpeg" | "image/png" | "image/webp";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9][a-z0-9_-]{2,29}$/,
    "Username must be 3–30 characters, start with a letter or number, and contain only lowercase letters, numbers, underscores, or hyphens."
  )
  .refine(
    (value) => !RESERVED_USERNAME_SET.has(value),
    "This username is reserved. Please choose another."
  );

export const signUpSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address.")),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be 128 characters or fewer."),
  username: usernameSchema,
  displayName: z
    .string()
    .trim()
    .max(80, "Display name must be 80 characters or fewer.")
    .optional()
    .default(""),
  next: z.string().optional(),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address.")),
  password: z.string().min(1, "Password is required."),
  next: z.string().optional(),
});

export const profileUpdateSchema = z.object({
  username: usernameSchema,
  displayName: z
    .string()
    .trim()
    .max(80, "Display name must be 80 characters or fewer."),
  bio: z.string().trim().max(300, "Bio must be 300 characters or fewer."),
});

export function isReservedUsername(username: string): boolean {
  return RESERVED_USERNAME_SET.has(username.trim().toLowerCase());
}

/**
 * Ensures post-auth redirect targets are strictly same-origin relative paths,
 * preventing open redirects such as `//evil.com`, `/\evil.com`, or `https://evil.com`.
 */
export function sanitizeNextPath(
  next: string | null | undefined,
  fallback = "/"
): string {
  if (!next) {
    return fallback;
  }

  const trimmed = next.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Inspects file magic bytes to verify actual image format rather than trusting
 * client-supplied MIME types or file extensions (PRD Section 8).
 */
export function detectImageMimeFromBytes(
  bytes: Uint8Array
): AllowedImageMime | null {
  if (bytes.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export function mimeToExtension(mime: AllowedImageMime): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
  }
}
