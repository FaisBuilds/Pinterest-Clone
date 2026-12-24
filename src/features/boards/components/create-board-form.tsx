"use client";

import { useActionState, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createBoardAction } from "@/features/boards/actions";
import type { BoardActionState } from "@/features/boards/types";

interface CreateBoardFormProps {
  pinId?: string;
  defaultOpen?: boolean;
  triggerLabel?: string;
}

const initialState: BoardActionState = {};

export function CreateBoardForm({
  pinId,
  defaultOpen = false,
  triggerLabel = "New board",
}: CreateBoardFormProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const formRef = useRef<HTMLFormElement>(null);

  const [state, formAction, isPending] = useActionState(
    async (prev: BoardActionState, formData: FormData) => {
      const result = await createBoardAction(prev, formData);
      if (result.message) {
        formRef.current?.reset();
      }
      return result;
    },
    initialState
  );

  const idPrefix = pinId ? `pin-board-${pinId.slice(0, 8)}` : "profile-board";

  if (!isOpen) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(true)}
      >
        {triggerLabel}
      </Button>
    );
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      className="space-y-3 rounded-xl border border-border bg-muted/30 p-4"
    >
      {pinId ? <input type="hidden" name="pinId" value={pinId} /> : null}

      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">Create a board</p>
        {!defaultOpen ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setIsOpen(false)}
          >
            Close
          </Button>
        ) : null}
      </div>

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
        <Label htmlFor={`${idPrefix}-name`}>Board name</Label>
        <Input
          id={`${idPrefix}-name`}
          name="name"
          type="text"
          required
          maxLength={80}
          placeholder="e.g. Gouache References"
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
          className="size-4 rounded accent-primary"
        />
        <span>Make this board private (visible only to you)</span>
      </label>

      <Button type="submit" size="sm" disabled={isPending}>
        {isPending
          ? "Creating..."
          : pinId
            ? "Create board & save pin"
            : "Create board"}
      </Button>
    </form>
  );
}
