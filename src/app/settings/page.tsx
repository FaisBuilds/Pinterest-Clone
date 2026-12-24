import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProfileSettingsForm } from "@/features/auth/components/profile-settings-form";
import { getCurrentProfile, getCurrentUser } from "@/features/auth/data";
import { HumanOnlyToggle } from "@/features/verification/components/human-only-toggle";
import { getHumanOnlyMode } from "@/features/verification/preference";

export const metadata: Metadata = {
  title: "Settings — Pinboard",
};

async function SettingsSection() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=%2Fsettings");
  }

  const [profile, humanOnly] = await Promise.all([
    getCurrentProfile(),
    getHumanOnlyMode(),
  ]);

  return (
    <div className="w-full max-w-xl space-y-6">
      <ProfileSettingsForm profile={profile} email={user.email ?? ""} />

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Feed preferences</CardTitle>
          <CardDescription>
            Control whether you only see pins verified as human-made across
            feeds, search, boards, and profiles.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <HumanOnlyToggle initialEnabled={humanOnly} showHelpText />
        </CardContent>
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center px-4 py-10 sm:px-6">
      <div className="mb-6 w-full max-w-xl">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Update your username, display name, bio, avatar, and feed preferences.
        </p>
      </div>
      <Suspense
        fallback={
          <div className="h-96 w-full max-w-xl animate-pulse rounded-xl bg-muted" />
        }
      >
        <SettingsSection />
      </Suspense>
    </main>
  );
}
