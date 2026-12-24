import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/features/auth/data";
import { PinUploadForm } from "@/features/pins/components/pin-upload-form";

export const metadata: Metadata = {
  title: "Create pin — Pinboard",
};

async function CreatePinSection() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=%2Fcreate");
  }

  return <PinUploadForm />;
}

export default function CreatePage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center px-4 py-10 sm:px-6">
      <div className="mb-6 w-full max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight">Create pin</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Share an image with title, description, tags, and origin declaration.
        </p>
      </div>
      <Suspense
        fallback={
          <div className="h-[520px] w-full max-w-2xl animate-pulse rounded-xl bg-muted" />
        }
      >
        <CreatePinSection />
      </Suspense>
    </main>
  );
}
