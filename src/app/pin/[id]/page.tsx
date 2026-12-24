import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentProfile } from "@/features/auth/data";
import { SaveToBoardPanel } from "@/features/boards/components/save-to-board-panel";
import { getUserBoardsWithPinStatus } from "@/features/boards/data";
import { PinOwnerControls } from "@/features/pins/components/pin-owner-controls";
import { PinStatusBadge } from "@/features/pins/components/pin-status-badge";
import { getPinDetailById, getRelatedPinsByTags } from "@/features/pins/data";
import { VerificationRequestPanel } from "@/features/verification/components/verification-request-panel";
import { getVerificationRequestForPin } from "@/features/verification/data";
import { getHumanOnlyMode } from "@/features/verification/preference";
import { HUMAN_ONLY_LIMITATION_TEXT } from "@/lib/validation/verification";

export const metadata: Metadata = {
  title: "Pin — Pinboard",
};

interface PinDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string | string[] }>;
}

async function PinDetailSection({ params, searchParams }: PinDetailPageProps) {
  const [{ id }, resolvedSearch] = await Promise.all([params, searchParams]);
  const pin = await getPinDetailById(id);

  if (!pin) {
    notFound();
  }

  const humanOnly = await getHumanOnlyMode();
  const rawView = Array.isArray(resolvedSearch.view)
    ? resolvedSearch.view[0]
    : resolvedSearch.view;
  const viewAnyway = rawView === "anyway";

  // HOM-5: A direct link to a hidden pin shows a warning with a "View anyway" button.
  if (humanOnly && pin.status !== "human_verified" && !viewAnyway) {
    const statusDescription =
      pin.status === "ai"
        ? "This pin is labelled as AI-generated or AI-edited."
        : "This pin has not been verified as human-made.";

    return (
      <div
        data-testid="hom-hidden-pin-warning"
        className="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-3xl bg-card px-8 py-12 text-center shadow-[0_6px_36px_rgba(0,0,0,0.08)] ring-1 ring-black/5"
      >
        <PinStatusBadge status={pin.status} />
        <h1 className="text-xl font-bold tracking-tight">
          Hidden by Human-Only Mode
        </h1>
        <p className="text-sm text-muted-foreground">
          {statusDescription} Human-Only Mode only shows pins verified by an
          admin.
        </p>
        <p className="text-xs text-muted-foreground">
          {HUMAN_ONLY_LIMITATION_TEXT}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <Link
            href={`/pin/${pin.id}?view=anyway`}
            className={buttonVariants({ variant: "default", size: "sm" })}
          >
            View anyway
          </Link>
          <Link
            href="/"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Back to feed
          </Link>
        </div>
      </div>
    );
  }

  const [viewerProfile, relatedPins] = await Promise.all([
    getCurrentProfile(),
    getRelatedPinsByTags(
      pin.id,
      pin.tags.map((tag) => tag.id),
      { humanOnly }
    ),
  ]);

  const isOwner = viewerProfile?.id === pin.owner_id;
  const isAdmin = viewerProfile?.role === "admin";

  const [userBoards, verificationRequest] = await Promise.all([
    viewerProfile
      ? getUserBoardsWithPinStatus(viewerProfile.id, pin.id)
      : Promise.resolve([]),
    isOwner || isAdmin
      ? getVerificationRequestForPin(pin.id)
      : Promise.resolve(null),
  ]);

  const creatorLabel = pin.creator.display_name || pin.creator.username;
  const creatorInitials = creatorLabel.trim().slice(0, 2).toUpperCase();

  return (
    <div className="space-y-14">
      {/* Pinterest-style elevated rounded showcase card */}
      <article className="mx-auto grid max-w-5xl grid-cols-1 overflow-hidden rounded-[32px] bg-card shadow-[0_6px_36px_rgba(0,0,0,0.08)] ring-1 ring-black/5 dark:ring-white/10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="flex items-center justify-center bg-muted/40 p-4 sm:p-6">
          <Image
            src={pin.imageUrl}
            alt={pin.title}
            width={pin.width}
            height={pin.height}
            priority
            sizes="(max-width: 1024px) 100vw, 55vw"
            className="h-auto max-h-[78vh] w-auto max-w-full rounded-2xl object-contain"
          />
        </div>

        <div className="flex flex-col justify-between gap-6 p-6 sm:p-8">
          <div className="space-y-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <PinStatusBadge status={pin.status} />
                </div>

                {!viewerProfile ? (
                  <Link
                    href={`/login?next=${encodeURIComponent(`/pin/${pin.id}`)}`}
                    className={buttonVariants({
                      variant: "default",
                      size: "default",
                    })}
                  >
                    Save
                  </Link>
                ) : null}
              </div>

              {viewerProfile ? (
                <SaveToBoardPanel pinId={pin.id} boards={userBoards} />
              ) : null}
            </div>

            <div className="space-y-2.5">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {pin.title}
              </h1>
              {pin.description ? (
                <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">
                  {pin.description}
                </p>
              ) : null}
            </div>

            {pin.source_url ? (
              <p className="text-sm">
                <span className="text-muted-foreground">Source: </span>
                <a
                  href={pin.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold break-all underline underline-offset-4 hover:text-primary"
                >
                  {pin.source_url}
                </a>
              </p>
            ) : null}

            <div className="flex items-center gap-3 pt-1">
              <Link
                href={`/${pin.creator.username}`}
                className="flex items-center gap-3 rounded-full py-1 pr-3 pl-1 transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <Avatar size="lg">
                  {pin.creator.avatar_url ? (
                    <AvatarImage
                      src={pin.creator.avatar_url}
                      alt={creatorLabel}
                    />
                  ) : null}
                  <AvatarFallback className="bg-secondary font-semibold text-foreground">
                    {creatorInitials}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {creatorLabel}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    @{pin.creator.username}
                  </p>
                </div>
              </Link>
            </div>

            {pin.tags.length > 0 ? (
              <div
                className="flex flex-wrap gap-1.5 pt-1"
                aria-label="Pin tags"
              >
                {pin.tags.map((tag) => (
                  <Link
                    key={tag.id}
                    href={`/search?q=${encodeURIComponent(tag.name)}`}
                    className="rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <Badge
                      variant="secondary"
                      className="rounded-full px-3 py-1 text-xs font-medium"
                    >
                      #{tag.name}
                    </Badge>
                  </Link>
                ))}
              </div>
            ) : null}

            {isOwner ? (
              <VerificationRequestPanel
                pinId={pin.id}
                pinStatus={pin.status}
                existingRequest={verificationRequest}
              />
            ) : null}
          </div>

          <PinOwnerControls
            pinId={pin.id}
            initialTitle={pin.title}
            initialDescription={pin.description}
            initialSourceUrl={pin.source_url}
            initialTags={pin.tags.map((tag) => tag.name)}
            canEdit={isOwner}
            canDelete={isOwner || isAdmin}
          />
        </div>
      </article>

      <section aria-labelledby="related-pins-heading" className="space-y-5">
        <div className="text-center">
          <h2
            id="related-pins-heading"
            className="text-xl font-bold tracking-tight"
          >
            Related pins
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            More to explore by shared tags
            {humanOnly ? " · Verified human only" : ""}
          </p>
        </div>

        {relatedPins.length === 0 ? (
          <div className="mx-auto max-w-md rounded-2xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">
            No related pins found yet.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {relatedPins.map((related) => (
              <Link
                key={related.id}
                href={`/pin/${related.id}`}
                className="group block rounded-2xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <div className="relative aspect-4/5 w-full overflow-hidden rounded-2xl bg-muted">
                  <Image
                    src={related.imageUrl}
                    alt={related.title}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 20vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-black/20 opacity-0 transition-opacity group-hover:opacity-100"
                  />
                </div>
                <div className="flex items-start justify-between gap-2 px-1 pt-2">
                  <p className="line-clamp-2 text-[13.5px] font-semibold">
                    {related.title}
                  </p>
                  <PinStatusBadge status={related.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function PinDetailPage({
  params,
  searchParams,
}: PinDetailPageProps) {
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
      <Suspense
        fallback={
          <div className="mx-auto h-[520px] max-w-5xl animate-pulse rounded-[32px] bg-muted" />
        }
      >
        <PinDetailSection params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
