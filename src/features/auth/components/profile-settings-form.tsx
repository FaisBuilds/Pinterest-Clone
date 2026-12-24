"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { updateProfileAction } from "@/features/auth/actions";
import type { AuthActionState, Profile } from "@/features/auth/types";

interface ProfileSettingsFormProps {
  profile: Profile | null;
  email: string;
}

const initialState: AuthActionState = {};

export function ProfileSettingsForm({
  profile,
  email,
}: ProfileSettingsFormProps) {
  const [state, formAction, isPending] = useActionState(
    updateProfileAction,
    initialState
  );
  const [bioLength, setBioLength] = useState(profile?.bio.length ?? 0);

  const initials = (profile?.display_name || profile?.username || email || "U")
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <Card className="w-full max-w-xl">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="space-y-1">
          <CardTitle className="text-xl">Profile settings</CardTitle>
          <CardDescription>
            Manage your public profile details on Pinboard.
          </CardDescription>
        </div>
        {profile ? (
          <Link
            href={`/${profile.username}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            View profile
          </Link>
        ) : null}
      </CardHeader>

      <form action={formAction} noValidate>
        <CardContent className="space-y-5">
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
              className="rounded-lg border border-border bg-muted px-3 py-2 text-sm text-foreground"
            >
              {state.message}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-4">
            <Avatar className="size-16">
              {profile?.avatar_url ? (
                <AvatarImage
                  src={profile.avatar_url}
                  alt={profile.display_name || profile.username}
                />
              ) : null}
              <AvatarFallback className="text-base">{initials}</AvatarFallback>
            </Avatar>

            <div className="min-w-0 flex-1 space-y-1.5">
              <Label htmlFor="settings-avatar">Avatar image</Label>
              <Input
                id="settings-avatar"
                name="avatar"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-invalid={Boolean(state.fieldErrors?.avatar)}
              />
              <p className="text-xs text-muted-foreground">
                JPEG, PNG, or WebP up to 2 MB.
              </p>
              {state.fieldErrors?.avatar?.[0] ? (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.avatar[0]}
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="settings-email">Email</Label>
            <Input
              id="settings-email"
              type="email"
              value={email}
              disabled
              readOnly
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="settings-username">Username</Label>
            <Input
              id="settings-username"
              name="username"
              type="text"
              required
              defaultValue={profile?.username ?? ""}
              aria-invalid={Boolean(state.fieldErrors?.username)}
            />
            <p className="text-xs text-muted-foreground">
              Your profile URL will be /{profile?.username || "username"}.
            </p>
            {state.fieldErrors?.username?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.username[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="settings-display-name">Display name</Label>
            <Input
              id="settings-display-name"
              name="displayName"
              type="text"
              maxLength={80}
              defaultValue={profile?.display_name ?? ""}
              aria-invalid={Boolean(state.fieldErrors?.displayName)}
            />
            {state.fieldErrors?.displayName?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.displayName[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="settings-bio">Bio</Label>
              <span className="text-xs text-muted-foreground">
                {bioLength}/300
              </span>
            </div>
            <Textarea
              id="settings-bio"
              name="bio"
              maxLength={300}
              rows={3}
              defaultValue={profile?.bio ?? ""}
              onChange={(event) => setBioLength(event.target.value.length)}
              placeholder="Tell others what kind of work or references you collect."
              aria-invalid={Boolean(state.fieldErrors?.bio)}
            />
            {state.fieldErrors?.bio?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.bio[0]}
              </p>
            ) : null}
          </div>

          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving..." : "Save changes"}
          </Button>
        </CardContent>
      </form>
    </Card>
  );
}
