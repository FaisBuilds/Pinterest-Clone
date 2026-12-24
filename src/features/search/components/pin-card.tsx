"use client";

import Image from "next/image";
import Link from "next/link";
import { PinStatusBadge } from "@/features/pins/components/pin-status-badge";
import { setClickedPinPreview } from "@/features/pins/preview-store";
import type { FeedPinItem } from "@/features/search/types";

interface PinCardProps {
  pin: FeedPinItem;
  priority?: boolean;
}

export function PinCard({ pin, priority = false }: PinCardProps) {
  const aspectRatio =
    pin.width > 0 && pin.height > 0 ? `${pin.width} / ${pin.height}` : "4 / 5";

  return (
    <article data-testid="pin-card" className="group">
      <Link
        href={`/pin/${pin.id}`}
        onClick={() => setClickedPinPreview(pin)}
        className="block rounded-2xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <div
          className="relative w-full overflow-hidden rounded-2xl bg-muted"
          style={{ aspectRatio }}
        >
          <Image
            src={pin.imageUrl}
            alt={pin.title}
            width={pin.width}
            height={pin.height}
            priority={priority}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            sizes="(max-width: 640px) 50vw, (max-width: 900px) 33vw, (max-width: 1200px) 25vw, (max-width: 1440px) 20vw, 17vw"
            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />

          {/* Pinterest-style dark hover overlay with top-right red Save pill */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-black/25 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3 right-3 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground opacity-0 shadow-sm transition-all duration-200 group-hover:opacity-100"
          >
            Save
          </span>
        </div>

        <div className="space-y-1 px-1 pt-2 pb-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="line-clamp-2 text-[13.5px] leading-snug font-semibold text-foreground">
              {pin.title}
            </h2>
            <PinStatusBadge status={pin.status} />
          </div>

          {pin.creator ? (
            <p className="truncate text-xs text-muted-foreground">
              @{pin.creator.username}
            </p>
          ) : null}
        </div>
      </Link>
    </article>
  );
}
