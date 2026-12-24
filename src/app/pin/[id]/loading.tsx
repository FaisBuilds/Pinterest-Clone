"use client";

import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { PinStatusBadge } from "@/features/pins/components/pin-status-badge";
import { getClickedPinPreview } from "@/features/pins/preview-store";
import type { FeedPinItem } from "@/features/search/types";
import { HUMAN_ONLY_COOKIE_NAME } from "@/lib/validation/verification";

function subscribeNoop(): () => void {
  return () => {};
}

function isHumanOnlyCookieEnabled(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  return document.cookie
    .split(";")
    .some((part) => part.trim() === `${HUMAN_ONLY_COOKIE_NAME}=1`);
}

function readSafePreviewFromWindow(): FeedPinItem | null {
  if (typeof window === "undefined") return null;
  const match = /^\/pin\/([^/?#]+)/.exec(window.location.pathname);
  const pinId = match?.[1] ?? "";
  if (!pinId) return null;
  const preview = getClickedPinPreview(pinId);
  if (!preview) return null;
  // Never flash non-verified pin image if Human-Only Mode cookie is active (HOM-5)
  if (isHumanOnlyCookieEnabled() && preview.status !== "human_verified") {
    return null;
  }
  return preview;
}

export default function PinDetailLoading() {
  const preview = useSyncExternalStore(
    subscribeNoop,
    readSafePreviewFromWindow,
    () => null
  );

  if (preview) {
    const creatorLabel =
      preview.creator?.display_name || preview.creator?.username || "";

    return (
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-5xl space-y-4">
          <Link
            href="/"
            aria-label="Back to feed"
            className="inline-flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary"
          >
            <ArrowLeft className="size-5" strokeWidth={2.2} />
          </Link>

          <article className="grid grid-cols-1 overflow-hidden rounded-[32px] bg-card shadow-[0_6px_36px_rgba(0,0,0,0.08)] ring-1 ring-black/5 dark:ring-white/10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <div className="flex items-center justify-center bg-muted/40 p-4 sm:p-6">
              <Image
                src={preview.imageUrl}
                alt={preview.title}
                width={preview.width}
                height={preview.height}
                priority
                className="h-auto max-h-[78vh] w-auto max-w-full rounded-2xl object-contain"
              />
            </div>

            <div className="flex flex-col justify-between gap-6 p-6 sm:p-8">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <PinStatusBadge status={preview.status} />
                  <div className="h-10 w-20 animate-pulse rounded-full bg-muted" />
                </div>

                <div className="space-y-3">
                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                    {preview.title}
                  </h1>
                  <div className="h-4 w-full animate-pulse rounded-lg bg-muted" />
                  <div className="h-4 w-3/4 animate-pulse rounded-lg bg-muted" />
                </div>

                {preview.creator ? (
                  <div className="flex items-center gap-3 pt-1">
                    <div className="inline-flex size-10 items-center justify-center rounded-full bg-secondary text-sm font-semibold">
                      {creatorLabel.trim().slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {creatorLabel}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        @{preview.creator.username}
                      </p>
                    </div>
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-2 pt-1">
                  <div className="h-6 w-20 animate-pulse rounded-full bg-muted" />
                  <div className="h-6 w-24 animate-pulse rounded-full bg-muted" />
                  <div className="h-6 w-16 animate-pulse rounded-full bg-muted" />
                </div>
              </div>
            </div>
          </article>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="size-10 animate-pulse rounded-full bg-muted" />
        <div className="grid grid-cols-1 overflow-hidden rounded-[32px] bg-card shadow-[0_6px_36px_rgba(0,0,0,0.08)] ring-1 ring-black/5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="flex min-h-[420px] items-center justify-center bg-muted/40 p-6 sm:min-h-[540px]">
            <div className="h-[380px] w-full max-w-md animate-pulse rounded-2xl bg-muted sm:h-[480px]" />
          </div>
          <div className="flex flex-col gap-5 p-6 sm:p-8">
            <div className="flex items-center justify-between">
              <div className="h-7 w-28 animate-pulse rounded-full bg-muted" />
              <div className="h-10 w-20 animate-pulse rounded-full bg-muted" />
            </div>
            <div className="space-y-3 pt-2">
              <div className="h-8 w-4/5 animate-pulse rounded-xl bg-muted" />
              <div className="h-4 w-full animate-pulse rounded-lg bg-muted" />
              <div className="h-4 w-2/3 animate-pulse rounded-lg bg-muted" />
            </div>
            <div className="flex items-center gap-3 pt-2">
              <div className="size-10 animate-pulse rounded-full bg-muted" />
              <div className="space-y-2">
                <div className="h-4 w-32 animate-pulse rounded bg-muted" />
                <div className="h-3 w-20 animate-pulse rounded bg-muted" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <div className="h-6 w-20 animate-pulse rounded-full bg-muted" />
              <div className="h-6 w-24 animate-pulse rounded-full bg-muted" />
              <div className="h-6 w-16 animate-pulse rounded-full bg-muted" />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
