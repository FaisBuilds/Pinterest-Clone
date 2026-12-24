import type { PinStatus } from "@/features/auth/types";
import type { PinDeclaration } from "@/lib/validation/pins";

/**
 * IPTC DigitalSourceType values that indicate generative AI per PRD Section 5.2 (HOM-7).
 */
const AI_DIGITAL_SOURCE_TYPES = new Set<string>([
  "trainedalgorithmicmedia",
  "compositewithtrainedalgorithmicmedia",
]);

function normalizeDigitalSourceToken(rawValue: string): string {
  const trimmed = rawValue.trim().toLowerCase();
  const lastSlash = trimmed.lastIndexOf("/");
  const token = lastSlash >= 0 ? trimmed.slice(lastSlash + 1) : trimmed;
  return token.replace(/[^a-z]/g, "");
}

function isAiDigitalSourceValue(value: unknown): boolean {
  if (typeof value === "string") {
    return AI_DIGITAL_SOURCE_TYPES.has(normalizeDigitalSourceToken(value));
  }
  if (Array.isArray(value)) {
    return value.some((item) => isAiDigitalSourceValue(item));
  }
  if (value && typeof value === "object") {
    return Object.values(value as Record<string, unknown>).some((nested) =>
      isAiDigitalSourceValue(nested)
    );
  }
  return false;
}

function normalizeMetadataKey(key: string): string {
  const colonIndex = key.lastIndexOf(":");
  const base = colonIndex >= 0 ? key.slice(colonIndex + 1) : key;
  return base.toLowerCase().replace(/[^a-z]/g, "");
}

/**
 * Inspects parsed EXIF/IPTC/XMP metadata for IPTC DigitalSourceType indicating AI (HOM-7).
 */
export function hasAiDigitalSourceType(metadata: unknown, depth = 0): boolean {
  if (!metadata || depth > 8) {
    return false;
  }

  if (typeof metadata === "string") {
    return hasAiDigitalSourceTypeInRawXmp(metadata);
  }

  if (Array.isArray(metadata)) {
    return metadata.some((item) => hasAiDigitalSourceType(item, depth + 1));
  }

  if (typeof metadata === "object") {
    for (const [key, value] of Object.entries(
      metadata as Record<string, unknown>
    )) {
      if (normalizeMetadataKey(key) === "digitalsourcetype") {
        if (isAiDigitalSourceValue(value)) {
          return true;
        }
      }
      if (hasAiDigitalSourceType(value, depth + 1)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Fallback matcher for raw XMP XML packets containing IPTC DigitalSourceType attributes or elements.
 */
export function hasAiDigitalSourceTypeInRawXmp(rawText: string): boolean {
  if (!/digitalsourcetype/i.test(rawText)) {
    return false;
  }
  return /(?:trainedalgorithmicmedia|compositewithtrainedalgorithmicmedia)/i.test(
    rawText
  );
}

/**
 * Determines the initial status of a newly uploaded pin (HOM-6, HOM-7, HOM-8).
 * A self-declaration of "human_made" never verifies a pin on its own.
 */
export function determineInitialPinStatus(
  declaration: PinDeclaration,
  hasAiMetadata: boolean
): PinStatus {
  if (declaration === "ai" || hasAiMetadata) {
    return "ai";
  }
  return "unverified";
}
