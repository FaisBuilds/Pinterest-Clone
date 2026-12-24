interface PinGridSkeletonProps {
  count?: number;
}

const SKELETON_ASPECT_CLASSES = [
  "aspect-3/4",
  "aspect-4/5",
  "aspect-square",
  "aspect-2/3",
  "aspect-4/3",
  "aspect-3/5",
] as const;

export function PinGridSkeleton({ count = 12 }: PinGridSkeletonProps) {
  return (
    <div
      role="status"
      aria-label="Loading pins"
      className="columns-2 gap-4 sm:columns-3 md:columns-4 lg:columns-5 xl:columns-6"
    >
      {Array.from({ length: count }).map((_, index) => {
        const aspectClass =
          SKELETON_ASPECT_CLASSES[index % SKELETON_ASPECT_CLASSES.length] ??
          "aspect-4/5";
        return (
          <div key={index} className="mb-4 break-inside-avoid">
            <div
              className={`${aspectClass} w-full animate-pulse rounded-2xl bg-muted`}
            />
            <div className="space-y-1.5 px-1 pt-2">
              <div className="h-3.5 w-3/4 animate-pulse rounded-full bg-muted" />
              <div className="h-3 w-1/2 animate-pulse rounded-full bg-muted" />
            </div>
          </div>
        );
      })}
      <span className="sr-only">Loading pins...</span>
    </div>
  );
}
