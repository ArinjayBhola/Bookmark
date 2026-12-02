"use client";
import Image from "next/image";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { discoveryFallbackImage, getMediaUrl } from "@/lib/media";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { PlaceIdentity } from "@/components/place-identity";
import { MarkdownJournal } from "./markdown-journal";
import { GearChecklist } from "./gear-checklist";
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
  customInfo?: unknown;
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
    routeNotes?: string | null;
    difficulty?: string | null;
    technicality?: string | null;
    bestSeason?: string | null;
    waterSources?: string | null;
    campsites?: string | null;
    permits?: string | null;
    riskNotes?: string | null;
    acclimatization?: string | null;
    altitudeGain?: number | null;
    crowdLevel?: string | null;
    remotenessScore?: number | null;
    whySaved?: string | null;
    expeditionDreams?: string | null;
    futureIdeas?: string | null;
    emotionalNotes?: string | null;
    comparisons?: string | null;
    externalLinks?: string[] | null;
    media?: MediaItem[];
    customInfo?: unknown;
    journalEntries?: {
      id: string;
      title: string;
      content: string;
      date?: Date | string;
      createdAt?: Date | string;
    }[];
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
    [
      "Elevation gain",
      d.altitudeGain != null ? `${d.altitudeGain.toLocaleString()} m` : null,
    ],
    ["Difficulty", d.difficulty ? formatEnum(d.difficulty) : null],
    ["Season", d.bestSeason || null],
    [
      "Remoteness",
      d.remotenessScore != null ? `${d.remotenessScore} / 10` : null,
    ],
  ];
  return (
    <div className="atlas-page">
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
          {d.whySaved ? (
            <p className="atlas-note border-t pt-4 text-sm">{d.whySaved}</p>
          ) : (
            <div className="border-t pt-4">
              <p className="text-sm text-[var(--muted)]">
                Your starting point for researching {d.name}.
              </p>
              <Button
                variant="link"
                className="mt-2 h-auto px-0 text-[var(--accent)]"
                onClick={() => setEditing(true)}
              >
                Add your research notes <Edit3 className="size-3.5" />
              </Button>
            </div>
          )}
        </div>
      </section>
      <div className="mt-7 grid gap-7 lg:grid-cols-[160px_minmax(0,1fr)] lg:gap-9">
        <nav
          aria-label="Discovery sections"
          className="sticky top-6 hidden h-fit flex-col gap-1 lg:flex"
        >
          {[
            ["overview", "Overview"],
            ["route", "Route & conditions"],
            ["notes", "Research notes"],
            ["journal", "Journal"],
            ["packing", "Packing"],
            ["attachments", "Files"],
          ].map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className="rounded-[var(--radius-sm)] px-3 py-3 text-sm font-medium text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] focus-visible:bg-[var(--accent-soft)]"
            >
              {label}
            </a>
          ))}
        </nav>
        <label className="atlas-field lg:hidden">
          <span>On this discovery</span>
          <Select
            defaultValue="overview"
            onValueChange={(id) =>
              document.getElementById(id)?.scrollIntoView({ block: "start" })
            }
          >
            <SelectTrigger aria-label="On this discovery">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[
                ["overview", "Overview"],
                ["route", "Route & conditions"],
                ["notes", "Research notes"],
                ["journal", "Journal"],
                ["packing", "Packing"],
                ["attachments", "Files"],
              ].map(([id, label]) => (
                <SelectItem key={id} value={id}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <div className="min-w-0">
          <div className="dossier-content min-w-0">
            <section id="overview" className="atlas-section">
              <h2>Location & overview</h2>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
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
              {d.whySaved ? (
                <p className="atlas-note mt-6">{d.whySaved}</p>
              ) : (
                <p className="text-sm text-[var(--muted)]">
                  Use this location as the reference point for your route
                  research.
                </p>
              )}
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
              <h2>Route & conditions</h2>
              <InfoFields
                items={[
                  ["Route notes", d.routeNotes],
                  ["Technicality", d.technicality],
                  ["Water sources", d.waterSources],
                  ["Campsites", d.campsites],
                  ["Permits", d.permits],
                  ["Acclimatization", d.acclimatization],
                  ["Crowd level", d.crowdLevel],
                  ["Risk notes", d.riskNotes],
                ]}
              />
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
                <details className="mt-6 border-y py-4" open>
                  <summary className="text-sm font-semibold">
                    Weather forecast
                  </summary>
                  <div className="mt-4">
                    <WeatherWidget
                      latitude={d.latitude}
                      longitude={d.longitude}
                      elevation={d.elevation}
                    />
                  </div>
                </details>
              ) : (
                <p className="mt-5 text-sm text-[var(--muted)]">
                  Weather is available once coordinates are recorded.
                </p>
              )}
            </section>
            <section id="notes" className="atlas-section">
              <h2>Research notes</h2>
              <InfoFields
                items={[
                  ["Expedition ideas", d.expeditionDreams],
                  ["Future ideas", d.futureIdeas],
                  ["Personal reflections", d.emotionalNotes],
                  ["Comparisons", d.comparisons],
                ]}
              />
              {Array.isArray(d.customInfo) && d.customInfo.length > 0 ? (
                <div className="mt-6">
                  <InfoFields
                    items={d.customInfo.map(
                      (i: { label: string; value: string }) => [
                        i.label,
                        i.value,
                      ],
                    )}
                  />
                </div>
              ) : null}
              {d.externalLinks?.length ? (
                <div className="mt-6 space-y-3">
                  <h3 className="text-sm font-semibold">References</h3>
                  {d.externalLinks.map((url, i) => (
                    <a
                      key={i}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-2 break-all text-sm text-[var(--accent)]"
                    >
                      <ExternalLink className="mt-1 size-4 shrink-0" />
                      {url}
                    </a>
                  ))}
                </div>
              ) : null}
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
          <section id="journal" className="atlas-section">
            <h2>Field journal</h2>
            <MarkdownJournal
              key={d.id}
              discoveryId={d.id}
              entries={d.journalEntries || []}
            />
          </section>
          <section id="packing" className="atlas-section">
            <h2>Packing</h2>
            <GearChecklist discoveryId={d.id} category="ROUTE" />
          </section>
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
              <div className="grid gap-4 sm:grid-cols-2">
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
              {d.name} · Update location, research, and attachments.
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
              This permanently deletes this discovery, its journal entries,
              packing list, and attachment records. Uploaded files remain in
              storage.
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
            <DialogDescription>
              Saved media ·{" "}
              <a
                href={media ? getMediaUrl(media) : "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--accent)] underline"
              >
                Open original
              </a>
            </DialogDescription>
          </DialogHeader>
          {media ? <MediaVisual key={media.id} item={media} large /> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
function InfoFields({
  items,
}: {
  items: Array<[string, string | null | undefined]>;
}) {
  const present = items.filter(([, v]) => v?.trim());
  return present.length ? (
    <div className="space-y-6">
      {present.map(([label, value], i) => (
        <div key={`${label}-${i}`}>
          <h3 className="mb-2 text-sm font-medium text-[var(--muted)]">
            {label}
          </h3>
          <p className="atlas-note">{value}</p>
        </div>
      ))}
    </div>
  ) : (
    <p className="text-sm text-[var(--muted)]">
      No notes recorded yet. Add research with Edit discovery.
    </p>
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
  const className = `w-full rounded-[var(--radius-sm)] bg-[var(--surface-muted)] ${large ? "max-h-[65dvh] object-contain" : hero ? "h-64 object-cover lg:h-full lg:min-h-[350px]" : "h-56 object-cover sm:h-72"}`;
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
function formatEnum(value: string) {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}
