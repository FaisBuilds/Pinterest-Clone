"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewVerificationRequestAction } from "@/features/verification/actions";
import type { AdminPendingVerificationItem } from "@/features/verification/types";

interface AdminReviewCardProps {
  item: AdminPendingVerificationItem;
}

export function AdminReviewCard({ item }: AdminReviewCardProps) {
  const router = useRouter();
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleDecision(decision: "approved" | "rejected") {
    setError(null);
    if (decision === "rejected" && reason.trim().length === 0) {
      setError("Please enter a rejection reason.");
      return;
    }

    startTransition(async () => {
      const result = await reviewVerificationRequestAction({
        requestId: item.id,
        decision,
        reason: decision === "rejected" ? reason : undefined,
      });

      if (result.error) {
        setError(result.error);
        return;
      }

      router.refresh();
    });
  }

  return (
    <Card data-testid={`admin-review-card-${item.pin.id}`}>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/pin/${item.pin.id}`}
            className="underline underline-offset-4 hover:text-primary"
          >
            {item.pin.title}
          </Link>
          <Link
            href={`/${item.creator.username}`}
            className="text-xs font-normal text-muted-foreground hover:text-foreground"
          >
            @{item.creator.username}
          </Link>
        </CardTitle>
        <CardDescription>
          {item.note ? `Creator note: ${item.note}` : "No note provided."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              Pin image
            </p>
            <div className="overflow-hidden rounded-lg border border-border bg-muted/40 p-2">
              <Image
                src={item.pin.imageUrl}
                alt={item.pin.title}
                width={item.pin.width}
                height={item.pin.height}
                className="mx-auto max-h-64 w-auto rounded object-contain"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              Private proof image
            </p>
            <div className="overflow-hidden rounded-lg border border-border bg-muted/40 p-2">
              {item.proofSignedUrl ? (
                <Image
                  src={item.proofSignedUrl}
                  alt={`Proof for ${item.pin.title}`}
                  width={480}
                  height={360}
                  unoptimized
                  className="mx-auto max-h-64 w-auto rounded object-contain"
                />
              ) : (
                <p className="py-12 text-center text-xs text-muted-foreground">
                  Proof preview unavailable.
                </p>
              )}
            </div>
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {error}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            disabled={isPending}
            onClick={() => handleDecision("approved")}
          >
            {isPending ? "Saving..." : "Approve"}
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isPending}
            onClick={() => setShowRejectForm((prev) => !prev)}
          >
            {showRejectForm ? "Cancel reject" : "Reject"}
          </Button>
        </div>

        {showRejectForm ? (
          <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
            <Label htmlFor={`reject-reason-${item.id}`}>
              Rejection reason (required)
            </Label>
            <Textarea
              id={`reject-reason-${item.id}`}
              rows={2}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              disabled={isPending}
              placeholder="Explain why the proof could not be approved."
            />
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isPending}
              onClick={() => handleDecision("rejected")}
            >
              Confirm reject
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
