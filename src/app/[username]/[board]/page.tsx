import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/features/auth/data";
import { BoardOwnerControls } from "@/features/boards/components/board-owner-controls";
import { RemoveBoardPinButton } from "@/features/boards/components/remove-board-pin-button";
import { getBoardDetail } from "@/features/boards/data";
import { PinCard } from "@/features/search/components/pin-card";
import { PinGridSkeleton } from "@/features/search/components/pin-grid-skeleton";
import { getHumanOnlyMode } from "@/features/verification/preference";

export const metadata: Metadata = {
  title: "Board — Pinboard",
};

interface BoardPageProps {
  params: Promise<{ username: string; board: string }>;
}

async function BoardSection({ params }: BoardPageProps) {
  const { username, board: boardSlug } = await params;
  const humanOnly = await getHumanOnlyMode();
  const [board, viewer] = await Promise.all([
    getBoardDetail(username, boardSlug, { humanOnly }),
    getCurrentUser(),
  ]);

  if (!board) {
    notFound();
  }

  const isOwner = viewer?.id === board.owner_id;
  const ownerLabel = board.owner.display_name || board.owner.username;

  return (
    <div className="space-y-10">
      <header className="mx-auto flex max-w-2xl flex-col items-center gap-3 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {board.name}
          </h1>
          {board.is_private ? (
            <Badge variant="outline" className="rounded-full">
              Private
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground">
          <span>
            Curated by{" "}
            <Link
              href={`/${board.owner.username}`}
              className="font-semibold text-foreground underline underline-offset-4 hover:text-primary"
            >
              {ownerLabel} (@{board.owner.username})
            </Link>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {board.pins.length} {board.pins.length === 1 ? "pin" : "pins"}
          </span>
        </div>

        {isOwner ? (
          <div className="pt-2">
            <BoardOwnerControls
              boardId={board.id}
              initialName={board.name}
              initialIsPrivate={board.is_private}
            />
          </div>
        ) : null}
      </header>

      {board.pins.length === 0 ? (
        <div
          data-testid="board-empty-state"
          className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-3xl border border-dashed border-border px-6 py-14 text-center"
        >
          <h2 className="text-lg font-bold tracking-tight">
            No pins saved to this board yet
          </h2>
          <p className="text-sm text-muted-foreground">
            Open any pin and click Save to add it here.
          </p>
          <Link
            href="/"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Browse feed
          </Link>
        </div>
      ) : (
        <div
          data-testid="board-pins-grid"
          className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
        >
          {board.pins.map((pin, index) => (
            <div key={pin.id} className="space-y-2">
              <PinCard pin={pin} priority={index < 6} />
              {isOwner ? (
                <RemoveBoardPinButton boardId={board.id} pinId={pin.id} />
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function BoardPage({ params }: BoardPageProps) {
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 sm:px-6">
      <Suspense fallback={<PinGridSkeleton count={8} />}>
        <BoardSection params={params} />
      </Suspense>
    </main>
  );
}
