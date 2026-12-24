import "server-only";

import exifr from "exifr";
import sharp, { type OutputInfo } from "sharp";
import {
  type AllowedImageMime,
  detectImageMimeFromBytes,
  mimeToExtension,
} from "@/lib/validation/auth";
import { MAX_PIN_BYTES } from "@/lib/validation/pins";
import {
  hasAiDigitalSourceType,
  hasAiDigitalSourceTypeInRawXmp,
} from "./status";

export interface ProcessedPinImage {
  buffer: Buffer;
  width: number;
  height: number;
  mimeType: AllowedImageMime;
  extension: string;
  hasAiMetadata: boolean;
}

export async function inspectAiMetadata(buffer: Buffer): Promise<boolean> {
  try {
    const parsed: unknown = await exifr.parse(buffer, {
      iptc: true,
      xmp: true,
      exif: true,
    });
    if (hasAiDigitalSourceType(parsed)) {
      return true;
    }
  } catch {
    // Malformed or partial metadata should not fail upload; fall through to raw XMP scan.
  }

  try {
    const rawXmp: unknown = await exifr.parse(buffer, {
      xmp: { parse: false },
    });
    if (typeof rawXmp === "string" && hasAiDigitalSourceTypeInRawXmp(rawXmp)) {
      return true;
    }
  } catch {
    // Ignore parse errors on images without XMP packets.
  }

  // Fallback scan for PNG iTXt / JPEG APP1 XMP packets that exifr skips on some encoders
  const latin1 = buffer.toString("latin1");
  return hasAiDigitalSourceTypeInRawXmp(latin1);
}

/**
 * Validates raw uploaded bytes by magic bytes, inspects IPTC/XMP AI metadata (HOM-7),
 * auto-orients, strips all EXIF/GPS location metadata (Section 8), and re-encodes.
 */
export async function processPinImage(
  rawBytes: Uint8Array
): Promise<ProcessedPinImage> {
  if (rawBytes.byteLength === 0) {
    throw new Error("Uploaded image file is empty.");
  }

  if (rawBytes.byteLength > MAX_PIN_BYTES) {
    throw new Error("Image must be 10 MB or smaller.");
  }

  const detectedMime = detectImageMimeFromBytes(rawBytes);
  if (!detectedMime) {
    throw new Error("File content is not a valid JPEG, PNG, or WebP image.");
  }

  const inputBuffer = Buffer.from(rawBytes);
  const hasAiMetadata = await inspectAiMetadata(inputBuffer);

  // Re-encode with sharp without .withMetadata()/.keepMetadata() so EXIF/GPS/IPTC are stripped.
  const pipeline = sharp(inputBuffer, {
    limitInputPixels: 50_000_000,
  }).rotate();

  let encoded: { data: Buffer; info: OutputInfo };
  switch (detectedMime) {
    case "image/jpeg":
      encoded = await pipeline
        .jpeg({ quality: 85, mozjpeg: true })
        .toBuffer({ resolveWithObject: true });
      break;
    case "image/png":
      encoded = await pipeline
        .png({ compressionLevel: 8 })
        .toBuffer({ resolveWithObject: true });
      break;
    case "image/webp":
      encoded = await pipeline
        .webp({ quality: 85 })
        .toBuffer({ resolveWithObject: true });
      break;
  }

  if (encoded.info.width <= 0 || encoded.info.height <= 0) {
    throw new Error("Could not read valid image dimensions.");
  }

  return {
    buffer: encoded.data,
    width: encoded.info.width,
    height: encoded.info.height,
    mimeType: detectedMime,
    extension: mimeToExtension(detectedMime),
    hasAiMetadata,
  };
}
