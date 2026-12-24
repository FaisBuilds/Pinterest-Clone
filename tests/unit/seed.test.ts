// @vitest-environment node
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { hasAiDigitalSourceTypeInRawXmp } from "@/features/pins/status";
import { isValidUuid } from "@/lib/validation/pins";
import {
  buildPngWithAiXmp,
  deterministicUuid,
  interleaveByBucket,
  mapClevelandArtworkToSeedDraft,
  mapFlickrItemToSeedDraft,
  mapMetObjectToSeedDraft,
  mapOpenverseImageToSeedDraft,
  mapPexelsPhotoToSeedDraft,
  mapPicsumPhotoToSeedDraft,
  mapPixabayHitToSeedDraft,
  mapUnsplashPhotoToSeedDraft,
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

  it("maps Picsum (Unsplash) photos to unverified drafts with aspect-preserving image URLs", () => {
    const mapped = mapPicsumPhotoToSeedDraft({
      id: "1025",
      author: "Matthew Wiebe",
      width: 4951,
      height: 3301,
      url: "https://unsplash.com/photos/U5rMrSI7Pn4",
      download_url: "https://picsum.photos/id/1025/4951/3301",
    });

    expect(mapped).not.toBeNull();
    expect(mapped?.id).toBe(deterministicUuid("picsum:1025"));
    expect(mapped?.status).toBe("unverified");
    expect(mapped?.declaration).toBe("not_sure");
    expect(mapped?.description).toContain("Matthew Wiebe");
    expect(mapped?.imageUrl).toBe("https://picsum.photos/id/1025/900/600");
    expect(mapped?.sourceUrl).toBe("https://unsplash.com/photos/U5rMrSI7Pn4");

    expect(mapPicsumPhotoToSeedDraft({ id: "" })).toBeNull();
  });

  it("maps CC0 pre-AI Cleveland Museum of Art works to human_verified drafts and rejects ineligible items", () => {
    const valid = mapClevelandArtworkToSeedDraft({
      id: 94979,
      title: "Nathaniel Hurd",
      creators: [
        { description: "John Singleton Copley (American, 1738–1815)" },
      ],
      creation_date: "c. 1765",
      creation_date_latest: 1770,
      technique: "oil on canvas",
      department: "American Painting and Sculpture",
      type: "Painting",
      share_license_status: "CC0",
      url: "https://clevelandart.org/art/1915.534",
      images: {
        web: {
          url: "https://openaccess-cdn.clevelandart.org/1915.534/1915.534_web.jpg",
        },
      },
    });

    expect(valid).not.toBeNull();
    expect(valid?.id).toBe(deterministicUuid("cma:94979"));
    expect(valid?.status).toBe("human_verified");
    expect(valid?.declaration).toBe("human_made");
    expect(valid?.imageUrl).toBe(
      "https://openaccess-cdn.clevelandart.org/1915.534/1915.534_web.jpg"
    );
    expect(valid?.sourceUrl).toBe("https://clevelandart.org/art/1915.534");

    // Reject non-CC0, missing image, or post-2015 artworks
    expect(
      mapClevelandArtworkToSeedDraft({
        id: 1,
        title: "Copyrighted Work",
        share_license_status: "Copyrighted",
        images: { web: { url: "https://example.com/a.jpg" } },
      })
    ).toBeNull();

    expect(
      mapClevelandArtworkToSeedDraft({
        id: 2,
        title: "No Image",
        share_license_status: "CC0",
        images: { web: { url: null } },
      })
    ).toBeNull();

    expect(
      mapClevelandArtworkToSeedDraft({
        id: 3,
        title: "Recent Work",
        share_license_status: "CC0",
        creation_date_latest: 2023,
        images: { web: { url: "https://example.com/b.jpg" } },
      })
    ).toBeNull();
  });

  it("maps Openverse lifestyle images with category tags and interleaves buckets round-robin", () => {
    const mapped = mapOpenverseImageToSeedDraft(
      {
        id: "7dd96b2b-0744-44b3-81e5-0bea0763d64c",
        title: "Minimalist_Living_Room.jpg",
        creator: "Studio North",
        license: "by",
        foreign_landing_url: "https://flickr.com/photos/example",
        thumbnail: "https://api.openverse.org/v1/images/7dd9/thumb/",
      },
      {
        slug: "interior",
        label: "Interior Design",
        extraTags: ["home-decor", "design"],
      }
    );

    expect(mapped).not.toBeNull();
    expect(mapped?.id).toBe(
      deterministicUuid("openverse:7dd96b2b-0744-44b3-81e5-0bea0763d64c")
    );
    expect(mapped?.title).toBe("Minimalist Living Room");
    expect(mapped?.status).toBe("unverified");
    expect(mapped?.tags).toContain("interior");
    expect(mapped?.description).toContain("Studio North");

    // Replaces generic camera filenames with readable category title
    const cameraNamed = mapOpenverseImageToSeedDraft(
      {
        id: "cam-1",
        title: "IMG_4821.JPG",
        thumbnail: "https://api.openverse.org/v1/images/cam-1/thumb/",
      },
      {
        slug: "cat",
        label: "Cats & Kittens",
        extraTags: ["kitten", "pets"],
        keywords: ["cat", "kitten", "pets"],
      }
    );
    expect(cameraNamed?.title).toBe("Cats & Kittens Inspiration");
    expect(cameraNamed?.description).toContain("kitten");

    const flickrPin = mapFlickrItemToSeedDraft(
      {
        title: "2026-12-23_16-57-02_ILCE-7CM2_DSC18000",
        link: "https://www.flickr.com/photos/demo/55724816867/",
        media: {
          m: "https://live.staticflickr.com/65535/55724816867_e6e641d25f_m.jpg",
        },
        author: 'nobody@flickr.com ("Anna Studio")',
      },
      {
        slug: "fashion",
        label: "Women & Fashion",
        extraTags: ["women", "outfit", "dress"],
        keywords: ["women", "fashion", "outfit"],
      }
    );
    expect(flickrPin).not.toBeNull();
    expect(flickrPin?.title).toBe("Women & Fashion Inspiration");
    expect(flickrPin?.imageUrl).toBe(
      "https://live.staticflickr.com/65535/55724816867_e6e641d25f_z.jpg"
    );
    expect(flickrPin?.description).toContain("Anna Studio");
    expect(flickrPin?.description).toContain("women");

    const unsplashPin = mapUnsplashPhotoToSeedDraft(
      {
        id: "abc123",
        alt_description: "warm minimalist living room with oak coffee table",
        urls: { regular: "https://images.unsplash.com/photo-abc123?w=800" },
        links: { html: "https://unsplash.com/photos/abc123" },
        user: { name: "Elena Vance" },
      },
      "quiet luxury interior"
    );
    expect(unsplashPin).not.toBeNull();
    expect(unsplashPin?.id).toBe(deterministicUuid("unsplash:abc123"));
    expect(unsplashPin?.title).toBe(
      "Warm minimalist living room with oak coffee table"
    );
    expect(unsplashPin?.tags).toContain("interior");

    const pixabayPin = mapPixabayHitToSeedDraft(
      {
        id: 774411,
        tags: "matcha, latte, aesthetic cafe",
        user: "barista_art",
        largeImageURL: "https://pixabay.com/get/g774411.jpg",
        pageURL: "https://pixabay.com/photos/matcha-774411/",
      },
      "iced matcha latte"
    );
    expect(pixabayPin).not.toBeNull();
    expect(pixabayPin?.id).toBe(deterministicUuid("pixabay:774411"));
    expect(pixabayPin?.tags).toContain("matcha");

    expect(
      mapOpenverseImageToSeedDraft(
        { id: "", thumbnail: "https://example.com/a.jpg" },
        { slug: "interior", label: "Interior", extraTags: [] }
      )
    ).toBeNull();

    expect(
      interleaveByBucket([["a1", "a2", "a3"], ["b1", "b2"], ["c1"]])
    ).toEqual(["a1", "b1", "c1", "a2", "b2", "a3"]);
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
