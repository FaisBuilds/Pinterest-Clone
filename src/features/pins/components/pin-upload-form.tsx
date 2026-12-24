"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createPinAction,
  createPinUploadUrlAction,
} from "@/features/pins/actions";
import type { PinActionState, PinDeclaration } from "@/features/pins/types";
import { createClient } from "@/lib/supabase/client";
import { MAX_PIN_BYTES, MAX_PIN_TAGS } from "@/lib/validation/pins";

const ACCEPTED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const DECLARATION_OPTIONS: ReadonlyArray<{
  value: PinDeclaration;
  label: string;
  description: string;
}> = [
  {
    value: "human_made",
    label: "Human-made",
    description:
      "Created by a human without AI generation. Starts unverified until proof is reviewed.",
  },
  {
    value: "ai",
    label: "AI-generated or AI-edited",
    description: "Created or edited with generative AI tools. Labelled as AI.",
  },
  {
    value: "not_sure",
    label: "Not sure",
    description:
      "Origin is unknown. Starts unverified unless AI metadata is found.",
  },
];

export function PinUploadForm() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [declaration, setDeclaration] = useState<PinDeclaration | "">("");
  const [state, setState] = useState<PinActionState>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    if (!file) {
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }

    if (!ACCEPTED_MIME_TYPES.has(file.type)) {
      setSelectedFile(null);
      setPreviewUrl(null);
      setState({
        error: "Only JPEG, PNG, and WebP images are supported.",
        fieldErrors: {
          image: ["Only JPEG, PNG, and WebP images are supported."],
        },
      });
      return;
    }

    if (file.size > MAX_PIN_BYTES) {
      setSelectedFile(null);
      setPreviewUrl(null);
      setState({
        error: "Image must be 10 MB or smaller.",
        fieldErrors: { image: ["Image must be 10 MB or smaller."] },
      });
      return;
    }

    setState({});
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const fileToUpload =
      selectedFile ?? fileInputRef.current?.files?.[0] ?? null;

    if (!fileToUpload) {
      setState({
        error: "Please choose a JPEG, PNG, or WebP image to upload.",
        fieldErrors: { image: ["Image file is required."] },
      });
      return;
    }

    if (!ACCEPTED_MIME_TYPES.has(fileToUpload.type)) {
      setState({
        error: "Only JPEG, PNG, and WebP images are supported.",
        fieldErrors: {
          image: ["Only JPEG, PNG, and WebP images are supported."],
        },
      });
      return;
    }

    if (fileToUpload.size > MAX_PIN_BYTES) {
      setState({
        error: "Image must be 10 MB or smaller.",
        fieldErrors: { image: ["Image must be 10 MB or smaller."] },
      });
      return;
    }

    if (!declaration) {
      setState({
        error: "Please declare how this image was made.",
        fieldErrors: {
          declaration: ["Please select how this image was made."],
        },
      });
      return;
    }

    setIsSubmitting(true);
    setState({});

    try {
      // Step 1: Request signed upload URL for private `pin-uploads` bucket
      const uploadTarget = await createPinUploadUrlAction({
        fileSize: fileToUpload.size,
        mimeType: fileToUpload.type,
      });

      if (uploadTarget.error || !uploadTarget.path || !uploadTarget.token) {
        setState({
          error: uploadTarget.error ?? "Failed to initialize upload.",
        });
        setIsSubmitting(false);
        return;
      }

      // Step 2: Upload raw image straight from browser to Supabase Storage
      const supabase = createClient();
      const { error: storageError } = await supabase.storage
        .from("pin-uploads")
        .uploadToSignedUrl(
          uploadTarget.path,
          uploadTarget.token,
          fileToUpload,
          { contentType: fileToUpload.type }
        );

      if (storageError) {
        setState({
          error: `Upload failed: ${storageError.message}`,
        });
        setIsSubmitting(false);
        return;
      }

      // Step 3: Finalize on server (magic-byte check, exifr AI check, sharp strip & re-encode)
      const result = await createPinAction({
        stagingPath: uploadTarget.path,
        title,
        description,
        sourceUrl,
        tagsInput,
        declaration,
      });

      // Only reached if action returned validation/runtime error instead of redirecting
      if (result) {
        setState(result);
      }
      setIsSubmitting(false);
    } catch (err) {
      // Next.js redirect() throws a special error that propagates internally;
      // only show a generic error for real unexpected client exceptions.
      if (
        err instanceof Error &&
        (err.message.includes("NEXT_REDIRECT") ||
          ("digest" in err &&
            typeof err.digest === "string" &&
            err.digest.startsWith("NEXT_REDIRECT")))
      ) {
        throw err;
      }
      setState({
        error:
          "Something went wrong while creating your pin. Please try again.",
      });
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle className="text-xl">Upload a new pin</CardTitle>
        <CardDescription>
          Upload a JPEG, PNG, or WebP image up to 10 MB. Location metadata is
          automatically stripped before publishing.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit} noValidate>
        <CardContent className="space-y-6">
          {state.error ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {state.error}
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="pin-image">
              Image (JPEG, PNG, or WebP, max 10 MB)
            </Label>
            <Input
              ref={fileInputRef}
              id="pin-image"
              name="image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              disabled={isSubmitting}
              aria-invalid={Boolean(state.fieldErrors?.image)}
            />
            {state.fieldErrors?.image?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.image[0]}
              </p>
            ) : null}

            {previewUrl ? (
              <div className="overflow-hidden rounded-xl border border-border bg-muted/40 p-2">
                <Image
                  src={previewUrl}
                  alt="Selected pin preview"
                  width={480}
                  height={360}
                  unoptimized
                  className="mx-auto max-h-80 w-auto rounded-lg object-contain"
                />
              </div>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="pin-title">Title</Label>
              <span className="text-xs text-muted-foreground">
                {title.length}/100
              </span>
            </div>
            <Input
              id="pin-title"
              name="title"
              type="text"
              required
              maxLength={100}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              disabled={isSubmitting}
              placeholder="e.g. Gouache botanical study"
              aria-invalid={Boolean(state.fieldErrors?.title)}
            />
            {state.fieldErrors?.title?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.title[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="pin-description">Description (optional)</Label>
              <span className="text-xs text-muted-foreground">
                {description.length}/500
              </span>
            </div>
            <Textarea
              id="pin-description"
              name="description"
              maxLength={500}
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              disabled={isSubmitting}
              placeholder="Share materials, context, or credit."
              aria-invalid={Boolean(state.fieldErrors?.description)}
            />
            {state.fieldErrors?.description?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.description[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pin-source-url">Source link (optional)</Label>
            <Input
              id="pin-source-url"
              name="sourceUrl"
              type="url"
              value={sourceUrl}
              onChange={(event) => setSourceUrl(event.target.value)}
              disabled={isSubmitting}
              placeholder="https://example.com/original-post"
              aria-invalid={Boolean(state.fieldErrors?.sourceUrl)}
            />
            {state.fieldErrors?.sourceUrl?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.sourceUrl[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pin-tags">
              Tags (optional, up to {MAX_PIN_TAGS}, comma-separated)
            </Label>
            <Input
              id="pin-tags"
              name="tags"
              type="text"
              value={tagsInput}
              onChange={(event) => setTagsInput(event.target.value)}
              disabled={isSubmitting}
              placeholder="watercolor, sketchbook, botanical"
              aria-invalid={Boolean(state.fieldErrors?.tags)}
            />
            {state.fieldErrors?.tags?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.tags[0]}
              </p>
            ) : null}
          </div>

          <fieldset className="space-y-2.5">
            <legend className="text-sm font-medium">
              How was this image made? (required)
            </legend>
            <div className="space-y-2">
              {DECLARATION_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-muted/40 has-checked:border-primary has-checked:bg-muted/60"
                >
                  <input
                    type="radio"
                    name="declaration"
                    value={option.value}
                    checked={declaration === option.value}
                    onChange={() => setDeclaration(option.value)}
                    disabled={isSubmitting}
                    className="mt-0.5 size-4 accent-primary"
                  />
                  <span className="space-y-0.5">
                    <span className="block text-sm font-medium">
                      {option.label}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {option.description}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {state.fieldErrors?.declaration?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.declaration[0]}
              </p>
            ) : null}
          </fieldset>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Uploading & publishing..." : "Publish pin"}
          </Button>
        </CardContent>
      </form>
    </Card>
  );
}
