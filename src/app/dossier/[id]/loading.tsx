import { Skeleton } from "@/components/ui/skeleton";

export default function DossierLoading() {
  return (
    <div className="atlas-page dossier-loading" role="status" aria-label="Loading place details">
      <div className="mb-8 flex items-center justify-between gap-4">
        <Skeleton className="h-9 w-24 animate-pulse rounded-full" />
        <Skeleton className="h-9 w-32 animate-pulse rounded-full" />
      </div>
      <section className="dossier-loading-hero overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <Skeleton className="h-64 w-full animate-pulse md:h-[360px]" />
        <div className="space-y-4 p-6 md:p-8">
          <Skeleton className="h-3 w-32 animate-pulse" />
          <Skeleton className="h-10 w-2/3 animate-pulse" />
          <Skeleton className="h-4 w-1/2 animate-pulse" />
          <div className="flex flex-wrap gap-3 pt-3">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-16 w-28 animate-pulse rounded-xl" />
            ))}
          </div>
        </div>
      </section>
      <div className="mt-8 grid gap-6 lg:grid-cols-2" aria-hidden="true">
        {[0, 1, 2, 3].map((item) => (
          <section key={item} className="dossier-loading-card space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <Skeleton className="h-5 w-40 animate-pulse" />
            <Skeleton className="h-3 w-full animate-pulse" />
            <Skeleton className="h-3 w-5/6 animate-pulse" />
            <Skeleton className="h-3 w-2/3 animate-pulse" />
          </section>
        ))}
      </div>
      <span className="sr-only">Opening your place details…</span>
    </div>
  );
}
