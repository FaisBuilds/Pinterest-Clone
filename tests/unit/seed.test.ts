// @vitest-environment node
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { hasAiDigitalSourceTypeInRawXmp } from "@/features/pins/status";
import { isValidUuid } from "@/lib/validation/pins";
import {
  buildPngWithAiXmp,
  deterministicUuid,
  mapMetObjectToSeedDraft,
  mapPexelsPhotoToSeedDraft,
  normalizeSeedTags,
} from "../../supabase/seed/helpers";

describe("seed idempotency and mapping helpers", () => {
  it("produces stable, valid UUIDs for identical seed keys and distinct UUIDs for different keys", () => {
    const id1 = deterministicUuid("met:436535");
    const id2 = deterministicUuid("met:436535");
    const id3 = deterministicUuid("met:436536");

    expect(isValidUuid(id1)).toBe(true);
    expect(id1).toBe(id2);
    expect(id1).not.toBe(id3);
  });

  it("normalizes, deduplicates, and caps seed tags at 5", () => {
    expect(
      normalizeSeedTags([
        "Met-Collection",
        "European Paintings!",
        "met-collection",
        "Oil",
        "Canvas",
        "Landscape",
        "ExtraTag",
      ])
    ).toEqual([
      "met-collection",
      "european paintings",
      "oil",
      "canvas",
      "landscape",
    ]);
  });

  it("maps valid pre-AI CC0 Met Collection objects to human_verified drafts and skips ineligible items", () => {
    const valid = mapMetObjectToSeedDraft({
      objectID: 436535,
      isPublicDomain: true,
      primaryImageSmall: "https://images.metmuseum.org/example.jpg",
      title: "Wheat Field with Cypresses",
      artistDisplayName: "Vincent van Gogh",
      objectDate: "1889",
      objectEndDate: 1889,
      department: "European Paintings",
      classification: "Paintings",
      medium: "Oil on canvas",
      objectURL: "https://www.metmuseum.org/art/collection/search/436535",
    });

    expect(valid).not.toBeNull();
    expect(valid?.status).toBe("human_verified");
    expect(valid?.declaration).toBe("human_made");
    expect(valid?.id).toBe(deterministicUuid("met:436535"));

    // Reject non-public-domain or modern post-2015 works
    expect(
      mapMetObjectToSeedDraft({
        objectID: 1,
        isPublicDomain: false,
        primaryImageSmall: "https://images.metmuseum.org/a.jpg",
        title: "Restricted Work",
      })
    ).toBeNull();

    expect(
      mapMetObjectToSeedDraft({
        objectID: 2,
        isPublicDomain: true,
        primaryImageSmall: "https://images.metmuseum.org/b.jpg",
        title: "Recent Work",
        objectEndDate: 2024,
      })
    ).toBeNull();
  });

  it("maps Pexels photos to unverified drafts with photographer credit", () => {
    const mapped = mapPexelsPhotoToSeedDraft({
      id: 98765,
      url: "https://www.pexels.com/photo/98765/",
      photographer: "Jane Doe",
      alt: "Ceramic studio pottery wheel",
      src: { large: "https://images.pexels.com/photos/98765/large.jpeg" },
    });

    expect(mapped).not.toBeNull();
    expect(mapped?.status).toBe("unverified");
    expect(mapped?.description).toContain("Jane Doe");
    expect(mapped?.sourceUrl).toBe("https://www.pexels.com/photo/98765/");
  });

  it("builds a PNG containing IPTC DigitalSourceType trainedAlgorithmicMedia XMP", async () => {
    const basePng = await sharp({
      create: {
        width: 24,
        height: 24,
        channels: 3,
        background: { r: 80, g: 40, b: 120 },
      },
    })
      .png()
      .toBuffer();

    const tagged = buildPngWithAiXmp(basePng);
    expect(hasAiDigitalSourceTypeInRawXmp(tagged.toString("latin1"))).toBe(
      true
    );
  });
});
