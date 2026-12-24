import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentProfile, getCurrentUser } from "@/features/auth/data";
import { AdminReviewCard } from "@/features/verification/components/admin-review-card";
import { getPendingVerificationRequests } from "@/features/verification/data";
import { HUMAN_ONLY_LIMITATION_TEXT } from "@/lib/validation/verification";

export const metadata: Metadata = {
  title: "Admin Review Queue — Pinboard",
};

async function AdminReviewSection() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=%2Fadmin%2Freview");
  }

  const profile = await getCurrentProfile();
  if (profile?.role !== "admin") {
    return (
      <div
        data-testid="admin-access-denied"
        className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-12 text-center"
      >
        <h2 className="text-lg font-semibold">Access denied</h2>
        <p className="text-sm text-muted-foreground">
          You need an admin account to review verification requests.
        </p>
        <Link
          href="/"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Back to home
        </Link>
      </div>
    );
  }

  const pendingItems = await getPendingVerificationRequests();

  if (pendingItems.length === 0) {
    return (
      <div
        data-testid="admin-queue-empty"
        className="mx-auto flex max-w-md flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-14 text-center"
      >
        <h2 className="text-lg font-semibold">Queue is clear</h2>
        <p className="text-sm text-muted-foreground">
          There are no pending verification requests to review right now.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {pendingItems.map((item) => (
        <AdminReviewCard key={item.id} item={item} />
      ))}
    </div>
  );
}

export default function AdminReviewPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Verification review queue
        </h1>
        <p className="text-sm text-muted-foreground">
          {HUMAN_ONLY_LIMITATION_TEXT}
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-64 w-full animate-pulse rounded-xl bg-muted" />
        }
      >
        <AdminReviewSection />
      </Suspense>
    </main>
  );
}
