import { z } from "zod";
import { isValidUuid } from "./pins";

export const MAX_BOARD_NAME_LENGTH = 80;
export const BOARD_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugifyBoardName(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");

  return slug || "board";
}

export function pickUniqueSlug(
  baseSlug: string,
  existingSlugs: ReadonlySet<string>,
  fallbackSuffix: string
): string {
  if (!existingSlugs.has(baseSlug)) {
    return baseSlug;
  }

  for (let i = 2; i <= 50; i++) {
    const candidate = `${baseSlug}-${i}`;
    if (!existingSlugs.has(candidate)) {
      return candidate;
    }
  }

  return `${baseSlug}-${fallbackSuffix}`;
}

export const boardNameSchema = z
  .string()
  .trim()
  .min(1, "Board name is required.")
  .max(
    MAX_BOARD_NAME_LENGTH,
    `Board name must be ${MAX_BOARD_NAME_LENGTH} characters or fewer.`
  );

export const boardCreateSchema = z.object({
  name: boardNameSchema,
  isPrivate: z.boolean().default(false),
});

export const boardUpdateSchema = z.object({
  name: boardNameSchema,
  isPrivate: z.boolean(),
});

export const boardPinToggleSchema = z.object({
  boardId: z.string().refine(isValidUuid, "Invalid board identifier."),
  pinId: z.string().refine(isValidUuid, "Invalid pin identifier."),
});
