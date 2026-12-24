import { ArrowDown, Lock, ShieldCheck, Sparkles, Tag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { SignUpForm } from "@/features/auth/components/signup-form";
import type { FeedPinItem } from "@/features/search/types";

interface PinterestLandingProps {
  showcasePins: FeedPinItem[];
  exploreSection: React.ReactNode;
}

function getPinAt(pins: FeedPinItem[], index: number): FeedPinItem | undefined {
  if (pins.length === 0) return undefined;
  return pins[index % pins.length];
}

export function PinterestLanding({
  showcasePins,
  exploreSection,
}: PinterestLandingProps) {
  const heroPins = Array.from({ length: 6 }, (_, i) =>
    getPinAt(showcasePins, i)
  );
  const feature1Pins = [getPinAt(showcasePins, 6), getPinAt(showcasePins, 7)];
  const boardPins = [
    getPinAt(showcasePins, 8),
    getPinAt(showcasePins, 9),
    getPinAt(showcasePins, 10),
  ];
  const spotlightPin = getPinAt(showcasePins, 11);
  const backdropPins = Array.from({ length: 15 }, (_, i) =>
    getPinAt(showcasePins, i + 2)
  );

  return (
    <div data-testid="pinterest-landing" className="w-full">
      {/* 1. Hero Section (2026 pinterest.com editorial two-column hero) */}
      <section className="bg-background">
        <div className="mx-auto grid max-w-[1204px] grid-cols-1 items-center gap-10 px-5 pt-6 pb-14 lg:grid-cols-[minmax(0,473px)_minmax(0,1fr)] lg:gap-14 lg:pt-8 lg:pb-20">
          <div className="space-y-7">
            <h1 className="text-[40px] leading-[1.08] font-black tracking-[-0.03em] text-foreground sm:text-[50px]">
              Create the life you love on Pinboard
            </h1>
            <p className="max-w-md text-base leading-relaxed text-foreground/75 sm:text-lg">
              Save visual inspiration, organize private or public boards, and
              switch on Human-Only Mode whenever you want verified human art.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/signup"
                className="inline-flex h-12 items-center justify-center rounded-2xl bg-[#E60023] px-6 text-[15px] font-semibold text-white transition-colors hover:bg-[#cc001f] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                Join Pinboard for free
              </Link>
              <Link
                href="/login"
                className="inline-flex h-12 items-center justify-center rounded-2xl bg-[#E5E5E0] px-6 text-[15px] font-semibold text-black transition-colors hover:bg-[#d6d6d0] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:bg-secondary dark:text-foreground"
              >
                I already have an account
              </Link>
            </div>
            <div>
              <a
                href="#explore-feed"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground/75 transition-colors hover:text-foreground"
              >
                <span>Explore live pins</span>
                <ArrowDown className="size-4" />
              </a>
            </div>
          </div>

          {/* Staggered 6-tile Pinterest hero photo collage */}
          <div className="mx-auto grid w-full max-w-[560px] grid-cols-3 items-start gap-3 sm:gap-4">
            <div className="space-y-3 pt-10 sm:space-y-4 sm:pt-14">
              {heroPins[0] ? (
                <Link
                  href={`/pin/${heroPins[0].id}`}
                  className="block overflow-hidden rounded-3xl bg-muted shadow-md transition-transform duration-300 hover:-translate-y-0.5"
                >
                  <Image
                    src={heroPins[0].imageUrl}
                    alt={heroPins[0].title}
                    width={heroPins[0].width}
                    height={heroPins[0].height}
                    priority
                    className="aspect-3/4 w-full object-cover"
                  />
                </Link>
              ) : null}
              {heroPins[1] ? (
                <Link
                  href={`/pin/${heroPins[1].id}`}
                  className="block overflow-hidden rounded-3xl bg-muted shadow-md transition-transform duration-300 hover:-translate-y-0.5"
                >
                  <Image
                    src={heroPins[1].imageUrl}
                    alt={heroPins[1].title}
                    width={heroPins[1].width}
                    height={heroPins[1].height}
                    priority
                    className="aspect-square w-full object-cover"
                  />
                </Link>
              ) : null}
            </div>

            <div className="space-y-3 sm:space-y-4">
              {heroPins[2] ? (
                <Link
                  href={`/pin/${heroPins[2].id}`}
                  className="block overflow-hidden rounded-3xl bg-muted shadow-lg transition-transform duration-300 hover:-translate-y-0.5"
                >
                  <Image
                    src={heroPins[2].imageUrl}
                    alt={heroPins[2].title}
                    width={heroPins[2].width}
                    height={heroPins[2].height}
                    priority
                    className="aspect-4/5 w-full object-cover"
                  />
                </Link>
              ) : null}
              {heroPins[3] ? (
                <Link
                  href={`/pin/${heroPins[3].id}`}
                  className="block overflow-hidden rounded-3xl bg-muted shadow-md transition-transform duration-300 hover:-translate-y-0.5"
                >
                  <Image
                    src={heroPins[3].imageUrl}
                    alt={heroPins[3].title}
                    width={heroPins[3].width}
                    height={heroPins[3].height}
                    priority
                    className="aspect-3/4 w-full object-cover"
                  />
                </Link>
              ) : null}
            </div>

            <div className="space-y-3 pt-6 sm:space-y-4 sm:pt-8">
              {heroPins[4] ? (
                <Link
                  href={`/pin/${heroPins[4].id}`}
                  className="block overflow-hidden rounded-3xl bg-muted shadow-md transition-transform duration-300 hover:-translate-y-0.5"
                >
                  <Image
                    src={heroPins[4].imageUrl}
                    alt={heroPins[4].title}
                    width={heroPins[4].width}
                    height={heroPins[4].height}
                    priority
                    className="aspect-square w-full object-cover"
                  />
                </Link>
              ) : null}
              {heroPins[5] ? (
                <Link
                  href={`/pin/${heroPins[5].id}`}
                  className="block overflow-hidden rounded-3xl bg-muted shadow-md transition-transform duration-300 hover:-translate-y-0.5"
                >
                  <Image
                    src={heroPins[5].imageUrl}
                    alt={heroPins[5].title}
                    width={heroPins[5].width}
                    height={heroPins[5].height}
                    priority
                    className="aspect-3/4 w-full object-cover"
                  />
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Intro / Value Prop Gradient Banner */}
      <section className="bg-linear-to-b from-[#F6F6F3] to-background px-5 py-16 text-center sm:py-24 dark:from-secondary/40">
        <div className="mx-auto max-w-[720px] space-y-4">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-[46px] sm:leading-[1.12]">
            Bring your favorite ideas to life
          </h2>
          <p className="text-base leading-relaxed text-foreground/80 sm:text-[20px]">
            Unlock visual discovery across 20+ curated categories, save to
            private boards, and filter AI imagery with one click.
          </p>
        </div>
      </section>

      {/* 3. Alternating Editorial Feature Showcases */}
      <section className="mx-auto max-w-[1204px] space-y-20 px-5 pb-20 sm:space-y-24 sm:pb-24">
        {/* Feature 1: Human-Only Mode (Visual Left, Copy Right) */}
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="flex aspect-square max-h-[520px] w-full flex-col justify-center rounded-[32px] bg-[#F6F6F3] p-6 sm:p-10 dark:bg-secondary/40">
            <div className="mx-auto w-full max-w-[360px] space-y-4 rounded-3xl bg-card p-5 shadow-lg ring-1 ring-black/5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
                  <ShieldCheck className="size-3.5" />
                  Human-Only: ON
                </span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-900">
                  Verified human
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {feature1Pins.map((pin, idx) =>
                  pin ? (
                    <div
                      key={pin.id}
                      className="overflow-hidden rounded-2xl bg-muted"
                    >
                      <Image
                        src={pin.imageUrl}
                        alt={pin.title}
                        width={pin.width}
                        height={pin.height}
                        loading="lazy"
                        className="aspect-3/4 w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div
                      key={idx}
                      className="aspect-3/4 rounded-2xl bg-muted"
                    />
                  )
                )}
              </div>
              <p className="text-center text-xs text-muted-foreground">
                IPTC AI metadata check + admin proof verification in Postgres
              </p>
            </div>
          </div>

          <div className="space-y-5 lg:max-w-[440px]">
            <h3 className="text-3xl font-bold tracking-tight text-foreground sm:text-[38px] sm:leading-[1.14]">
              Filter out AI with Human-Only Mode
            </h3>
            <p className="text-base leading-relaxed text-foreground/80 sm:text-[19px]">
              Switch on one header toggle to filter every feed, search, board,
              and profile directly in the database to show only verified human
              work.
            </p>
            <Link
              href="/signup"
              className="inline-flex h-12 items-center justify-center rounded-2xl bg-[#E60023] px-6 text-[15px] font-semibold text-white transition-colors hover:bg-[#cc001f]"
            >
              Join for free
            </Link>
          </div>
        </div>

        {/* Feature 2: Public & Private Boards (Copy Left, Visual Right) */}
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="order-2 space-y-5 lg:order-1 lg:max-w-[440px]">
            <h3 className="text-3xl font-bold tracking-tight text-foreground sm:text-[38px] sm:leading-[1.14]">
              Organize with public &amp; private boards
            </h3>
            <p className="text-base leading-relaxed text-foreground/80 sm:text-[19px]">
              Save ideas into custom moodboards for interiors, fashion, or
              design study—and keep secret boards protected by Row Level
              Security.
            </p>
            <Link
              href="/signup"
              className="inline-flex h-12 items-center justify-center rounded-2xl bg-[#E60023] px-6 text-[15px] font-semibold text-white transition-colors hover:bg-[#cc001f]"
            >
              Start collecting
            </Link>
          </div>

          <div className="order-1 flex aspect-square max-h-[520px] w-full flex-col justify-center rounded-[32px] bg-[#F6F6F3] p-6 sm:p-10 lg:order-2 dark:bg-secondary/40">
            <div className="mx-auto w-full max-w-[380px] overflow-hidden rounded-3xl bg-card p-4 shadow-lg ring-1 ring-black/5">
              <div className="grid h-60 grid-cols-3 gap-1.5 overflow-hidden rounded-2xl">
                <div className="col-span-2 h-full overflow-hidden bg-muted">
                  {boardPins[0] ? (
                    <Image
                      src={boardPins[0].imageUrl}
                      alt={boardPins[0].title}
                      width={boardPins[0].width}
                      height={boardPins[0].height}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="grid h-full grid-rows-2 gap-1.5">
                  <div className="overflow-hidden bg-muted">
                    {boardPins[1] ? (
                      <Image
                        src={boardPins[1].imageUrl}
                        alt={boardPins[1].title}
                        width={boardPins[1].width}
                        height={boardPins[1].height}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="overflow-hidden bg-muted">
                    {boardPins[2] ? (
                      <Image
                        src={boardPins[2].imageUrl}
                        alt={boardPins[2].title}
                        width={boardPins[2].width}
                        height={boardPins[2].height}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between px-1">
                <div>
                  <p className="text-base font-bold text-foreground">
                    Earthy Space Inspo
                  </p>
                  <p className="text-xs text-muted-foreground">
                    24 Pins · Curated board
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-foreground">
                  <Lock className="size-3" />
                  Private
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Feature 3: Visual Discovery & Categories (Visual Left, Copy Right) */}
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="relative flex aspect-square max-h-[520px] w-full items-center justify-center rounded-[32px] bg-[#F6F6F3] p-6 sm:p-10 dark:bg-secondary/40">
            <div className="relative w-full max-w-[290px]">
              <div className="overflow-hidden rounded-3xl bg-muted shadow-xl ring-1 ring-black/10">
                {spotlightPin ? (
                  <Image
                    src={spotlightPin.imageUrl}
                    alt={spotlightPin.title}
                    width={spotlightPin.width}
                    height={spotlightPin.height}
                    loading="lazy"
                    className="aspect-3/4 w-full object-cover"
                  />
                ) : (
                  <div className="aspect-3/4 w-full bg-muted" />
                )}
              </div>

              <span className="absolute top-6 -left-5 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-bold text-black shadow-md">
                <span className="size-2.5 rounded-full bg-[#E60023]" />
                Curated Style
              </span>
              <span className="absolute top-1/2 -right-5 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-bold text-black shadow-md">
                <Sparkles className="size-3.5 text-[#E60023]" />
                20+ Categories
              </span>
              <span className="absolute bottom-6 -left-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-bold text-black shadow-md">
                <Tag className="size-3.5 text-black" />
                Instant Search
              </span>
            </div>
          </div>

          <div className="space-y-5 lg:max-w-[440px]">
            <h3 className="text-3xl font-bold tracking-tight text-foreground sm:text-[38px] sm:leading-[1.14]">
              Discover ideas across 20+ categories
            </h3>
            <p className="text-base leading-relaxed text-foreground/80 sm:text-[19px]">
              Jump into interiors, fashion, handbags, pets, coffee, tech,
              workspace setups, and verified museum art—all searchable by
              keyword and tag.
            </p>
            <a
              href="#explore-feed"
              className="inline-flex h-12 items-center justify-center rounded-2xl bg-[#E60023] px-6 text-[15px] font-semibold text-white transition-colors hover:bg-[#cc001f]"
            >
              Explore trending pins
            </a>
          </div>
        </div>
      </section>

      {/* 4. Live Explore Masonry Feed Section */}
      <section
        id="explore-feed"
        className="mx-auto w-full max-w-[1680px] scroll-mt-24 border-t border-border/60 px-3 py-12 sm:px-5"
      >
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2 px-1">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Explore trending pins
            </h2>
            <p className="text-sm text-muted-foreground">
              Browse live pins by category or switch on Human-Only Mode in the
              header
            </p>
          </div>
        </div>
        {exploreSection}
      </section>

      {/* 5. Bottom Full-Bleed Masonry Sign-Up Section */}
      <section className="relative overflow-hidden bg-[#1a1a18] px-5 py-16 sm:py-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 grid grid-cols-3 gap-3 opacity-45 sm:grid-cols-5"
        >
          {backdropPins.map((pin, idx) =>
            pin ? (
              <div
                key={`${pin.id}-${idx}`}
                className="overflow-hidden rounded-2xl bg-neutral-800"
              >
                <Image
                  src={pin.imageUrl}
                  alt=""
                  width={pin.width}
                  height={pin.height}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div key={idx} className="rounded-2xl bg-neutral-800" />
            )
          )}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#242421]/60"
        />

        <div className="relative mx-auto grid max-w-[1140px] grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="space-y-4 text-center lg:text-left">
            <h2 className="text-4xl leading-[1.06] font-bold tracking-tight text-white sm:text-[60px]">
              Sign up to get your ideas
            </h2>
            <p className="mx-auto max-w-md text-base text-white/85 lg:mx-0 sm:text-lg">
              Create boards, upload your own artwork, and experience a cleaner
              visual discovery feed.
            </p>
          </div>

          <div className="mx-auto w-full max-w-md rounded-[32px] bg-background p-2 shadow-2xl">
            <SignUpForm nextPath="/" />
          </div>
        </div>
      </section>

      {/* 6. Pure Black Pinterest-Style Footer Band */}
      <section
        aria-label="Pinboard links"
        className="bg-black px-6 py-16 text-white sm:px-12"
      >
        <div className="mx-auto grid max-w-[1204px] grid-cols-1 gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex size-9 items-center justify-center rounded-full bg-[#E60023] text-base font-extrabold text-white">
                P
              </span>
              <span className="text-2xl font-bold tracking-tight">
                Pinboard
              </span>
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-white/70">
              Visual discovery student project with Human-Only Mode. Built with
              Next.js, Tailwind CSS, and Supabase. Not affiliated with
              Pinterest.
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-bold text-white">Explore</p>
            <ul className="space-y-2 text-white/75">
              <li>
                <a href="#explore-feed" className="hover:text-white">
                  Trending feed
                </a>
              </li>
              <li>
                <Link href="/?category=interior" className="hover:text-white">
                  Interior design
                </Link>
              </li>
              <li>
                <Link href="/?category=fashion" className="hover:text-white">
                  Women &amp; fashion
                </Link>
              </li>
              <li>
                <Link href="/search" className="hover:text-white">
                  Search pins
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-bold text-white">Account</p>
            <ul className="space-y-2 text-white/75">
              <li>
                <Link href="/signup" className="hover:text-white">
                  Create account
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white">
                  Log in
                </Link>
              </li>
              <li>
                <Link href="/create" className="hover:text-white">
                  Upload a pin
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-bold text-white">Human-Only Mode</p>
            <ul className="space-y-2 text-white/75">
              <li>IPTC AI metadata check</li>
              <li>Single proof review</li>
              <li>Postgres RLS security</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
