import { ArrowLeft, ExternalLink } from "lucide-react";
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
import type { PinStatus } from "@/features/pins/types";
import { VerificationRequestPanel } from "@/features/verification/components/verification-request-panel";
import { getVerificationRequestForPin } from "@/features/verification/data";
import { getHumanOnlyMode } from "@/features/verification/preference";
import { HUMAN_ONLY_LIMITATION_TEXT } from "@/lib/validation/verification";

interface PinDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string | string[] }>;
}

export async function generateMetadata({
  params,
}: PinDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const pin = await getPinDetailById(id);

  if (!pin) {
    return { title: "Pin not found" };
  }

  return {
    title: pin.title,
    description:
      pin.description || `Saved by @${pin.creator.username} on Pinboard.`,
    openGraph: {
      title: pin.title,
      description:
        pin.description || `Saved by @${pin.creator.username} on Pinboard.`,
      images: [{ url: pin.imageUrl, width: pin.width, height: pin.height }],
    },
  };
}

function getSourceHostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

async function PinSaveToBoardSection({
  viewerId,
  pinId,
}: {
  viewerId: string;
  pinId: string;
}) {
  const userBoards = await getUserBoardsWithPinStatus(viewerId, pinId);
  return <SaveToBoardPanel pinId={pinId} boards={userBoards} />;
}

async function PinVerificationSection({
  pinId,
  pinStatus,
}: {
  pinId: string;
  pinStatus: PinStatus;
}) {
  const verificationRequest = await getVerificationRequestForPin(pinId);
  return (
    <VerificationRequestPanel
      pinId={pinId}
      pinStatus={pinStatus}
      existingRequest={verificationRequest}
    />
  );
}

async function RelatedPinsSection({
  pinId,
  tagIds,
  humanOnly,
}: {
  pinId: string;
  tagIds: string[];
  humanOnly: boolean;
}) {
  const relatedPins = await getRelatedPinsByTags(pinId, tagIds, { humanOnly });

  return (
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
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-black/20 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-2.5 right-2.5 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground opacity-0 shadow-sm transition-opacity duration-200 group-hover:opacity-100"
                >
                  Save
                </span>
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
  );
}

function RelatedPinsFallback() {
  return (
    <section aria-label="Loading related pins" className="space-y-5">
      <div className="mx-auto h-7 w-36 animate-pulse rounded-lg bg-muted" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="aspect-4/5 w-full animate-pulse rounded-2xl bg-muted"
          />
        ))}
      </div>
    </section>
  );
}

async function PinDetailSection({ params, searchParams }: PinDetailPageProps) {
  const [{ id }, resolvedSearch] = await Promise.all([params, searchParams]);

  // Run the pin query, viewer profile, and human-only preference in parallel (1 round-trip!)
  const [pin, humanOnly, viewerProfile] = await Promise.all([
    getPinDetailById(id),
    getHumanOnlyMode(),
    getCurrentProfile(),
  ]);

  if (!pin) {
    notFound();
  }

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

  const isOwner = viewerProfile?.id === pin.owner_id;
  const isAdmin = viewerProfile?.role === "admin";
  const creatorLabel = pin.creator.display_name || pin.creator.username;
  const creatorInitials = creatorLabel.trim().slice(0, 2).toUpperCase();

  return (
    <div className="space-y-14">
      <div className="mx-auto max-w-5xl space-y-4">
        <Link
          href="/"
          aria-label="Back to feed"
          className="inline-flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <ArrowLeft className="size-5" strokeWidth={2.2} />
        </Link>

        {/* Pinterest-style elevated rounded showcase card */}
        <article className="grid grid-cols-1 overflow-hidden rounded-[32px] bg-card shadow-[0_6px_36px_rgba(0,0,0,0.08)] ring-1 ring-black/5 dark:ring-white/10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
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
                  <Suspense
                    fallback={
                      <div className="h-10 w-full animate-pulse rounded-full bg-muted" />
                    }
                  >
                    <PinSaveToBoardSection
                      viewerId={viewerProfile.id}
                      pinId={pin.id}
                    />
                  </Suspense>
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
                <a
                  href={pin.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-secondary px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-secondary/80"
                >
                  <ExternalLink className="size-3.5 shrink-0" />
                  <span className="truncate">
                    {getSourceHostLabel(pin.source_url)}
                  </span>
                </a>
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
                        className="rounded-full px-3 py-1 text-xs font-medium transition-colors hover:bg-secondary/70"
                      >
                        #{tag.name}
                      </Badge>
                    </Link>
                  ))}
                </div>
              ) : null}

              {isOwner ? (
                <Suspense
                  fallback={
                    <div className="h-24 w-full animate-pulse rounded-2xl bg-muted" />
                  }
                >
                  <PinVerificationSection
                    pinId={pin.id}
                    pinStatus={pin.status}
                  />
                </Suspense>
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
      </div>

      <Suspense fallback={<RelatedPinsFallback />}>
        <RelatedPinsSection
          pinId={pin.id}
          tagIds={pin.tags.map((tag) => tag.id)}
          humanOnly={humanOnly}
        />
      </Suspense>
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
