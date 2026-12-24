"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import type { FeedPageResult, FeedPinItem } from "@/features/search/types";
import { PinGridSkeleton } from "./pin-grid-skeleton";
import { PinMasonryGrid } from "./pin-masonry-grid";

interface InfinitePinFeedProps {
  initialItems: FeedPinItem[];
  initialNextCursor: string | null;
  endpoint: "/api/feed" | "/api/search";
  searchQuery?: string;
  emptyTitle: string;
  emptyDescription: string;
  emptyActionHref?: string;
  emptyActionLabel?: string;
}

export function InfinitePinFeed({
  initialItems,
  initialNextCursor,
  endpoint,
  searchQuery,
  emptyTitle,
  emptyDescription,
  emptyActionHref,
  emptyActionLabel,
}: InfinitePinFeedProps) {
  const [items, setItems] = useState<FeedPinItem[]>(initialItems);
  const [nextCursor, setNextCursor] = useState<string | null>(
    initialNextCursor
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingRef.current) {
      return;
    }

    loadingRef.current = true;
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      params.set("cursor", nextCursor);
      if (endpoint === "/api/search" && searchQuery) {
        params.set("q", searchQuery);
      }

      const response = await fetch(`${endpoint}?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Could not load more pins.");
      }

      const data = (await response.json()) as FeedPageResult;

      setItems((prev) => {
        const existingIds = new Set(prev.map((pin) => pin.id));
        const uniqueNew = data.items.filter((pin) => !existingIds.has(pin.id));
        return [...prev, ...uniqueNew];
      });
      setNextCursor(data.nextCursor);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading more pins."
      );
    } finally {
      loadingRef.current = false;
      setIsLoading(false);
    }
  }, [endpoint, nextCursor, searchQuery]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !nextCursor || error) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore();
        }
      },
      { rootMargin: "300px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [error, loadMore, nextCursor]);

  if (items.length === 0) {
    return (
      <div
        data-testid="feed-empty-state"
        className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-16 text-center"
      >
        <h2 className="text-lg font-semibold tracking-tight">{emptyTitle}</h2>
        <p className="text-sm text-muted-foreground">{emptyDescription}</p>
        {emptyActionHref && emptyActionLabel ? (
          <Link
            href={emptyActionHref}
            className={buttonVariants({ variant: "default", size: "sm" })}
          >
            {emptyActionLabel}
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PinMasonryGrid items={items} />

      {isLoading ? <PinGridSkeleton count={6} /> : null}

      {error ? (
        <div
          role="alert"
          className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-4 text-center"
        >
          <p className="text-sm text-destructive">{error}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadMore()}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {nextCursor && !isLoading && !error ? (
        <div ref={sentinelRef} className="flex justify-center py-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadMore()}
          >
            Load more
          </Button>
        </div>
      ) : null}

      {!nextCursor && items.length > 0 ? (
        <p className="py-4 text-center text-xs text-muted-foreground">
          You&apos;ve reached the end of the feed.
        </p>
      ) : null}
    </div>
  );
}
