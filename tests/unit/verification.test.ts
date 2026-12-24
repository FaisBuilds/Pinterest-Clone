import { describe, expect, it } from "vitest";
import {
  parseHumanOnlyCookie,
  proofUploadUrlRequestSchema,
  validateProofPathForUserAndPin,
  verificationReviewSchema,
  verificationSubmitSchema,
} from "@/lib/validation/verification";

describe("Human-Only Mode cookie parsing", () => {
  it("defaults to false and accepts 1 or true", () => {
    expect(parseHumanOnlyCookie(undefined)).toBe(false);
    expect(parseHumanOnlyCookie("0")).toBe(false);
    expect(parseHumanOnlyCookie("false")).toBe(false);
    expect(parseHumanOnlyCookie("1")).toBe(true);
    expect(parseHumanOnlyCookie("true")).toBe(true);
  });
});

describe("validateProofPathForUserAndPin", () => {
  const userId = "11111111-1111-4111-8111-111111111111";
  const otherUserId = "22222222-2222-4222-8222-222222222222";
  const pinId = "33333333-3333-4333-8333-333333333333";
  const otherPinId = "44444444-4444-4444-8444-444444444444";
  const fileId = "55555555-5555-4555-8555-555555555555";

  it("accepts strictly scoped <userId>/<pinId>/<uuid>.<ext> paths", () => {
    expect(
      validateProofPathForUserAndPin(
        userId,
        pinId,
        `${userId}/${pinId}/${fileId}.png`
      )
    ).toBe(true);
    expect(
      validateProofPathForUserAndPin(
        userId,
        pinId,
        `${userId}/${pinId}/${fileId}.webp`
      )
    ).toBe(true);
  });

  it("rejects cross-user, cross-pin, traversal, and non-image paths", () => {
    expect(
      validateProofPathForUserAndPin(
        userId,
        pinId,
        `${otherUserId}/${pinId}/${fileId}.png`
      )
    ).toBe(false);
    expect(
      validateProofPathForUserAndPin(
        userId,
        pinId,
        `${userId}/${otherPinId}/${fileId}.png`
      )
    ).toBe(false);
    expect(
      validateProofPathForUserAndPin(
        userId,
        pinId,
        `${userId}/${pinId}/../${fileId}.png`
      )
    ).toBe(false);
    expect(
      validateProofPathForUserAndPin(
        userId,
        pinId,
        `${userId}/${pinId}/${fileId}.svg`
      )
    ).toBe(false);
  });
});

describe("verification Zod schemas", () => {
  const validPinId = "33333333-3333-4333-8333-333333333333";
  const validRequestId = "44444444-4444-4444-8444-444444444444";

  it("validates proofUploadUrlRequestSchema", () => {
    expect(
      proofUploadUrlRequestSchema.safeParse({
        pinId: validPinId,
        fileSize: 1024,
        mimeType: "image/png",
      }).success
    ).toBe(true);

    expect(
      proofUploadUrlRequestSchema.safeParse({
        pinId: validPinId,
        fileSize: 11 * 1024 * 1024,
        mimeType: "image/png",
      }).success
    ).toBe(false);
  });

  it("validates verificationSubmitSchema", () => {
    expect(
      verificationSubmitSchema.safeParse({
        pinId: validPinId,
        proofPath: "some/path.png",
        note: "Work-in-progress photo",
      }).success
    ).toBe(true);

    expect(
      verificationSubmitSchema.safeParse({
        pinId: validPinId,
        proofPath: "some/path.png",
        note: "x".repeat(501),
      }).success
    ).toBe(false);
  });

  it("requires a non-empty reason when rejecting, but not when approving", () => {
    expect(
      verificationReviewSchema.safeParse({
        requestId: validRequestId,
        decision: "approved",
      }).success
    ).toBe(true);

    expect(
      verificationReviewSchema.safeParse({
        requestId: validRequestId,
        decision: "rejected",
        reason: "   ",
      }).success
    ).toBe(false);

    expect(
      verificationReviewSchema.safeParse({
        requestId: validRequestId,
        decision: "rejected",
        reason: "Proof image is too blurry to verify.",
      }).success
    ).toBe(true);
  });
});
