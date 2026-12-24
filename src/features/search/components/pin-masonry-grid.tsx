"use client";

import { Masonry, type RenderComponentProps } from "masonic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FeedPinItem } from "@/features/search/types";
import { getMasonryColumnCount } from "@/lib/validation/search";
import { PinCard } from "./pin-card";

interface PinMasonryGridProps {
  items: FeedPinItem[];
}

function subscribeNoop(): () => void {
  return () => {};
}

function getInitialClientColumnCount(): number {
  if (typeof window === "undefined") {
    return 4;
  }
  // Account for desktop 72px left rail + container padding
  const effectiveWidth =
    window.innerWidth >= 768
      ? Math.min(window.innerWidth - 112, 1640)
      : window.innerWidth - 24;
  return getMasonryColumnCount(effectiveWidth);
}

function MasonryPinCard({ index, data }: RenderComponentProps<FeedPinItem>) {
  return <PinCard pin={data} priority={index < 12} />;
}

export function PinMasonryGrid({ items }: PinMasonryGridProps) {
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const [columnCount, setColumnCount] = useState<number>(
    getInitialClientColumnCount
  );

  useEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return;
    }

    const updateColumns = (width: number) => {
      if (width > 0) {
        const nextCols = getMasonryColumnCount(width);
        setColumnCount((prev) => (prev === nextCols ? prev : nextCols));
      }
    };

    updateColumns(element.clientWidth);

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        updateColumns(entry.contentRect.width);
      }
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [isClient]);

  if (!isClient) {
    return (
      <div
        data-testid="pin-masonry-grid"
        className="columns-2 gap-4 sm:columns-3 md:columns-4 lg:columns-5 xl:columns-6"
      >
        {items.map((pin, index) => (
          <div key={pin.id} className="mb-4 break-inside-avoid">
            <PinCard pin={pin} priority={index < 12} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div ref={containerRef} data-testid="pin-masonry-grid" className="w-full">
      <Masonry
        key={`masonry-cols-${columnCount}`}
        items={items}
        columnCount={columnCount}
        columnGutter={16}
        rowGutter={16}
        overscanBy={3}
        itemKey={(item) => item.id}
        render={MasonryPinCard}
      />
    </div>
  );
}
