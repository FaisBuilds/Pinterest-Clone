import type { Metadata } from "next";
import { Suspense } from "react";
import { SignUpForm } from "@/features/auth/components/signup-form";
import { sanitizeNextPath } from "@/lib/validation/auth";

export const metadata: Metadata = {
  title: "Sign up — Pinboard",
};

interface SignUpPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

async function SignUpSection({ searchParams }: SignUpPageProps) {
  const resolved = await searchParams;
  const rawNext = Array.isArray(resolved.next)
    ? resolved.next[0]
    : resolved.next;
  const nextPath = sanitizeNextPath(rawNext, "/");

  return <SignUpForm nextPath={nextPath} />;
}

export default function SignUpPage({ searchParams }: SignUpPageProps) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <Suspense
        fallback={
          <div className="h-96 w-full max-w-md animate-pulse rounded-xl bg-muted" />
        }
      >
        <SignUpSection searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
