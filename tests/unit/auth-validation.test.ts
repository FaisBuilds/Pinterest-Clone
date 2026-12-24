import { describe, expect, it } from "vitest";
import {
  detectImageMimeFromBytes,
  isReservedUsername,
  loginSchema,
  mimeToExtension,
  profileUpdateSchema,
  RESERVED_USERNAMES,
  sanitizeNextPath,
  signUpSchema,
  usernameSchema,
} from "@/lib/validation/auth";

describe("usernameSchema and reserved routes", () => {
  it("accepts valid usernames and normalizes casing/whitespace", () => {
    const result = usernameSchema.safeParse("  Maya_Lin-01  ");
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toBe("maya_lin-01");
    }
  });

  it("rejects usernames that are too short, too long, or have invalid characters", () => {
    expect(usernameSchema.safeParse("ab").success).toBe(false);
    expect(usernameSchema.safeParse("_leading").success).toBe(false);
    expect(usernameSchema.safeParse("has spaces").success).toBe(false);
    expect(usernameSchema.safeParse("a".repeat(31)).success).toBe(false);
  });

  it("rejects every reserved route name", () => {
    for (const reserved of RESERVED_USERNAMES) {
      expect(isReservedUsername(reserved)).toBe(true);
      expect(isReservedUsername(reserved.toUpperCase())).toBe(true);
      expect(usernameSchema.safeParse(reserved).success).toBe(false);
    }
  });
});

describe("auth and profile Zod schemas", () => {
  it("validates signUpSchema", () => {
    const valid = signUpSchema.safeParse({
      email: "Student@Example.com ",
      password: "secure-password-123",
      username: "art_student",
      displayName: "Art Student",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.email).toBe("student@example.com");
      expect(valid.data.username).toBe("art_student");
    }

    const shortPass = signUpSchema.safeParse({
      email: "student@example.com",
      password: "short",
      username: "art_student",
    });
    expect(shortPass.success).toBe(false);
  });

  it("validates loginSchema", () => {
    expect(
      loginSchema.safeParse({ email: "a@b.com", password: "secret" }).success
    ).toBe(true);
    expect(
      loginSchema.safeParse({ email: "not-an-email", password: "secret" })
        .success
    ).toBe(false);
    expect(
      loginSchema.safeParse({ email: "a@b.com", password: "" }).success
    ).toBe(false);
  });

  it("enforces displayName and bio length limits in profileUpdateSchema", () => {
    expect(
      profileUpdateSchema.safeParse({
        username: "sketch_artist",
        displayName: "Sketch Artist",
        bio: "Collecting charcoal and watercolor references.",
      }).success
    ).toBe(true);

    expect(
      profileUpdateSchema.safeParse({
        username: "sketch_artist",
        displayName: "a".repeat(81),
        bio: "",
      }).success
    ).toBe(false);

    expect(
      profileUpdateSchema.safeParse({
        username: "sketch_artist",
        displayName: "Valid",
        bio: "b".repeat(301),
      }).success
    ).toBe(false);
  });
});

describe("sanitizeNextPath open-redirect defense", () => {
  it("allows safe internal relative paths with query strings", () => {
    expect(sanitizeNextPath("/settings")).toBe("/settings");
    expect(sanitizeNextPath("/search?q=charcoal")).toBe("/search?q=charcoal");
    expect(sanitizeNextPath("/maya_lin")).toBe("/maya_lin");
  });

  it("blocks protocol-relative, absolute external, and backslash URLs", () => {
    expect(sanitizeNextPath("//evil.com/phish")).toBe("/");
    expect(sanitizeNextPath("https://evil.com")).toBe("/");
    expect(sanitizeNextPath("http://evil.com/login")).toBe("/");
    expect(sanitizeNextPath("/\\evil.com")).toBe("/");
    expect(sanitizeNextPath("javascript:alert(1)")).toBe("/");
    expect(sanitizeNextPath(undefined, "/fallback")).toBe("/fallback");
  });
});

describe("detectImageMimeFromBytes magic-byte verification", () => {
  it("detects valid JPEG, PNG, and WebP headers", () => {
    const jpeg = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0,
    ]);
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
    ]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ]);

    expect(detectImageMimeFromBytes(jpeg)).toBe("image/jpeg");
    expect(detectImageMimeFromBytes(png)).toBe("image/png");
    expect(detectImageMimeFromBytes(webp)).toBe("image/webp");
    expect(mimeToExtension("image/jpeg")).toBe("jpg");
    expect(mimeToExtension("image/png")).toBe("png");
    expect(mimeToExtension("image/webp")).toBe("webp");
  });

  it("rejects spoofed text/SVG/HTML files and short buffers", () => {
    const svg = new TextEncoder().encode(
      "<svg><script>alert(1)</script></svg>"
    );
    expect(detectImageMimeFromBytes(svg)).toBeNull();
    expect(detectImageMimeFromBytes(new Uint8Array([0xff, 0xd8]))).toBeNull();
  });
});
