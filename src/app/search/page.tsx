import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { InfinitePinFeed } from "@/features/search/components/infinite-pin-feed";
import { PinGridSkeleton } from "@/features/search/components/pin-grid-skeleton";
import { searchPinsPage } from "@/features/search/data";
import { getHumanOnlyMode } from "@/features/verification/preference";
import {
  POPULAR_SEARCH_TERMS,
  searchQuerySchema,
} from "@/lib/validation/search";

export const metadata: Metadata = {
  title: "Search",
};

interface SearchPageProps {
  searchParams: Promise<{ q?: string | string[] }>;
}

function PopularSearchChips({ activeQuery }: { activeQuery?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {POPULAR_SEARCH_TERMS.map((term) => {
        const isActive = activeQuery?.toLowerCase() === term.toLowerCase();
        return (
          <Link
            key={term}
            href={`/search?q=${encodeURIComponent(term)}`}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
              isActive
                ? "bg-foreground text-background"
                : "bg-secondary text-foreground hover:bg-secondary/80"
            }`}
          >
            {term}
          </Link>
        );
      })}
    </div>
  );
}

async function SearchResultsSection({ searchParams }: SearchPageProps) {
  const resolved = await searchParams;
  const rawQuery = Array.isArray(resolved.q) ? resolved.q[0] : resolved.q;
  const parsed = searchQuerySchema.safeParse(rawQuery ?? "");
  const query = parsed.success ? parsed.data : "";

  if (!query) {
    return (
      <div
        data-testid="search-prompt-state"
        className="mx-auto flex max-w-2xl flex-col items-center gap-5 rounded-3xl border border-dashed border-border px-6 py-14 text-center"
      >
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold tracking-tight">
            Explore ideas on Pinboard
          </h2>
          <p className="text-sm text-muted-foreground">
            Search across titles, descriptions, and tags — or pick a popular
            topic below.
          </p>
        </div>

        <PopularSearchChips />

        <Link
          href="/"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          Back to home feed
        </Link>
      </div>
    );
  }

  const humanOnly = await getHumanOnlyMode();
  const initialPage = await searchPinsPage({ query, humanOnly });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Showing {humanOnly ? "Verified human " : ""}results for{" "}
          <span className="font-semibold text-foreground">
            &ldquo;{query}&rdquo;
          </span>
        </p>
        <Link
          href="/"
          className={buttonVariants({ variant: "secondary", size: "xs" })}
        >
          Clear search
        </Link>
      </div>

      {initialPage.items.length === 0 ? (
        <div className="space-y-6">
          <InfinitePinFeed
            key={`${query}:${humanOnly ? "hom-on" : "hom-off"}`}
            initialItems={initialPage.items}
            initialNextCursor={initialPage.nextCursor}
            endpoint="/api/search"
            searchQuery={query}
            emptyTitle={`No pins matched "${query}"`}
            emptyDescription={
              humanOnly
                ? "No Verified human pins matched this query. Try turning off Human-Only Mode or broadening your keywords."
                : "Try one of the popular Pinterest topics below or broaden your keywords."
            }
            emptyActionHref="/"
            emptyActionLabel="Browse all pins"
          />
          <div className="mx-auto max-w-2xl space-y-2.5 text-center">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Popular searches
            </p>
            <PopularSearchChips activeQuery={query} />
          </div>
        </div>
      ) : (
        <InfinitePinFeed
          key={`${query}:${humanOnly ? "hom-on" : "hom-off"}`}
          initialItems={initialPage.items}
          initialNextCursor={initialPage.nextCursor}
          endpoint="/api/search"
          searchQuery={query}
          emptyTitle={`No pins matched "${query}"`}
          emptyDescription="Try broader keywords or check for spelling differences."
          emptyActionHref="/"
          emptyActionLabel="Browse all pins"
        />
      )}
    </div>
  );
}

export default function SearchPage({ searchParams }: SearchPageProps) {
  return (
    <main className="mx-auto w-full max-w-[1680px] flex-1 px-3 pt-2 pb-10 sm:px-5">
      <h1 className="sr-only">Search results</h1>
      <Suspense fallback={<PinGridSkeleton count={12} />}>
        <SearchResultsSection searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
