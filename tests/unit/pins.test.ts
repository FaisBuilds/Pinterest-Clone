// @vitest-environment node
import exifr from "exifr";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import {
  determineInitialPinStatus,
  hasAiDigitalSourceType,
  hasAiDigitalSourceTypeInRawXmp,
} from "@/features/pins/status";
import {
  parseTagsInput,
  pinCreateSchema,
  pinEditSchema,
  validateStagingPathForUser,
} from "@/lib/validation/pins";

vi.mock("server-only", () => ({}));

async function loadImageProcessor() {
  return import("@/features/pins/image");
}

function buildPngWithXmpChunk(basePng: Buffer, xmpXml: string): Buffer {
  // Insert an uncompressed PNG iTXt chunk containing XMP metadata before IEND
  const keyword = Buffer.from("XML:com.adobe.xmp\0", "latin1");
  const flagsAndLang = Buffer.from([0, 0, 0, 0]); // compressionFlag=0, method=0, lang="", translated=""
  const xmpBytes = Buffer.from(xmpXml, "utf8");
  const data = Buffer.concat([keyword, flagsAndLang, xmpBytes]);
  const type = Buffer.from("iTXt", "latin1");

  const crcInput = Buffer.concat([type, data]);
  let crc = 0xffffffff;
  for (const byte of crcInput) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  crc = (crc ^ 0xffffffff) >>> 0;

  const lengthBuf = Buffer.alloc(4);
  lengthBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc, 0);

  const iendOffset = basePng.lastIndexOf(Buffer.from("IEND", "latin1")) - 4;
  return Buffer.concat([
    basePng.subarray(0, iendOffset),
    lengthBuf,
    type,
    data,
    crcBuf,
    basePng.subarray(iendOffset),
  ]);
}

describe("Human-Only Mode initial status rules (HOM-6, HOM-7, HOM-8)", () => {
  it("marks pin as ai when declared ai regardless of metadata", () => {
    expect(determineInitialPinStatus("ai", false)).toBe("ai");
    expect(determineInitialPinStatus("ai", true)).toBe("ai");
  });

  it("marks pin as ai when metadata indicates AI even if declared human_made (Section 10)", () => {
    expect(determineInitialPinStatus("human_made", true)).toBe("ai");
    expect(determineInitialPinStatus("not_sure", true)).toBe("ai");
  });

  it("never verifies a pin from self-declaration alone (HOM-8)", () => {
    expect(determineInitialPinStatus("human_made", false)).toBe("unverified");
    expect(determineInitialPinStatus("not_sure", false)).toBe("unverified");
  });
});

describe("IPTC DigitalSourceType AI metadata detection (HOM-7)", () => {
  it("detects short codes and full IPTC URIs for trained algorithmic media", () => {
    expect(
      hasAiDigitalSourceType({
        DigitalSourceType: "trainedAlgorithmicMedia",
      })
    ).toBe(true);

    expect(
      hasAiDigitalSourceType({
        "iptcExt:DigitalSourceType":
          "http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia",
      })
    ).toBe(true);
  });

  it("returns false for human camera capture or missing metadata", () => {
    expect(
      hasAiDigitalSourceType({
        DigitalSourceType:
          "http://cv.iptc.org/newscodes/digitalsourcetype/digitalCapture",
      })
    ).toBe(false);
    expect(hasAiDigitalSourceType(null)).toBe(false);
    expect(hasAiDigitalSourceType({})).toBe(false);
  });

  it("matches raw XMP packets containing DigitalSourceType", () => {
    const xmp = `<x:xmpmeta><rdf:Description iptcExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/></x:xmpmeta>`;
    expect(hasAiDigitalSourceTypeInRawXmp(xmp)).toBe(true);
    expect(
      hasAiDigitalSourceTypeInRawXmp("<rdf:Description dc:title='Sketch'/>")
    ).toBe(false);
  });
});

describe("pin validation and staging path guards", () => {
  it("parses, normalizes, and deduplicates comma-separated tags", () => {
    expect(parseTagsInput(" #Watercolor, Sketch, watercolor , , ink ")).toEqual(
      ["watercolor", "sketch", "ink"]
    );
  });

  it("validates pinCreateSchema and pinEditSchema constraints", () => {
    const validCreate = pinCreateSchema.safeParse({
      title: "Charcoal Portrait",
      description: "Drawn from life",
      sourceUrl: "https://example.com/study",
      tags: ["charcoal", "portrait"],
      declaration: "human_made",
      stagingPath:
        "11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.png",
    });
    expect(validCreate.success).toBe(true);

    // Reject more than 5 tags
    const tooManyTags = pinEditSchema.safeParse({
      title: "Too many tags",
      description: "",
      sourceUrl: "",
      tags: ["one", "two", "three", "four", "five", "six"],
    });
    expect(tooManyTags.success).toBe(false);

    // Reject javascript: source URL
    const badUrl = pinEditSchema.safeParse({
      title: "Bad link",
      description: "",
      sourceUrl: "javascript:alert(1)",
      tags: [],
    });
    expect(badUrl.success).toBe(false);
  });

  it("validates stagingPath strictly belongs to the calling user", () => {
    const aliceId = "11111111-1111-4111-8111-111111111111";
    const bobId = "22222222-2222-4222-8222-222222222222";
    const fileId = "33333333-3333-4333-8333-333333333333";

    expect(
      validateStagingPathForUser(aliceId, `${aliceId}/${fileId}.png`)
    ).toBe(true);
    expect(validateStagingPathForUser(aliceId, `${bobId}/${fileId}.png`)).toBe(
      false
    );
    expect(
      validateStagingPathForUser(
        aliceId,
        `${aliceId}/../${bobId}/${fileId}.png`
      )
    ).toBe(false);
  });
});

describe("processPinImage (exifr + sharp integration)", () => {
  it("detects IPTC DigitalSourceType AI metadata in a real PNG and strips metadata on output", async () => {
    const { processPinImage } = await loadImageProcessor();

    const basePng = await sharp({
      create: {
        width: 40,
        height: 60,
        channels: 3,
        background: { r: 220, g: 180, b: 140 },
      },
    })
      .png()
      .toBuffer();

    const aiXmp = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
      <x:xmpmeta xmlns:x="adobe:ns:meta/">
        <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
          <rdf:Description xmlns:iptcExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"
            iptcExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/>
        </rdf:RDF>
      </x:xmpmeta>
      <?xpacket end="w"?>`;

    const taggedPng = buildPngWithXmpChunk(basePng, aiXmp);
    const result = await processPinImage(taggedPng);

    expect(result.hasAiMetadata).toBe(true);
    expect(result.mimeType).toBe("image/png");
    expect(result.width).toBe(40);
    expect(result.height).toBe(60);

    // Confirm metadata is stripped from the re-encoded public output
    expect(result.buffer.toString("latin1")).not.toContain("DigitalSourceType");
  });

  it("strips EXIF/GPS metadata from a JPEG when re-encoding", async () => {
    const { processPinImage } = await loadImageProcessor();

    const jpegWithExif = await sharp({
      create: {
        width: 64,
        height: 48,
        channels: 3,
        background: { r: 100, g: 140, b: 180 },
      },
    })
      .jpeg()
      .withExif({
        IFD0: {
          Make: "TestCamera",
          ImageDescription: "Private GPS location photo",
        },
        IFD3: {
          GPSLatitudeRef: "N",
          GPSLongitudeRef: "E",
        },
      })
      .toBuffer();

    const beforeExif = await exifr.parse(jpegWithExif, { exif: true });
    expect(beforeExif?.Make).toBe("TestCamera");

    const processed = await processPinImage(jpegWithExif);
    expect(processed.hasAiMetadata).toBe(false);
    expect(processed.mimeType).toBe("image/jpeg");
    expect(processed.width).toBe(64);
    expect(processed.height).toBe(48);

    const afterExif = await exifr.parse(processed.buffer, { exif: true });
    expect(afterExif?.Make).toBeUndefined();
    expect(afterExif?.GPSLatitudeRef).toBeUndefined();
  });

  it("rejects spoofed non-image bytes claiming to be an image", async () => {
    const { processPinImage } = await loadImageProcessor();
    const fakeBytes = new TextEncoder().encode("<html>not an image</html>");
    await expect(processPinImage(fakeBytes)).rejects.toThrow(
      /not a valid JPEG, PNG, or WebP/i
    );
  });
});
