export default function PinDetailLoading() {
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="size-10 animate-pulse rounded-full bg-muted" />
        <div className="grid grid-cols-1 overflow-hidden rounded-[32px] bg-card shadow-[0_6px_36px_rgba(0,0,0,0.08)] ring-1 ring-black/5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="flex min-h-[420px] items-center justify-center bg-muted/40 p-6 sm:min-h-[540px]">
            <div className="h-[380px] w-full max-w-md animate-pulse rounded-2xl bg-muted sm:h-[480px]" />
          </div>
          <div className="flex flex-col gap-5 p-6 sm:p-8">
            <div className="flex items-center justify-between">
              <div className="h-7 w-28 animate-pulse rounded-full bg-muted" />
              <div className="h-10 w-20 animate-pulse rounded-full bg-muted" />
            </div>
            <div className="space-y-3 pt-2">
              <div className="h-8 w-4/5 animate-pulse rounded-xl bg-muted" />
              <div className="h-4 w-full animate-pulse rounded-lg bg-muted" />
              <div className="h-4 w-2/3 animate-pulse rounded-lg bg-muted" />
            </div>
            <div className="flex items-center gap-3 pt-2">
              <div className="size-10 animate-pulse rounded-full bg-muted" />
              <div className="space-y-2">
                <div className="h-4 w-32 animate-pulse rounded bg-muted" />
                <div className="h-3 w-20 animate-pulse rounded bg-muted" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <div className="h-6 w-20 animate-pulse rounded-full bg-muted" />
              <div className="h-6 w-24 animate-pulse rounded-full bg-muted" />
              <div className="h-6 w-16 animate-pulse rounded-full bg-muted" />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
