"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  deleteBoardAction,
  updateBoardAction,
} from "@/features/boards/actions";
import type { BoardActionState } from "@/features/boards/types";

interface BoardOwnerControlsProps {
  boardId: string;
  initialName: string;
  initialIsPrivate: boolean;
}

const initialState: BoardActionState = {};

export function BoardOwnerControls({
  boardId,
  initialName,
  initialIsPrivate,
}: BoardOwnerControlsProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const boundUpdate = updateBoardAction.bind(null, boardId);
  const [state, formAction, isPending] = useActionState(
    boundUpdate,
    initialState
  );

  async function handleDelete() {
    setIsDeleting(true);
    await deleteBoardAction(boardId);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setIsEditing((prev) => !prev)}
        >
          {isEditing ? "Close edit" : "Edit board"}
        </Button>

        {!confirmDelete ? (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setConfirmDelete(true)}
          >
            Delete board
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              Delete this board?
            </span>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={handleDelete}
            >
              {isDeleting ? "Deleting..." : "Confirm delete"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isDeleting}
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </Button>
          </div>
        )}
      </div>

      {isEditing ? (
        <form
          action={formAction}
          noValidate
          className="max-w-md space-y-4 rounded-xl border border-border bg-muted/30 p-4"
        >
          {state.error ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {state.error}
            </div>
          ) : null}

          {state.message ? (
            <div
              role="status"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            >
              {state.message}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="edit-board-name">Board name</Label>
            <Input
              id="edit-board-name"
              name="name"
              type="text"
              required
              maxLength={80}
              defaultValue={initialName}
              aria-invalid={Boolean(state.fieldErrors?.name)}
            />
            {state.fieldErrors?.name?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.name[0]}
              </p>
            ) : null}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="isPrivate"
              defaultChecked={initialIsPrivate}
              className="size-4 rounded accent-primary"
            />
            <span>Private board (visible only to you)</span>
          </label>

          <Button type="submit" size="sm" disabled={isPending}>
            {isPending ? "Saving..." : "Save board changes"}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
