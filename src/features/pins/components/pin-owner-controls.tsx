"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { deletePinAction, updatePinAction } from "@/features/pins/actions";
import type { PinActionState } from "@/features/pins/types";
import { MAX_PIN_TAGS } from "@/lib/validation/pins";

interface PinOwnerControlsProps {
  pinId: string;
  initialTitle: string;
  initialDescription: string;
  initialSourceUrl: string | null;
  initialTags: string[];
  canEdit: boolean;
  canDelete: boolean;
}

const initialState: PinActionState = {};

export function PinOwnerControls({
  pinId,
  initialTitle,
  initialDescription,
  initialSourceUrl,
  initialTags,
  canEdit,
  canDelete,
}: PinOwnerControlsProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const boundUpdateAction = updatePinAction.bind(null, pinId);
  const [state, formAction, isPending] = useActionState(
    boundUpdateAction,
    initialState
  );

  if (!canEdit && !canDelete) {
    return null;
  }

  async function handleDelete() {
    setIsDeleting(true);
    await deletePinAction(pinId);
  }

  return (
    <div className="space-y-4 border-t border-border pt-4">
      <div className="flex flex-wrap items-center gap-2">
        {canEdit ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsEditing((prev) => !prev)}
          >
            {isEditing ? "Close edit" : "Edit pin"}
          </Button>
        ) : null}

        {canDelete && !confirmDelete ? (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setConfirmDelete(true)}
          >
            Delete pin
          </Button>
        ) : null}

        {canDelete && confirmDelete ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              Permanently delete this pin?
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
        ) : null}
      </div>

      {canEdit && isEditing ? (
        <form
          action={formAction}
          noValidate
          className="space-y-4 rounded-xl border border-border bg-muted/30 p-4"
        >
          <p className="text-xs text-muted-foreground">
            You can edit details and tags. Replacing a pin&apos;s image is not
            allowed—upload a new pin instead.
          </p>

          {state.error ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {state.error}
            </div>
          ) : null}

          {state.message ? (
            <div
              role="status"
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
            >
              {state.message}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="edit-pin-title">Title</Label>
            <Input
              id="edit-pin-title"
              name="title"
              type="text"
              required
              maxLength={100}
              defaultValue={initialTitle}
              aria-invalid={Boolean(state.fieldErrors?.title)}
            />
            {state.fieldErrors?.title?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.title[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-pin-description">Description</Label>
            <Textarea
              id="edit-pin-description"
              name="description"
              maxLength={500}
              rows={3}
              defaultValue={initialDescription}
              aria-invalid={Boolean(state.fieldErrors?.description)}
            />
            {state.fieldErrors?.description?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.description[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-pin-source-url">Source link</Label>
            <Input
              id="edit-pin-source-url"
              name="sourceUrl"
              type="url"
              defaultValue={initialSourceUrl ?? ""}
              placeholder="https://example.com"
              aria-invalid={Boolean(state.fieldErrors?.sourceUrl)}
            />
            {state.fieldErrors?.sourceUrl?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.sourceUrl[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-pin-tags">
              Tags (up to {MAX_PIN_TAGS}, comma-separated)
            </Label>
            <Input
              id="edit-pin-tags"
              name="tags"
              type="text"
              defaultValue={initialTags.join(", ")}
              aria-invalid={Boolean(state.fieldErrors?.tags)}
            />
            {state.fieldErrors?.tags?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.tags[0]}
              </p>
            ) : null}
          </div>

          <Button type="submit" size="sm" disabled={isPending}>
            {isPending ? "Saving..." : "Save pin changes"}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
