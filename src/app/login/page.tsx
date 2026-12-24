import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/features/auth/components/login-form";
import { sanitizeNextPath } from "@/lib/validation/auth";

export const metadata: Metadata = {
  title: "Log in — Pinboard",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

async function LoginSection({ searchParams }: LoginPageProps) {
  const resolved = await searchParams;
  const rawNext = Array.isArray(resolved.next)
    ? resolved.next[0]
    : resolved.next;
  const nextPath = sanitizeNextPath(rawNext, "/");

  return <LoginForm nextPath={nextPath} />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <Suspense
        fallback={
          <div className="h-80 w-full max-w-md animate-pulse rounded-xl bg-muted" />
        }
      >
        <LoginSection searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
