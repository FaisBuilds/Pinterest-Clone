import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { InfinitePinFeed } from "@/features/search/components/infinite-pin-feed";
import { PinGridSkeleton } from "@/features/search/components/pin-grid-skeleton";
import { searchPinsPage } from "@/features/search/data";
import { getHumanOnlyMode } from "@/features/verification/preference";
import { searchQuerySchema } from "@/lib/validation/search";

export const metadata: Metadata = {
  title: "Search — Pinboard",
};

interface SearchPageProps {
  searchParams: Promise<{ q?: string | string[] }>;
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
        className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-3xl border border-dashed border-border px-6 py-16 text-center"
      >
        <h2 className="text-lg font-bold tracking-tight">Search pins</h2>
        <p className="text-sm text-muted-foreground">
          Enter keywords in the search bar to search across pin titles,
          descriptions, and tags.
        </p>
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
            : "Try broader keywords or check for spelling differences."
        }
        emptyActionHref="/"
        emptyActionLabel="Browse all pins"
      />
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
