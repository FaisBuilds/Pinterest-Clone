"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signUpAction } from "@/features/auth/actions";
import type { AuthActionState } from "@/features/auth/types";

interface SignUpFormProps {
  nextPath: string;
}

const initialState: AuthActionState = {};

export function SignUpForm({ nextPath }: SignUpFormProps) {
  const [state, formAction, isPending] = useActionState(
    signUpAction,
    initialState
  );

  const loginHref =
    nextPath && nextPath !== "/"
      ? `/login?next=${encodeURIComponent(nextPath)}`
      : "/login";

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">Create your Pinboard account</CardTitle>
        <CardDescription>
          Choose a unique username to build your profile and save pins.
        </CardDescription>
      </CardHeader>

      <form action={formAction} noValidate>
        <input type="hidden" name="next" value={nextPath} />
        <CardContent className="space-y-4">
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

          <div className="space-y-1.5">
            <Label htmlFor="signup-email">Email</Label>
            <Input
              id="signup-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              aria-invalid={Boolean(state.fieldErrors?.email)}
            />
            {state.fieldErrors?.email?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.email[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-username">Username</Label>
            <Input
              id="signup-username"
              name="username"
              type="text"
              autoComplete="username"
              required
              placeholder="e.g. maya_draws"
              aria-invalid={Boolean(state.fieldErrors?.username)}
            />
            <p className="text-xs text-muted-foreground">
              3–30 lowercase letters, numbers, underscores, or hyphens.
            </p>
            {state.fieldErrors?.username?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.username[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-display-name">Display name (optional)</Label>
            <Input
              id="signup-display-name"
              name="displayName"
              type="text"
              autoComplete="name"
              maxLength={80}
              placeholder="Maya Lin"
              aria-invalid={Boolean(state.fieldErrors?.displayName)}
            />
            {state.fieldErrors?.displayName?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.displayName[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-password">Password</Label>
            <Input
              id="signup-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              aria-invalid={Boolean(state.fieldErrors?.password)}
            />
            <p className="text-xs text-muted-foreground">
              At least 8 characters.
            </p>
            {state.fieldErrors?.password?.[0] ? (
              <p className="text-xs text-destructive">
                {state.fieldErrors.password[0]}
              </p>
            ) : null}
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Creating account..." : "Sign up"}
          </Button>
        </CardContent>
      </form>

      <CardFooter className="justify-center text-sm text-muted-foreground">
        <span>
          Already have an account?{" "}
          <Link
            href={loginHref}
            className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
          >
            Log in
          </Link>
        </span>
      </CardFooter>
    </Card>
  );
}
