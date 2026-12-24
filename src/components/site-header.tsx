import { Home, PlusSquare, Search, Settings, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { logoutAction } from "@/features/auth/actions";
import { getCurrentProfile, getCurrentUser } from "@/features/auth/data";
import { HumanOnlyToggle } from "@/features/verification/components/human-only-toggle";
import { getHumanOnlyMode } from "@/features/verification/preference";

function getInitials(label: string): string {
  const cleaned = label.trim();
  if (!cleaned) return "U";
  return cleaned.slice(0, 2).toUpperCase();
}

function PinboardLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Pinboard"
      className="flex shrink-0 items-center gap-2 rounded-full p-1 text-base font-bold tracking-tight transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <span
        aria-hidden="true"
        className="inline-flex size-9 items-center justify-center rounded-full bg-primary text-base font-extrabold text-primary-foreground shadow-xs"
      >
        P
      </span>
      {!compact ? <span className="pr-1.5">Pinboard</span> : null}
    </Link>
  );
}

async function LeftRailLinks() {
  const user = await getCurrentUser();
  const profile = user ? await getCurrentProfile() : null;
  const isAdmin = profile?.role === "admin";

  return (
    <>
      <div className="flex flex-col items-center gap-3">
        <Link
          href="/"
          title="Home feed"
          aria-label="Home feed"
          className="inline-flex size-12 items-center justify-center rounded-2xl text-foreground transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Home className="size-5" strokeWidth={2.2} />
        </Link>
        <Link
          href="/create"
          title="Create pin"
          aria-label="Create pin"
          className="inline-flex size-12 items-center justify-center rounded-2xl text-foreground transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <PlusSquare className="size-5" strokeWidth={2.2} />
        </Link>
        {isAdmin ? (
          <Link
            href="/admin/review"
            title="Admin review queue"
            aria-label="Admin review queue"
            className="inline-flex size-12 items-center justify-center rounded-2xl text-foreground transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <ShieldAlert className="size-5" strokeWidth={2.2} />
          </Link>
        ) : null}
      </div>

      {user ? (
        <Link
          href="/settings"
          title="Settings"
          aria-label="Settings"
          className="inline-flex size-12 items-center justify-center rounded-2xl text-foreground transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Settings className="size-5" strokeWidth={2.2} />
        </Link>
      ) : (
        <div className="size-12" aria-hidden="true" />
      )}
    </>
  );
}

async function HeaderAuthNav() {
  const [user, humanOnly] = await Promise.all([
    getCurrentUser(),
    getHumanOnlyMode(),
  ]);

  if (!user) {
    return (
      <div className="flex items-center gap-1.5 sm:gap-2">
        <HumanOnlyToggle initialEnabled={humanOnly} />
        <Link
          href="/login"
          className={buttonVariants({ variant: "default", size: "sm" })}
        >
          Log in
        </Link>
        <Link
          href="/signup"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          Sign up
        </Link>
      </div>
    );
  }

  const profile = await getCurrentProfile();
  const displayLabel = profile?.display_name || profile?.username || "Profile";
  const profileHref = profile ? `/${profile.username}` : "/settings";
  const isAdmin = profile?.role === "admin";

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <HumanOnlyToggle initialEnabled={humanOnly} />
      <Link
        href="/create"
        className={`${buttonVariants({ variant: "default", size: "sm" })} md:hidden`}
      >
        Create
      </Link>
      {isAdmin ? (
        <Link
          href="/admin/review"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          Admin
        </Link>
      ) : null}
      <Link
        href={profileHref}
        className="flex items-center gap-2 rounded-full p-1 pr-2.5 text-sm font-semibold transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Avatar size="default">
          {profile?.avatar_url ? (
            <AvatarImage src={profile.avatar_url} alt={displayLabel} />
          ) : null}
          <AvatarFallback className="bg-secondary font-semibold text-foreground">
            {getInitials(displayLabel)}
          </AvatarFallback>
        </Avatar>
        <span className="hidden max-w-28 truncate lg:inline">
          {profile ? `@${profile.username}` : "Profile"}
        </span>
      </Link>
      <Link
        href="/settings"
        className={`${buttonVariants({ variant: "ghost", size: "sm" })} hidden sm:inline-flex`}
      >
        Settings
      </Link>
      <form action={logoutAction}>
        <Button type="submit" variant="ghost" size="sm">
          Log out
        </Button>
      </form>
    </div>
  );
}

function HeaderAuthNavFallback() {
  return (
    <div className="flex items-center gap-2" aria-label="Loading account menu">
      <div className="h-9 w-28 animate-pulse rounded-full bg-muted" />
      <div className="h-9 w-16 animate-pulse rounded-full bg-muted" />
    </div>
  );
}

export function SiteHeader() {
  return (
    <>
      {/* Pinterest-style slim fixed left icon rail on desktop */}
      <aside
        aria-label="Primary sidebar"
        className="fixed inset-y-0 left-0 z-50 hidden w-[72px] flex-col items-center justify-between border-r border-sidebar-border bg-sidebar py-4 md:flex"
      >
        <div className="flex flex-col items-center gap-5">
          <PinboardLogo compact />
          <Suspense
            fallback={
              <div className="flex flex-col items-center gap-3">
                <div className="size-12 animate-pulse rounded-2xl bg-muted" />
                <div className="size-12 animate-pulse rounded-2xl bg-muted" />
              </div>
            }
          >
            <LeftRailLinks />
          </Suspense>
        </div>
      </aside>

      {/* Sticky top search + account header */}
      <header className="sticky top-0 z-40 bg-background/95 backdrop-blur md:pl-[72px]">
        <div className="mx-auto flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:flex-nowrap sm:gap-3 sm:px-6">
          <div className="md:hidden">
            <PinboardLogo />
          </div>

          <form
            action="/search"
            method="GET"
            role="search"
            className="order-3 flex w-full items-center gap-2 sm:order-2 sm:flex-1"
          >
            <div className="relative flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="search"
                name="q"
                aria-label="Search pins"
                placeholder="Search for ideas, styles, or tags..."
                className="h-11 w-full rounded-full bg-secondary pr-4 pl-11 text-sm font-normal text-foreground transition-colors outline-none placeholder:text-muted-foreground hover:bg-[#e1e1e1] focus-visible:bg-background focus-visible:ring-4 focus-visible:ring-ring/30 dark:hover:bg-secondary/80"
              />
            </div>
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              className="sr-only focus:not-sr-only"
            >
              Search
            </Button>
          </form>

          <nav
            aria-label="Account navigation"
            className="order-2 shrink-0 sm:order-3"
          >
            <Suspense fallback={<HeaderAuthNavFallback />}>
              <HeaderAuthNav />
            </Suspense>
          </nav>
        </div>
      </header>
    </>
  );
}
