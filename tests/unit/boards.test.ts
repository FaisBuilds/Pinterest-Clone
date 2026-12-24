import { describe, expect, it } from "vitest";
import {
  BOARD_SLUG_REGEX,
  boardCreateSchema,
  boardPinToggleSchema,
  boardUpdateSchema,
  pickUniqueSlug,
  slugifyBoardName,
} from "@/lib/validation/boards";

describe("slugifyBoardName and pickUniqueSlug", () => {
  it("normalizes accents, spaces, and punctuation into valid kebab-case slugs", () => {
    const slug = slugifyBoardName("  Café & Gouache Studies!! 2026 ");
    expect(slug).toBe("cafe-gouache-studies-2026");
    expect(BOARD_SLUG_REGEX.test(slug)).toBe(true);
  });

  it("falls back to 'board' when input has no ASCII alphanumeric characters", () => {
    const slug = slugifyBoardName("!!! --- 🎨");
    expect(slug).toBe("board");
    expect(BOARD_SLUG_REGEX.test(slug)).toBe(true);
  });

  it("picks unique numbered suffixes when a slug already exists for an owner", () => {
    const existing = new Set(["sketches", "sketches-2"]);
    expect(pickUniqueSlug("sketches", existing, "abc123")).toBe("sketches-3");
    expect(pickUniqueSlug("portraits", existing, "abc123")).toBe("portraits");
  });
});

describe("board Zod schemas", () => {
  it("validates boardCreateSchema and boardUpdateSchema", () => {
    const created = boardCreateSchema.safeParse({
      name: "  Watercolor Flora  ",
      isPrivate: true,
    });
    expect(created.success).toBe(true);
    if (created.success) {
      expect(created.data.name).toBe("Watercolor Flora");
      expect(created.data.isPrivate).toBe(true);
    }

    expect(boardCreateSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(
      boardUpdateSchema.safeParse({
        name: "a".repeat(81),
        isPrivate: false,
      }).success
    ).toBe(false);
  });

  it("validates boardPinToggleSchema UUIDs", () => {
    expect(
      boardPinToggleSchema.safeParse({
        boardId: "11111111-1111-4111-8111-111111111111",
        pinId: "22222222-2222-4222-8222-222222222222",
      }).success
    ).toBe(true);

    expect(
      boardPinToggleSchema.safeParse({
        boardId: "not-a-uuid",
        pinId: "22222222-2222-4222-8222-222222222222",
      }).success
    ).toBe(false);
  });
});
