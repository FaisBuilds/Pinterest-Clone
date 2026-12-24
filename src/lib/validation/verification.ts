import { z } from "zod";
import { isValidUuid, MAX_PIN_BYTES } from "./pins";

export const HUMAN_ONLY_COOKIE_NAME = "human_only";
export const MAX_VERIFICATION_NOTE_LENGTH = 500;
export const MAX_REJECTION_REASON_LENGTH = 500;

export const HUMAN_ONLY_LIMITATION_TEXT =
  'This system cannot prove that an image is human-made. Metadata can be removed and proof can be faked. "Verified human" means an admin reviewed the submitted evidence.';

const PROOF_PATH_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

export function parseHumanOnlyCookie(value: string | undefined): boolean {
  return value === "1" || value === "true";
}

export function validateProofPathForUserAndPin(
  userId: string,
  pinId: string,
  proofPath: string
): boolean {
  if (!isValidUuid(userId) || !isValidUuid(pinId)) {
    return false;
  }
  if (!PROOF_PATH_REGEX.test(proofPath)) {
    return false;
  }
  return proofPath
    .toLowerCase()
    .startsWith(`${userId.toLowerCase()}/${pinId.toLowerCase()}/`);
}

export const proofUploadUrlRequestSchema = z.object({
  pinId: z.string().refine(isValidUuid, "Invalid pin identifier."),
  fileSize: z
    .number()
    .int()
    .positive("Proof image cannot be empty.")
    .max(MAX_PIN_BYTES, "Proof image must be 10 MB or smaller."),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"], {
    error: "Only JPEG, PNG, and WebP proof images are allowed.",
  }),
});

export const verificationSubmitSchema = z.object({
  pinId: z.string().refine(isValidUuid, "Invalid pin identifier."),
  proofPath: z.string().trim().min(1, "Proof image is required."),
  note: z
    .string()
    .trim()
    .max(
      MAX_VERIFICATION_NOTE_LENGTH,
      `Note must be ${MAX_VERIFICATION_NOTE_LENGTH} characters or fewer.`
    )
    .default(""),
});

export const verificationReviewSchema = z
  .object({
    requestId: z.string().refine(isValidUuid, "Invalid request identifier."),
    decision: z.enum(["approved", "rejected"]),
    reason: z
      .string()
      .trim()
      .max(
        MAX_REJECTION_REASON_LENGTH,
        `Reason must be ${MAX_REJECTION_REASON_LENGTH} characters or fewer.`
      )
      .optional()
      .default(""),
  })
  .refine(
    (data) => data.decision !== "rejected" || data.reason.trim().length > 0,
    {
      message: "A reason is required when rejecting a verification request.",
      path: ["reason"],
    }
  );
