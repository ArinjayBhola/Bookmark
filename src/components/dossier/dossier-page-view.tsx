"use client";
import Image from "next/image";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { discoveryFallbackImage, getMediaUrl } from "@/lib/media";
import { PlaceIdentity } from "@/components/place-identity";
import { useRouter } from "next/navigation";
import { invalidateDiscoveryQueries } from "@/lib/query-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Edit3, ExternalLink, FileText, Trash2 } from "lucide-react";
import { deleteDiscovery, getDiscoveries } from "@/app/actions/discovery";
import { useConfirmation } from "@/components/confirmation-provider";
import { clearDraft, captureDraftKey } from "@/lib/drafts";
import { CaptureForm } from "@/components/capture-form";
import { GPXViewer } from "@/components/dossier/gpx-viewer";
import { WeatherWidget } from "@/components/dossier/weather-widget";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FileType } from "@/db/enums";

interface MediaItem {
  id: string;
  fileType: FileType | string;
  url: string;
  name: string;
  key?: string;
  size?: number;
  mimeType?: string;
}

interface CaptureFormMediaItem {
  name: string;
  fileType: FileType;
  url: string;
  key: string;
  size: number;
  mimeType: string;
  id?: string;
}

interface CaptureFormData {
  id?: string;
  media?: CaptureFormMediaItem[];
  externalLinks?: string[];
  [key: string]: unknown;
}

interface DossierPageViewProps {
  initialDiscovery: {
    id: string;
    name: string;
    localName?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    elevation?: number | null;
    region?: string | null;
    state?: string | null;
    country?: string | null;
    bestSeason?: string | null;
    externalLinks?: string[] | null;
    media?: MediaItem[];
    [key: string]: unknown;
  };
}

export function DossierPageView({ initialDiscovery: d }: DossierPageViewProps) {
  const [editing, setEditing] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState("");
  const [media, setMedia] = React.useState<MediaItem | null>(null);
  const [dirty, setDirty] = React.useState(false);
  const params = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: nearby = [] } = useQuery({
    queryKey: ["discoveries", "region", d.region],
    queryFn: () => getDiscoveries({ region: d.region! }),
    enabled: !!d.region,
  });
  const returnTo = params.get("returnTo");
  const backHref =
    returnTo?.startsWith("/tracking") && !returnTo.startsWith("//")
      ? returnTo
      : params.get("from") === "explore"
        ? "/"
        : "/tracking";
  const ask = useConfirmation();
  const cancel = async () => {
    if (
      dirty &&
      !(await ask({
        title: "Discard your changes?",
        description:
          "Your unsaved edits will be discarded. The saved discovery will stay as it is.",
      }))
    )
      return;
    clearDraft(captureDraftKey(d.id));
    setEditing(false);
  };
  const images = (d.media || []).filter(
    (m) => m.fileType === "IMAGE" || m.fileType === "VIDEO",
  );
  const gpx = (d.media || []).filter((m) => m.fileType === "GPX");
  const files = (d.media || []).filter(
    (m) => m.fileType === "DOCUMENT" || m.fileType === "MAP",
  );
  async function remove() {
    setPending(true);
    setError("");
    try {
      await deleteDiscovery(d.id);
      invalidateDiscoveryQueries(queryClient);
      router.push("/tracking");
      router.refresh();
    } catch {
      setError("Could not delete this discovery. Try again.");
      setPending(false);
    }
  }
  const facts: [string, string | null][] = [
    [
      "Elevation",
      d.elevation != null ? `${d.elevation.toLocaleString()} m` : null,
    ],
    ["Season", d.bestSeason || null],
  ];
  return (
    <div className="atlas-page dossier-page">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" className="-ml-3">
          <Link href={backHref}>
            <ArrowLeft />
            {params.get("from") === "explore"
              ? "Back to Explore"
              : "Back to Archive"}
          </Link>
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setEditing(true)}>
            <Edit3 />
            Edit discovery
          </Button>
          <Button
            variant="ghost"
            aria-label="Delete discovery"
            onClick={() => setDeleting(true)}
            className="text-[var(--muted)]"
          >
            <Trash2 />
          </Button>
        </div>
      </div>
      <section className="dossier-hero">
        <div className="relative min-w-0 overflow-hidden">
          <MediaVisual
            item={images[0] || discoveryFallbackImage}
            hero
            onOpen={() => setMedia(images[0] || discoveryFallbackImage)}
          />
          {!images.length ? (
            <span className="absolute bottom-3 left-3 rounded bg-white px-2.5 py-1 text-xs font-medium text-[var(--foreground)]">
              Default mountain image
            </span>
          ) : null}
        </div>
        <div className="flex flex-col justify-center p-6 sm:p-8">
          <p className="mb-4 text-sm font-semibold text-[var(--accent)]">
            Discovery / {d.country || "Field atlas"}
          </p>
          <PlaceIdentity discovery={d} />
          <dl className="atlas-facts">
            {facts
              .filter(([, value]) => value != null)
              .map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
        </div>
      </section>
      <div className="mt-7">
        <nav aria-label="Discovery sections" className="dossier-section-nav">
          <a href="#location">Location</a>
          <a href="#route">Weather</a>
          <a href="#attachments">Files</a>
        </nav>
        <div className="min-w-0">
          <div className="dossier-content min-w-0">
            <section id="location" className="atlas-section">
              <h2>Location details</h2>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-5 text-sm md:grid-cols-4">
                {[
                  ["Region", d.region],
                  ["State / province", d.state],
                  ["Country", d.country],
                  ["Local name", d.localName],
                ]
                  .filter(([, v]) => v)
                  .map(([label, value]) => (
                    <div key={label}>
                      <dt className="mb-1 text-xs text-[var(--muted)]">
                        {label}
                      </dt>
                      <dd className="font-medium">{value}</dd>
                    </div>
                  ))}
              </dl>
              {d.latitude != null && d.longitude != null ? (
                <div className="mt-5 flex flex-wrap items-center gap-4 text-sm">
                  <span className="tabular-nums text-[var(--muted)]">
                    {d.latitude.toFixed(5)}, {d.longitude.toFixed(5)}
                  </span>
                  <a
                    className="inline-flex items-center gap-1 text-[var(--accent)]"
                    href={`https://www.google.com/maps/search/?api=1&query=${d.latitude},${d.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View location
                    <ExternalLink className="size-3.5" />
                  </a>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async (e) => {
                      try {
                        const button = e.currentTarget;
                        await navigator.clipboard.writeText(
                          `${d.latitude}, ${d.longitude}`,
                        );
                        button.textContent = "Copied";
                      } catch {
                        setError(
                          "Clipboard is unavailable. You can select and copy the coordinates.",
                        );
                      }
                    }}
                  >
                    Copy coordinates
                  </Button>
                </div>
              ) : (
                <p className="mt-4 text-sm text-[var(--muted)]">
                  Coordinates have not been recorded. Add them to show this
                  place on Explore.
                </p>
              )}
            </section>
            <section id="route" className="atlas-section">
              <h2>Weather</h2>
              {gpx.map((file) => (
                <div key={file.id} className="mt-6">
                  <GPXViewer url={getMediaUrl(file)} name={file.name} />
                  <a
                    href={getMediaUrl(file)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-sm text-[var(--accent)]"
                  >
                    Open {file.name} ↗
                  </a>
                </div>
              ))}
              {d.latitude != null && d.longitude != null ? (
                <WeatherWidget
                  latitude={d.latitude}
                  longitude={d.longitude}
                  elevation={d.elevation}
                />
              ) : (
                <p className="mt-5 text-sm text-[var(--muted)]">
                  Weather is available once coordinates are recorded.
                </p>
              )}
            </section>
            <div className="col-span-full">
              {nearby.some((place) => place.id !== d.id) ? (
                <section className="atlas-section">
                  <h2>Also in {d.region}</h2>
                  <div className="divide-y">
                    {nearby
                      .filter((place) => place.id !== d.id)
                      .map((place) => (
                        <Link
                          key={place.id}
                          href={`/dossier/${place.id}`}
                          className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm"
                        >
                          <span className="font-medium">{place.name}</span>
                          <span className="text-[var(--muted)]">
                            {place.elevation != null
                              ? `${place.elevation.toLocaleString()} m · `
                              : ""}
                            Open discovery →
                          </span>
                        </Link>
                      ))}
                  </div>
                </section>
              ) : null}
              {error ? (
                <p role="alert" className="text-sm text-[var(--danger)]">
                  {error}
                </p>
              ) : null}
            </div>
          </div>
          <section id="attachments" className="atlas-section">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-semibold">Attachments</h2>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditing(true)}
              >
                Manage files
              </Button>
            </div>
            {images.length ? (
              <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {images.map((item) => (
                  <div key={item.id}>
                    <MediaVisual item={item} onOpen={() => setMedia(item)} />
                    <p className="mt-2 break-words text-sm text-[var(--muted)]">
                      {item.name}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="mt-4 divide-y">
              {[...files, ...gpx].map((item) => (
                <a
                  key={item.id}
                  href={getMediaUrl(item)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 py-4 text-sm"
                >
                  <FileText className="size-5 shrink-0 text-[var(--muted)]" />
                  <span className="min-w-0 flex-1 break-words">
                    {item.name}
                    <span className="ml-2 text-xs text-[var(--muted)]">
                      {item.fileType.toLowerCase()}
                    </span>
                  </span>
                  <ExternalLink className="size-4 shrink-0" />
                </a>
              ))}
            </div>
            {d.externalLinks?.length ? (
              <div className="mt-6">
                <h3 className="mb-2 text-sm font-semibold">References</h3>
                <ul className="divide-y rounded-xl border px-4">
                  {d.externalLinks.map((url, index) => (
                    <li key={`${url}-${index}`}>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 py-3 text-sm text-[var(--accent)]"
                      >
                        <ExternalLink className="size-4 shrink-0" />
                        <span className="min-w-0 flex-1 break-all">{url}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {!d.media?.length ? (
              <p className="text-sm text-[var(--muted)]">
                No attachments yet. Add photographs, videos, GPX tracks,
                documents, or maps.
              </p>
            ) : null}
          </section>
        </div>
      </div>
      <Dialog
        open={editing}
        onOpenChange={(open) => {
          if (open) setEditing(true);
          else cancel();
        }}
      >
        <DialogContent className="max-h-[92dvh] max-w-3xl overflow-y-auto p-5 sm:p-8">
          <DialogHeader className="pr-8">
            <DialogTitle>Edit discovery</DialogTitle>
            <DialogDescription>
              {d.name} · Update place details and attachments.
            </DialogDescription>
          </DialogHeader>
          <CaptureForm
            initialData={d as unknown as CaptureFormData}
            onDirtyChange={setDirty}
            onCancel={cancel}
            onSuccess={() => {
              invalidateDiscoveryQueries(queryClient);
              router.refresh();
              setDirty(false);
              setEditing(false);
            }}
          />
        </DialogContent>
      </Dialog>
      <Dialog
        open={deleting}
        onOpenChange={(open) => {
          if (!pending) setDeleting(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {d.name}?</DialogTitle>
            <DialogDescription>
              This permanently deletes this discovery and its attachment records. Uploaded files remain in storage.
            </DialogDescription>
          </DialogHeader>
          {error ? (
            <p role="alert" className="text-sm text-[var(--danger)]">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => setDeleting(false)}
            >
              Keep discovery
            </Button>
            <Button variant="destructive" disabled={pending} onClick={remove}>
              {pending ? "Deleting…" : "Delete discovery"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!media}
        onOpenChange={(open) => {
          if (!open) setMedia(null);
        }}
      >
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle className="pr-6">{media?.name}</DialogTitle>
            <DialogDescription>Saved media</DialogDescription>
          </DialogHeader>
          {media ? <MediaVisual key={media.id} item={media} large /> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
function MediaVisual({
  item,
  onOpen,
  large = false,
  hero = false,
}: {
  item: MediaItem;
  onOpen?: () => void;
  large?: boolean;
  hero?: boolean;
}) {
  const [failed, setFailed] = React.useState(false);
  const className = `w-full rounded-[var(--radius-sm)] bg-[var(--surface-muted)] ${large ? "max-h-[65dvh] object-contain" : hero ? "h-64 object-cover lg:h-full lg:min-h-[350px]" : "h-40 object-cover sm:h-44"}`;
  if (failed)
    return (
      <div className="rounded border p-6 text-sm text-[var(--muted)]">
        This preview is unavailable.{" "}
        <a
          href={getMediaUrl(item)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--accent)] underline"
        >
          Open {item.name}
        </a>
      </div>
    );
  if (item.fileType === "VIDEO")
    return (
      <video
        src={getMediaUrl(item)}
        controls
        preload="metadata"
        onError={() => setFailed(true)}
        className={className}
      />
    );

  const img = (
    <Image
      unoptimized
      width={1600}
      height={1000}
      src={getMediaUrl(item)}
      alt={item.name}
      onError={() => setFailed(true)}
      className={className}
    />
  );
  return onOpen ? (
    <button
      type="button"
      aria-label={`Enlarge ${item.name}`}
      onClick={onOpen}
      className="block h-full w-full"
    >
      {img}
    </button>
  ) : (
    img
  );
}
