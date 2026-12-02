import { Skeleton } from "@/components/ui/skeleton";
export default function Loading() {
  return (
    <div
      className="atlas-page space-y-7"
      role="status"
      aria-label="Loading page"
    >
      <span className="text-sm text-[var(--muted)]">Opening your atlas…</span>
      <Skeleton className="h-9 w-2/3 max-w-sm" />
      <Skeleton className="h-5 w-full max-w-lg" />
      <div className="space-y-4 pt-8">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    </div>
  );
}
