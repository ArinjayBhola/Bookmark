import { Skeleton } from "@/components/ui/skeleton";
export default function Loading() {
  return (
    <div className="atlas-map-loading" role="status" aria-label="Loading your places map">
      <aside className="atlas-map-loading-panel">
        <div className="space-y-3 border-b border-[var(--border)] p-6">
          <Skeleton className="h-2.5 w-24 animate-pulse" />
          <Skeleton className="h-8 w-48 animate-pulse" />
          <Skeleton className="h-3 w-56 max-w-full animate-pulse" />
          <Skeleton className="mt-5 h-11 w-full animate-pulse rounded-xl" />
          <Skeleton className="mt-4 h-3 w-28 animate-pulse" />
        </div>
        <div className="divide-y divide-[var(--border)]">
          {[0, 1, 2, 3, 4].map((item) => (
            <div key={item} className="flex items-center gap-3.5 px-5 py-3.5">
              <Skeleton className="size-[68px] shrink-0 animate-pulse rounded-xl" />
              <div className="min-w-0 flex-1 space-y-2.5">
                <Skeleton className="h-4 w-3/4 animate-pulse" />
                <Skeleton className="h-3 w-1/2 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </aside>
      <div className="atlas-map-loading-canvas" aria-hidden="true">
        <div className="atlas-map-loading-pin atlas-map-loading-pin-one" />
        <div className="atlas-map-loading-pin atlas-map-loading-pin-two" />
        <div className="atlas-map-loading-pin atlas-map-loading-pin-three" />
        <Skeleton className="absolute bottom-7 right-7 h-12 w-12 animate-pulse rounded-xl" />
      </div>
      <span className="sr-only">Opening your places on the map…</span>
    </div>
  );
}
