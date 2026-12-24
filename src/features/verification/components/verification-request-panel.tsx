"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { PinStatus } from "@/features/pins/types";
import {
  createProofUploadUrlAction,
  submitVerificationRequestAction,
} from "@/features/verification/actions";
import type {
  PinVerificationRequest,
  VerificationActionState,
} from "@/features/verification/types";
import { createClient } from "@/lib/supabase/client";
import { MAX_PIN_BYTES } from "@/lib/validation/pins";
import { HUMAN_ONLY_LIMITATION_TEXT } from "@/lib/validation/verification";

interface VerificationRequestPanelProps {
  pinId: string;
  pinStatus: PinStatus;
  existingRequest: PinVerificationRequest | null;
}

const ACCEPTED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function VerificationRequestPanel({
  pinId,
  pinStatus,
  existingRequest,
}: VerificationRequestPanelProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<VerificationActionState>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (existingRequest) {
    return (
      <section
        data-testid="verification-status-card"
        className="space-y-2 rounded-xl border border-border bg-muted/30 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium">Human verification</h2>
          {existingRequest.state === "pending" ? (
            <Badge variant="secondary">Pending review</Badge>
          ) : existingRequest.state === "approved" ? (
            <Badge variant="default">Approved</Badge>
          ) : (
            <Badge variant="destructive">Rejected</Badge>
          )}
        </div>

        {existingRequest.state === "pending" ? (
          <p className="text-xs text-muted-foreground">
            Your proof image has been submitted and is waiting for admin review.
          </p>
        ) : null}

        {existingRequest.state === "approved" ? (
          <p className="text-xs text-muted-foreground">
            An admin approved your proof. This pin now displays the Verified
            human badge and appears when Human-Only Mode is on.
          </p>
        ) : null}

        {existingRequest.state === "rejected" ? (
          <div className="space-y-1.5 text-xs">
            <p className="text-destructive">
              <span className="font-medium">Rejection reason: </span>
              {existingRequest.reason ?? "Proof could not be verified."}
            </p>
            <p className="text-muted-foreground">
              Each pin may submit one verification request (resubmission is not
              supported).
            </p>
          </div>
        ) : null}
      </section>
    );
  }

  if (pinStatus !== "unverified") {
    return null;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fileToUpload =
      selectedFile ?? fileInputRef.current?.files?.[0] ?? null;

    if (!fileToUpload) {
      setState({ error: "Please choose one proof image to submit." });
      return;
    }

    if (!ACCEPTED_MIME_TYPES.has(fileToUpload.type)) {
      setState({
        error: "Only JPEG, PNG, and WebP proof images are allowed.",
      });
      return;
    }

    if (fileToUpload.size > MAX_PIN_BYTES) {
      setState({ error: "Proof image must be 10 MB or smaller." });
      return;
    }

    setIsSubmitting(true);
    setState({});

    try {
      const uploadTarget = await createProofUploadUrlAction({
        pinId,
        fileSize: fileToUpload.size,
        mimeType: fileToUpload.type,
      });

      if (uploadTarget.error || !uploadTarget.path || !uploadTarget.token) {
        setState({
          error: uploadTarget.error ?? "Failed to prepare proof upload.",
        });
        setIsSubmitting(false);
        return;
      }

      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from("proofs")
        .uploadToSignedUrl(
          uploadTarget.path,
          uploadTarget.token,
          fileToUpload,
          { contentType: fileToUpload.type }
        );

      if (uploadError) {
        setState({ error: `Proof upload failed: ${uploadError.message}` });
        setIsSubmitting(false);
        return;
      }

      const result = await submitVerificationRequestAction({
        pinId,
        proofPath: uploadTarget.path,
        note,
      });

      setState(result);
      setIsSubmitting(false);

      if (result.message) {
        router.refresh();
      }
    } catch {
      setState({
        error: "Something went wrong while submitting your proof.",
      });
      setIsSubmitting(false);
    }
  }

  return (
    <section
      data-testid="verification-request-form"
      className="space-y-3 rounded-xl border border-border bg-muted/30 p-4"
    >
      <div className="space-y-1">
        <h2 className="text-sm font-medium">Request Verified human badge</h2>
        <p className="text-xs text-muted-foreground">
          Submit one private proof image (sketch, work-in-progress, or original
          photo). Proof files are visible only to you and admins. Each pin may
          submit once.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-3">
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
          <Label htmlFor="proof-image">
            Proof image (JPEG, PNG, or WebP, max 10 MB)
          </Label>
          <Input
            ref={fileInputRef}
            id="proof-image"
            name="proof"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={isSubmitting}
            onChange={(event) =>
              setSelectedFile(event.target.files?.[0] ?? null)
            }
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="proof-note">Note for reviewer (optional)</Label>
          <Textarea
            id="proof-note"
            name="note"
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            disabled={isSubmitting}
            placeholder="Describe your process or proof photo."
          />
        </div>

        <p className="text-xs text-muted-foreground">
          {HUMAN_ONLY_LIMITATION_TEXT}
        </p>

        <Button type="submit" size="sm" disabled={isSubmitting}>
          {isSubmitting ? "Submitting proof..." : "Submit proof for review"}
        </Button>
      </form>
    </section>
  );
}
