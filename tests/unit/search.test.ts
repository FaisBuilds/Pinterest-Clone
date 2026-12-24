import { describe, expect, it } from "vitest";
import {
  decodeFeedCursor,
  encodeFeedCursor,
  FEED_PAGE_SIZE,
  feedRequestSchema,
  getMasonryColumnCount,
  resolveFeedCategory,
  sanitizeIlikePattern,
  searchRequestSchema,
} from "@/lib/validation/search";

describe("feed cursor encoding and validation", () => {
  it("round-trips a valid (createdAt, id) cursor", () => {
    const cursor = {
      createdAt: "2026-12-23T14:20:00.123456+00:00",
      id: "11111111-1111-4111-8111-111111111111",
    };

    const encoded = encodeFeedCursor(cursor);
    expect(decodeFeedCursor(encoded)).toEqual(cursor);
  });

  it("rejects malformed, injected, or non-UUID cursors", () => {
    expect(decodeFeedCursor(null)).toBeNull();
    expect(decodeFeedCursor("")).toBeNull();
    expect(decodeFeedCursor("not-valid-base64-json")).toBeNull();

    const badTimestamp = Buffer.from(
      JSON.stringify({
        createdAt: '2026-12-23"),id.neq.0',
        id: "11111111-1111-4111-8111-111111111111",
      })
    ).toString("base64url");
    expect(decodeFeedCursor(badTimestamp)).toBeNull();

    const badId = Buffer.from(
      JSON.stringify({
        createdAt: "2026-12-23T14:20:00Z",
        id: "not-a-uuid",
      })
    ).toString("base64url");
    expect(decodeFeedCursor(badId)).toBeNull();
  });
});

describe("feed and search request schemas", () => {
  it("defaults limit to 30 pins per page and caps above 30", () => {
    const parsed = feedRequestSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.limit).toBe(FEED_PAGE_SIZE);
      expect(FEED_PAGE_SIZE).toBe(30);
    }

    expect(feedRequestSchema.safeParse({ limit: 31 }).success).toBe(false);
    expect(feedRequestSchema.safeParse({ limit: 0 }).success).toBe(false);
  });

  it("trims search queries and rejects overly long queries", () => {
    const valid = searchRequestSchema.safeParse({ q: "  watercolor study  " });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.q).toBe("watercolor study");
    }

    expect(searchRequestSchema.safeParse({ q: "a".repeat(121) }).success).toBe(
      false
    );
  });
});

describe("responsive masonry column counts (FEED-1)", () => {
  it("uses 2 columns on mobile (360px) and scales up to 6 columns on wide desktop", () => {
    expect(getMasonryColumnCount(360)).toBe(2);
    expect(getMasonryColumnCount(600)).toBe(2);
    expect(getMasonryColumnCount(700)).toBe(3);
    expect(getMasonryColumnCount(960)).toBe(4);
    expect(getMasonryColumnCount(1280)).toBe(5);
    expect(getMasonryColumnCount(1500)).toBe(6);
  });
});

describe("feed category resolution and search sanitization", () => {
  it("resolves known categories and defaults unknown or empty inputs to All", () => {
    expect(resolveFeedCategory(undefined).slug).toBe("all");
    expect(resolveFeedCategory("  INTERIOR ").slug).toBe("interior");
    expect(resolveFeedCategory(["food", "travel"]).slug).toBe("food");
    expect(resolveFeedCategory("pets").slug).toBe("pets");
    expect(resolveFeedCategory("unknown-topic").slug).toBe("all");
  });

  it("sanitizes PostgREST filter delimiters and wildcards for ilike fallback", () => {
    expect(sanitizeIlikePattern("  leather bag ")).toBe("leather bag");
    expect(sanitizeIlikePattern("cat%),id.neq.0")).toBe("cat id.neq.0");
    expect(sanitizeIlikePattern("___%%%")).toBe("");
  });
});
