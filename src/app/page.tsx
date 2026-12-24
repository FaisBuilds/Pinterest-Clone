import { Suspense } from "react";
import { PinterestLanding } from "@/components/pinterest-landing";
import { getCurrentUser } from "@/features/auth/data";
import { CategoryBar } from "@/features/search/components/category-bar";
import { InfinitePinFeed } from "@/features/search/components/infinite-pin-feed";
import { PinGridSkeleton } from "@/features/search/components/pin-grid-skeleton";
import { getFeedPage, searchPinsPage } from "@/features/search/data";
import { getHumanOnlyMode } from "@/features/verification/preference";
import { resolveFeedCategory } from "@/lib/validation/search";
import { HUMAN_ONLY_LIMITATION_TEXT } from "@/lib/validation/verification";

interface HomePageProps {
  searchParams: Promise<{ category?: string | string[] }>;
}

async function HomeFeedSection({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  const [resolvedParams, humanOnly, currentUser] = await Promise.all([
    searchParams,
    getHumanOnlyMode(),
    getCurrentUser(),
  ]);
  const category = resolveFeedCategory(resolvedParams.category);
  const isFilteredCategory = category.slug !== "all";

  const initialPage = isFilteredCategory
    ? await searchPinsPage({ query: category.query, humanOnly })
    : await getFeedPage({ humanOnly });

  const feedBlock = (
    <div className="space-y-4">
      <CategoryBar activeSlug={category.slug} />

      {humanOnly ? (
        <div
          data-testid="hom-active-banner"
          className="rounded-2xl bg-emerald-50 px-4 py-2.5 text-xs text-emerald-950 dark:bg-emerald-950/50 dark:text-emerald-100"
        >
          <span className="font-semibold">Human-Only Mode is on.</span> Showing
          only Verified human pins. {HUMAN_ONLY_LIMITATION_TEXT}
        </div>
      ) : null}

      <InfinitePinFeed
        key={`${category.slug}-${humanOnly ? "hom-on" : "hom-off"}`}
        initialItems={initialPage.items}
        initialNextCursor={initialPage.nextCursor}
        endpoint={isFilteredCategory ? "/api/search" : "/api/feed"}
        searchQuery={isFilteredCategory ? category.query : undefined}
        emptyTitle={
          isFilteredCategory
            ? `No ${category.label.toLowerCase()} pins yet`
            : humanOnly
              ? "No verified human pins yet"
              : "No pins yet"
        }
        emptyDescription={
          humanOnly
            ? "Turn off Human-Only Mode to view unverified pins in this category, or explore All pins."
            : "Try another category or upload a pin to share with the community."
        }
        emptyActionHref={isFilteredCategory ? "/" : "/create"}
        emptyActionLabel={isFilteredCategory ? "View all pins" : "Upload a pin"}
      />
    </div>
  );

  // Show the 2026 Pinterest-style landing page for logged-out visitors browsing default `/`
  const showLandingPage = !currentUser && !isFilteredCategory && !humanOnly;

  if (showLandingPage) {
    return (
      <PinterestLanding
        showcasePins={initialPage.items}
        exploreSection={feedBlock}
      />
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1680px] px-3 pt-1 pb-10 sm:px-5">
      <h1 className="sr-only">Pinboard</h1>
      {feedBlock}
    </div>
  );
}

export default function Home({ searchParams }: HomePageProps) {
  return (
    <main className="w-full flex-1">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-[1680px] px-3 pt-2 pb-10 sm:px-5">
            <PinGridSkeleton count={12} />
          </div>
        }
      >
        <HomeFeedSection searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
