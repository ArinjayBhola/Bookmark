import { Skeleton } from "@/components/ui/skeleton";

export default function ArchiveLoading() {
  return (
    <div
      className="atlas-page archive-page space-y-8"
      role="status"
      aria-label="Loading saved places"
    >
      <div className="space-y-4">
        <Skeleton className="h-3 w-28 animate-pulse" />
        <Skeleton className="h-11 w-72 max-w-full animate-pulse" />
        <Skeleton className="h-4 w-full max-w-xl animate-pulse" />
      </div>
      <div className="archive-toolbar grid gap-4 md:grid-cols-[minmax(0,1fr)_220px_auto]">
        <Skeleton className="h-11 w-full animate-pulse" />
        <Skeleton className="h-11 w-full animate-pulse" />
        <Skeleton className="h-11 w-28 animate-pulse" />
      </div>
      <div className="space-y-3" aria-hidden="true">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="archive-loading-row flex items-center gap-5">
            <Skeleton className="h-24 w-32 shrink-0 animate-pulse rounded-xl" />
            <div className="min-w-0 flex-1 space-y-3">
              <Skeleton className="h-5 w-2/5 animate-pulse" />
              <Skeleton className="h-3 w-1/3 animate-pulse" />
              <Skeleton className="h-3 w-4/5 animate-pulse" />
            </div>
            <Skeleton className="hidden h-9 w-20 animate-pulse sm:block" />
          </div>
        ))}
      </div>
      <span className="sr-only">Opening your saved places…</span>
    </div>
  );
}
