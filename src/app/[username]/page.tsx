import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  getCurrentUser,
  getProfileBoards,
  getProfileByUsername,
  getProfileCreatedPins,
  getPublicPinImageUrl,
} from "@/features/auth/data";
import { CreateBoardForm } from "@/features/boards/components/create-board-form";
import { PinStatusBadge } from "@/features/pins/components/pin-status-badge";
import { getHumanOnlyMode } from "@/features/verification/preference";

export const metadata: Metadata = {
  title: "Profile — Pinboard",
};

interface ProfilePageProps {
  params: Promise<{ username: string }>;
}

async function ProfileSection({ params }: ProfilePageProps) {
  const { username } = await params;
  const profile = await getProfileByUsername(username);

  if (!profile) {
    notFound();
  }

  const humanOnly = await getHumanOnlyMode();

  const [viewer, createdPins, boards] = await Promise.all([
    getCurrentUser(),
    getProfileCreatedPins(profile.id, { humanOnly }),
    getProfileBoards(profile.id),
  ]);

  const pinCards = await Promise.all(
    createdPins.map(async (pin) => ({
      ...pin,
      imageUrl: await getPublicPinImageUrl(pin.image_path),
    }))
  );

  const isOwner = viewer?.id === profile.id;
  const displayName = profile.display_name || profile.username;
  const initials = displayName.trim().slice(0, 2).toUpperCase();

  return (
    <div className="space-y-12">
      {/* Pinterest-style centered profile hero */}
      <section className="mx-auto flex max-w-xl flex-col items-center gap-3 text-center">
        <Avatar className="size-28">
          {profile.avatar_url ? (
            <AvatarImage src={profile.avatar_url} alt={displayName} />
          ) : null}
          <AvatarFallback className="bg-secondary text-3xl font-bold text-foreground">
            {initials}
          </AvatarFallback>
        </Avatar>

        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {displayName}
          </h1>
          <p className="text-sm font-medium text-muted-foreground">
            @{profile.username}
          </p>
        </div>

        {profile.bio ? (
          <p className="max-w-md text-sm leading-relaxed text-foreground/90">
            {profile.bio}
          </p>
        ) : null}

        {isOwner ? (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Link
              href="/settings"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              Edit profile
            </Link>
            <Link
              href="/create"
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              Create pin
            </Link>
          </div>
        ) : null}
      </section>

      <section aria-labelledby="created-pins-heading" className="space-y-4">
        <div className="flex items-baseline justify-between border-b border-border/70 pb-3">
          <h2
            id="created-pins-heading"
            className="text-lg font-bold tracking-tight"
          >
            Created pins
          </h2>
          <span className="text-xs font-medium text-muted-foreground">
            {pinCards.length} {pinCards.length === 1 ? "pin" : "pins"}
          </span>
        </div>

        {pinCards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
            No pins created yet.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {pinCards.map((pin) => (
              <Link
                key={pin.id}
                href={`/pin/${pin.id}`}
                className="group block rounded-2xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <div className="relative aspect-4/5 w-full overflow-hidden rounded-2xl bg-muted">
                  <Image
                    src={pin.imageUrl}
                    alt={pin.title}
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
                    {pin.title}
                  </p>
                  <PinStatusBadge status={pin.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="boards-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/70 pb-3">
          <h2 id="boards-heading" className="text-lg font-bold tracking-tight">
            {isOwner ? "Boards" : "Public boards"}
          </h2>
          <span className="text-xs font-medium text-muted-foreground">
            {boards.length} {boards.length === 1 ? "board" : "boards"}
          </span>
        </div>

        {isOwner ? (
          <div className="max-w-md">
            <CreateBoardForm />
          </div>
        ) : null}

        {boards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
            {isOwner ? "No boards created yet." : "No public boards yet."}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {boards.map((board) => (
              <Link
                key={board.id}
                href={`/${profile.username}/${board.slug}`}
                className="group block overflow-hidden rounded-2xl bg-muted/60 p-5 transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="truncate text-base font-bold text-foreground">
                    {board.name}
                  </span>
                  {board.is_private ? (
                    <Badge variant="outline" className="rounded-full">
                      Private
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  /{profile.username}/{board.slug}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function ProfilePage({ params }: ProfilePageProps) {
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 sm:px-6">
      <Suspense
        fallback={
          <div className="space-y-6">
            <div className="mx-auto h-40 max-w-md animate-pulse rounded-3xl bg-muted" />
            <div className="h-56 w-full animate-pulse rounded-2xl bg-muted" />
          </div>
        }
      >
        <ProfileSection params={params} />
      </Suspense>
    </main>
  );
}
