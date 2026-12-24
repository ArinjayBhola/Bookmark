"use client";
import Image from "next/image";
import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useExploreState } from "@/components/explore-context";
import { MapEngine } from "@/components/map/map-engine";
import { Search, MapPin, Mountain, X, ArrowUpRight, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/surface";
import { discoveryFallbackImage, getMediaUrl } from "@/lib/media";
import { PlaceIdentity } from "@/components/place-identity";
interface Discovery {
  id: string;
  name: string;
  localName?: string | null;
  region?: string | null;
  state?: string | null;
  country?: string | null;
  latitude: number;
  longitude: number;
  elevation?: number | null;
  whySaved?: string | null;
  media?: { url: string; key?: string; fileType: string; name: string }[];
}
export default function ExplorePage() {
  const {
    directoryVisible,
    setDirectoryVisible,
    locationVisible,
    search,
    setSearch,
    selected,
    setSelected,
    mobileView,
    setMobileView,
    listScrollRef,
  } = useExploreState();
  const list = React.useRef<HTMLDivElement>(null);
  const {
    data = [],
    isPending,
    isError,
    refetch,
  } = useQuery<Discovery[]>({
    queryKey: ["discoveries"],
    queryFn: async () => {
      const res = await fetch("/api/discoveries");
      if (!res.ok) throw Error("Archive unavailable");
      return res.json();
    },
  });
  const mapped = React.useMemo(
    () => data.filter((d) => d.latitude != null && d.longitude != null),
    [data],
  );
  const filtered = React.useMemo(
    () =>
      mapped.filter((d) =>
        [d.name, d.localName, d.region, d.state, d.country]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase().trim()),
      ),
    [mapped, search],
  );
  const active = filtered.find((d) => d.id === selected);
  const select = React.useCallback(
    (id: string) => {
      setSelected(id);
      setMobileView("map");
      if (window.matchMedia("(max-width:767px)").matches)
        setDirectoryVisible(false);
    },
    [setSelected, setMobileView, setDirectoryVisible],
  );
  React.useEffect(() => {
    if (list.current) list.current.scrollTop = listScrollRef.current;
  }, [listScrollRef]);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="relative flex min-h-0 flex-1">
        <aside
          aria-label="Place directory"
          data-open={directoryVisible}
          aria-hidden={!directoryVisible}
          inert={!directoryVisible}
          className="place-directory absolute inset-0 z-20 flex w-full flex-col border-r bg-[var(--surface)] md:inset-y-5 md:left-5 md:right-auto md:w-[360px] md:overflow-hidden md:rounded-[var(--radius-lg)] md:border md:shadow-[var(--shadow-soft)]"
        >
          <div className="explore-heading space-y-5 border-b px-6 pb-5 pt-7">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="explore-eyebrow mb-2">YOUR FIELD ATLAS</p>
                <h1 className="text-[1.8rem] font-semibold tracking-[-0.045em]">
                  Places to go
                </h1>
                <p className="mt-1.5 text-sm text-[var(--muted)]">
                  A little inspiration for your next adventure.
                </p>
              </div>
              <span className="explore-mark" aria-hidden="true">
                <Mountain className="size-5" strokeWidth={1.7} />
              </span>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-[var(--muted)]" />
              <Input
                aria-label="Filter mapped places"
                placeholder="Find a place or region"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="explore-search h-11 pl-10"
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <p className="explore-count text-xs" aria-live="polite">
                <span className="explore-count-dot" aria-hidden="true" />
                {filtered.length === mapped.length
                  ? `${mapped.length} saved ${mapped.length === 1 ? "place" : "places"}`
                  : `${filtered.length} of ${mapped.length} places`}
              </p>
              <Button
                size="sm"
                className="explore-add h-8 rounded-full px-3 text-xs"
                onClick={() => window.dispatchEvent(new Event("terrain:add"))}
              >
                <Plus className="size-3.5" />
                Save a place
              </Button>
            </div>
          </div>
          <div
            ref={list}
            onScroll={(e) => {
              listScrollRef.current = e.currentTarget.scrollTop;
            }}
            className="min-h-0 flex-1 overflow-y-auto"
          >
            {isPending ? (
              <p role="status" className="p-6 text-sm text-[var(--muted)]">
                Loading your places…
              </p>
            ) : isError ? (
              <div role="alert" className="space-y-3 p-6">
                <p>Couldn’t load your archive.</p>
                <Button variant="outline" onClick={() => refetch()}>
                  Try again
                </Button>
              </div>
            ) : filtered.length === 0 ? (
              <EmptyState
                className="m-4 border-0"
                title={search ? "No places match" : "Start your field atlas"}
                description={
                  search
                    ? "Try another name or region."
                    : "Save a place with coordinates to see it on the map."
                }
                action={
                  <Button
                    variant="outline"
                    onClick={() =>
                      search
                        ? setSearch("")
                        : window.dispatchEvent(new Event("terrain:add"))
                    }
                  >
                    {search ? "Clear search" : "Add discovery"}
                  </Button>
                }
              />
            ) : (
              filtered.map((d) => {
                const image =
                  d.media?.find((m) => m.fileType === "IMAGE") ||
                  discoveryFallbackImage;
                return (
                  <button
                    type="button"
                    key={d.id}
                    aria-pressed={active?.id === d.id}
                    onClick={() => select(d.id)}
                    className={`place-card flex w-full items-center gap-3.5 border-b border-l-[3px] px-5 py-3.5 text-left ${active?.id === d.id ? "place-card-active border-l-[var(--accent)] bg-[var(--accent-soft)]" : "border-l-transparent"}`}
                  >
                    <span className="place-card-image flex size-[68px] shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-[var(--surface-muted)] text-[var(--muted)]">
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
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-[0.9rem] font-semibold leading-5 tracking-[-0.015em]">
                        {d.name}
                      </span>
                      <span className="mt-1.5 block truncate text-xs text-[var(--muted)]">
                        {[d.region, d.country].filter(Boolean).join(", ") ||
                          "Geography not recorded"}
                      </span>
                    </span>
                    {d.elevation != null ? (
                      <span className="shrink-0 text-xs tabular-nums text-[var(--muted)]">
                        {d.elevation.toLocaleString()} m
                      </span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
          <Link
            href="/tracking"
            className="explore-footer border-t px-6 py-4 text-sm text-[var(--accent)]"
          >
            Open all {data.length} discoveries{" "}
            <ArrowUpRight aria-hidden="true" className="ml-1 inline size-4" />
            {data.length > mapped.length ? (
              <span className="mt-1 block text-xs text-[var(--muted)]">
                {data.length - mapped.length} without coordinates
              </span>
            ) : null}
          </Link>
        </aside>
        <section
          aria-label="Discovery map"
          className={`${mobileView === "list" && directoryVisible ? "invisible absolute inset-0 -z-10 md:visible md:relative md:z-auto" : "relative"} min-w-0 flex-1`}
        >
          <MapEngine
            showMyLocation={locationVisible}
            discoveries={filtered}
            activeDossierId={active?.id}
            onSelectDiscovery={select}
          />
          {active ? (
            <div
              className={`atlas-preview ${directoryVisible ? "" : "atlas-preview-unobstructed"}`}
            >
              <Button
                variant="outline"
                size="icon"
                className="absolute right-2 top-2 z-10 size-9 rounded-full border-[var(--border-strong)] bg-[var(--surface)] text-[var(--foreground)]"
                aria-label="Close place preview"
                onClick={() => setSelected(null)}
              >
                <X className="size-4" />
              </Button>
              <div className="flex items-start gap-3">
                <Image
                  unoptimized
                  width={144}
                  height={144}
                  src={getMediaUrl(
                    active.media?.find((m) => m.fileType === "IMAGE") ||
                      discoveryFallbackImage,
                  )}
                  alt=""
                  className="size-16 shrink-0 rounded-[var(--radius-sm)] object-cover"
                />
                <div className="min-w-0 flex-1 [&_h2]:text-base [&_p]:mb-1 [&_p]:truncate [&_p]:text-xs">
                  <PlaceIdentity discovery={active} compact />
                  <p className="mt-2 flex items-center gap-1 text-xs text-[var(--muted)]">
                    <Mountain className="size-3.5" />
                    {active.elevation != null
                      ? `${active.elevation.toLocaleString()} m`
                      : "Elevation not recorded"}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex justify-end border-t pt-3">
                <Button asChild size="sm">
                  <Link href={`/dossier/${active.id}?from=explore`}>
                    Full details
                    <ArrowUpRight />
                  </Link>
                </Button>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
