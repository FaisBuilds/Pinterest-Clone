"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  removePinFromBoardAction,
  savePinToBoardAction,
} from "@/features/boards/actions";
import type { UserBoardOption } from "@/features/boards/types";
import { CreateBoardForm } from "./create-board-form";

interface SaveToBoardPanelProps {
  pinId: string;
  boards: UserBoardOption[];
}

export function SaveToBoardPanel({ pinId, boards }: SaveToBoardPanelProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [pendingBoardId, setPendingBoardId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const savedCount = boards.filter((board) => board.containsPin).length;

  function handleToggle(board: UserBoardOption) {
    setError(null);
    setFeedback(null);
    setPendingBoardId(board.id);

    startTransition(async () => {
      const result = board.containsPin
        ? await removePinFromBoardAction({ boardId: board.id, pinId })
        : await savePinToBoardAction({ boardId: board.id, pinId });

      setPendingBoardId(null);

      if (result.error) {
        setError(result.error);
        return;
      }

      setFeedback(
        board.containsPin
          ? `Removed from "${board.name}".`
          : `Saved to "${board.name}".`
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={savedCount > 0 ? "secondary" : "default"}
          aria-expanded={isOpen}
          onClick={() => setIsOpen((prev) => !prev)}
        >
          {savedCount > 0 ? `Saved (${savedCount})` : "Save"}
        </Button>
      </div>

      {isOpen ? (
        <div
          data-testid="save-to-board-panel"
          className="space-y-3 rounded-xl border border-border bg-muted/20 p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">Save to a board</p>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setIsOpen(false)}
            >
              Close
            </Button>
          </div>

          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}

          {feedback ? (
            <p role="status" className="text-xs text-muted-foreground">
              {feedback}
            </p>
          ) : null}

          {boards.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              You don&apos;t have any boards yet. Create one below to save this
              pin.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border bg-background">
              {boards.map((board) => {
                const isRowPending = isPending && pendingBoardId === board.id;
                return (
                  <li
                    key={board.id}
                    className="flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-sm font-medium">
                        {board.name}
                      </span>
                      {board.is_private ? (
                        <Badge variant="outline">Private</Badge>
                      ) : null}
                    </div>

                    <Button
                      type="button"
                      size="xs"
                      variant={board.containsPin ? "secondary" : "default"}
                      disabled={isRowPending}
                      onClick={() => handleToggle(board)}
                    >
                      {isRowPending
                        ? "..."
                        : board.containsPin
                          ? "Saved"
                          : "Save"}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}

          <CreateBoardForm
            pinId={pinId}
            defaultOpen={boards.length === 0}
            triggerLabel="Create new board"
          />
        </div>
      ) : null}
    </div>
  );
}
