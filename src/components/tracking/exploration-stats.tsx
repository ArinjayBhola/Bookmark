"use client";
import Image from "next/image";

import * as React from "react";
import Link from "next/link";
import { discoveryFallbackImage, getMediaUrl } from "@/lib/media";
import { invalidateDiscoveryQueries } from "@/lib/query-client";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Mountain,
  Search,
  Trash2,
  Plus,
} from "lucide-react";
import { deleteDiscovery } from "@/app/actions/discovery";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { EmptyState, SectionHeader } from "@/components/ui/surface";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { FileType } from "@/db/enums";

interface MediaItem {
  name: string;
  fileType: FileType | string;
  url: string;
  key?: string;
  size?: number;
  mimeType?: string;
  id?: string;
}

interface DiscoveryChronologyItem {
  id: string;
  name: string;
  localName?: string | null;
  region?: string | null;
  state?: string | null;
  country?: string | null;
  elevation?: number | null;
  createdAt: Date | string;
  whySaved?: string | null;
  expeditionDreams?: string | null;
  externalLinks?: string[] | null;
  media?: MediaItem[];
  [key: string]: unknown;
}

interface ExplorationStatsData {
  total: number;
  statusCounts: Record<string, number>;
  difficultyCounts: Record<string, number>;
  regionCounts: Record<string, number>;
  totalAltitudeGain: number;
  highestElevation: number;
}

interface DiscoveriesPageData {
  items: DiscoveryChronologyItem[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export function ExplorationStats({
  stats,
  discoveriesPage,
  search,
  region,
}: {
  stats: ExplorationStatsData;
  discoveriesPage: DiscoveriesPageData;
  search: string;
  region: string;
}) {
  const [deleteConfirmItem, setDeleteConfirmItem] = React.useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deletePending, setDeletePending] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState("");
  const [optimisticDeletedIds, setOptimisticDeletedIds] = React.useState<
    string[]
  >([]);
  const [searchText, setSearchText] = React.useState(search);
  const [previousSearch, setPreviousSearch] = React.useState(search);
  if (previousSearch !== search) {
    setPreviousSearch(search);
    setSearchText(search);
  }
  const [isPending, startTransition] = React.useTransition();
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();

  React.useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (searchText === search) return;
      startTransition(() => {
        const params = new URLSearchParams();
        if (region !== "ALL") params.set("region", region);
        if (searchText.trim()) params.set("search", searchText.trim());
        router.replace(
          `${pathname}${params.toString() ? `?${params.toString()}` : ""}`,
        );
      });
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [pathname, router, search, searchText, region]);

  const visibleDiscoveries = discoveriesPage.items.filter(
    (d) => !optimisticDeletedIds.includes(d.id),
  );
  const firstItem =
    discoveriesPage.total === 0
      ? 0
      : (discoveriesPage.page - 1) * discoveriesPage.pageSize + 1;
  const lastItem = Math.min(
    discoveriesPage.page * discoveriesPage.pageSize,
    discoveriesPage.total,
  );

  const goToPage = (page: number) => {
    startTransition(() => {
      const params = new URLSearchParams();
      if (region !== "ALL") params.set("region", region);
      if (search.trim()) params.set("search", search.trim());
      if (page > 1) params.set("page", String(page));
      router.push(
        `${pathname}${params.toString() ? `?${params.toString()}` : ""}`,
      );
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmItem || deletePending) return;
    setDeletePending(true);
    setDeleteError("");
    try {
      await deleteDiscovery(deleteConfirmItem.id);
      setOptimisticDeletedIds((prev) => [...prev, deleteConfirmItem.id]);
      setDeleteConfirmItem(null);
      invalidateDiscoveryQueries(queryClient);
      router.refresh();
    } catch {
      setDeleteError("Could not delete the discovery. Try again.");
    } finally {
      setDeletePending(false);
    }
  };

  return (
    <div className="atlas-page archive-page space-y-8">
      <SectionHeader
        eyebrow="Your collection"
        title="Places you’ve saved"
        description="All the mountains on your someday list, gathered in one place. Search by name or browse by region."
        action={
          <div className="flex flex-wrap items-center gap-3">
            <div className="archive-total">
              <span className="archive-total-number">{stats.total}</span>
              <span>{stats.total === 1 ? "place saved" : "places saved"}</span>
            </div>
            <Button
              className="explore-add rounded-full px-4"
              onClick={() => window.dispatchEvent(new Event("terrain:add"))}
            >
              <Plus className="size-4" />
              Save a place
            </Button>
          </div>
        }
      />

      <section aria-label="Saved places">
        <div className="archive-toolbar grid gap-4 border-y py-5 md:grid-cols-[minmax(0,1fr)_220px_auto] md:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]" />
            <Input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              aria-label="Search all discoveries"
              placeholder="Search places, geography, and research notes"
              className="pl-9"
            />
          </div>
          <Select
            value={region}
            onValueChange={(v) => {
              const params = new URLSearchParams();
              if (searchText.trim()) params.set("search", searchText.trim());
              if (v !== "ALL") params.set("region", v);
              startTransition(() =>
                router.push(
                  `${pathname}${params.size ? "?" + params.toString() : ""}`,
                ),
              );
            }}
          >
            <SelectTrigger aria-label="Filter by region">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All regions</SelectItem>
              {Object.keys(stats.regionCounts)
                .sort()
                .map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          <div className="flex items-center justify-between gap-3 text-xs text-[var(--muted)] lg:justify-end">
            <span>
              {isPending
                ? "Updating..."
                : `${firstItem}-${lastItem} of ${discoveriesPage.total}`}
            </span>
            {search ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSearchText("")}
              >
                Clear
              </Button>
            ) : null}
          </div>
        </div>

        {visibleDiscoveries.length === 0 ? (
          <EmptyState
            className="my-10 border-0 shadow-none"
            icon={<Mountain className="size-6" />}
            title={search ? "No matches found" : "No saved discoveries"}
            description={
              search
                ? "Try a different place, region, or planning note."
                : "Use Add in the header to capture your first destination."
            }
          />
        ) : (
          <div className={`archive-results ${isPending ? "archive-results-pending" : ""}`} aria-busy={isPending}>
            {visibleDiscoveries.map((d) => (
              <DiscoveryCard
                key={d.id}
                discovery={d}
                href={`/dossier/${d.id}?returnTo=${encodeURIComponent(`${pathname}?${new URLSearchParams({ ...(search ? { search } : {}), ...(region !== "ALL" ? { region } : {}), page: String(discoveriesPage.page) })}`)}`}
                onDelete={() =>
                  setDeleteConfirmItem({ id: d.id, name: d.name })
                }
              />
            ))}
          </div>
        )}

        <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[var(--muted)]">
            Page {discoveriesPage.page} of {discoveriesPage.pageCount}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={discoveriesPage.page <= 1 || isPending}
              onClick={() => goToPage(discoveriesPage.page - 1)}
            >
              <ChevronLeft className="size-4" />
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={
                discoveriesPage.page >= discoveriesPage.pageCount || isPending
              }
              onClick={() => goToPage(discoveriesPage.page + 1)}
            >
              Next
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      </section>

      <Dialog
        open={!!deleteConfirmItem}
        onOpenChange={(open) =>
          !open && !deletePending && setDeleteConfirmItem(null)
        }
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete discovery</DialogTitle>
            <DialogDescription>
              This permanently deletes &quot;{deleteConfirmItem?.name}&quot; and
              its journal entries, packing list, and attachment records.
              Uploaded files remain in storage.
            </DialogDescription>
          </DialogHeader>
          {deleteError ? (
            <p role="alert" className="text-sm text-[var(--danger)]">
              {deleteError}
            </p>
          ) : null}
          <DialogFooter className="mt-4 gap-2">
            <Button
              variant="outline"
              disabled={deletePending}
              onClick={() => setDeleteConfirmItem(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deletePending}
              onClick={handleConfirmDelete}
            >
              {deletePending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DiscoveryCard({
  discovery: d,
  href,
  onDelete,
}: {
  discovery: DiscoveryChronologyItem;
  href: string;
  onDelete: () => void;
}) {
  const image =
    d.media?.find((m) => m.fileType === "IMAGE") || discoveryFallbackImage;
  return (
    <article className="atlas-row archive-record">
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden="true"
        className="archive-record-photo flex items-center justify-center overflow-hidden rounded-[var(--radius-sm)] bg-[var(--surface-muted)] text-[var(--muted)]"
      >
        {image ? (
          <Image
            unoptimized
            width={144}
            height={144}
            src={getMediaUrl(image)}
            alt=""
            className="h-full w-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        ) : (
          <MapPin className="size-5" strokeWidth={1.5} />
        )}
      </Link>
      <div className="min-w-0">
        <Link href={href} className="block">
          <h2 className="break-words">{d.name}</h2>
          {d.localName ? <p className="mt-1">{d.localName}</p> : null}
          <p className="mt-1">
            {[d.region, d.state, d.country].filter(Boolean).join(" · ") ||
              "Geography not recorded"}
          </p>
        </Link>
        {d.whySaved ? <p className="mt-2 line-clamp-1">{d.whySaved}</p> : null}
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
          {d.elevation != null ? (
            <span>{d.elevation.toLocaleString()} m elevation</span>
          ) : null}
          {d.latitude == null || d.longitude == null ? (
            <span>Coordinates needed for map</span>
          ) : null}
          <span>Saved {formatDate(d.createdAt)}</span>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <Button asChild variant="ghost" size="sm">
          <Link href={href}>
            Open
            <ChevronRight />
          </Link>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onDelete}
          aria-label={`Delete ${d.name}`}
          className="text-[var(--muted)] hover:text-[var(--danger)]"
        >
          <Trash2 />
        </Button>
      </div>
    </article>
  );
}
function formatDate(input: Date | string) {
  const d = new Date(input);
  return Number.isNaN(d.getTime())
    ? ""
    : new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }).format(d);
}
