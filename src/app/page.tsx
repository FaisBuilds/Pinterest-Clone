import { Suspense } from "react";
import { InfinitePinFeed } from "@/features/search/components/infinite-pin-feed";
import { PinGridSkeleton } from "@/features/search/components/pin-grid-skeleton";
import { getFeedPage } from "@/features/search/data";
import { getHumanOnlyMode } from "@/features/verification/preference";
import { HUMAN_ONLY_LIMITATION_TEXT } from "@/lib/validation/verification";

async function HomeFeedSection() {
  const humanOnly = await getHumanOnlyMode();
  const initialPage = await getFeedPage({ humanOnly });

  return (
    <div className="space-y-4">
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
        key={humanOnly ? "feed-hom-on" : "feed-hom-off"}
        initialItems={initialPage.items}
        initialNextCursor={initialPage.nextCursor}
        endpoint="/api/feed"
        emptyTitle={humanOnly ? "No verified human pins yet" : "No pins yet"}
        emptyDescription={
          humanOnly
            ? "Turn off Human-Only Mode to view unverified pins, or submit proof on your uploads."
            : "Be the first to share a visual reference with the community."
        }
        emptyActionHref="/create"
        emptyActionLabel="Upload a pin"
      />
    </div>
  );
}

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[1680px] flex-1 px-3 pt-2 pb-10 sm:px-5">
      <h1 className="sr-only">Pinboard</h1>

      <Suspense fallback={<PinGridSkeleton count={12} />}>
        <HomeFeedSection />
      </Suspense>
    </main>
  );
}
