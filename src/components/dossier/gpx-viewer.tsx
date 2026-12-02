"use client";
import { useQuery } from "@tanstack/react-query";
import { analyzeTrack, readGPX } from "@/lib/gpx";
import { Button } from "@/components/ui/button";
export function GPXViewer({ url, name }: { url: string; name: string }) {
  const {
    data: track,
    isPending,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["gpx", url],
    queryFn: async ({ signal }) => {
      const r = await fetch(url, { signal });
      if (!r.ok)
        throw Error(
          "The file could not be retrieved. Check that the attachment is available.",
        );
      return analyzeTrack(readGPX(await r.text()));
    },
  });
  if (isPending)
    return (
      <p role="status" className="p-4 text-sm text-[var(--muted)]">
        Reading GPX track…
      </p>
    );
  if (isError || !track)
    return (
      <div role="alert" className="space-y-3 rounded border p-4">
        <h3 className="text-sm font-semibold">Track unavailable</h3>
        <p className="text-sm text-[var(--muted)]">{error?.message}</p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          Retry track
        </Button>
      </div>
    );
  const width = 600,
    height = 150,
    range = (track.max ?? 0) - (track.min ?? 0) || 1;
  const segments = new Map<number, string[]>();
  track.profile.forEach((p) => {
    if (p.ele == null) return;
    const values = segments.get(p.segment) || [];
    values.push(
      `${(p.distance / (track.distance || 1)) * width},${height - 10 - ((p.ele - (track.min ?? 0)) / range) * (height - 20)}`,
    );
    segments.set(p.segment, values);
  });
  return (
    <div className="space-y-4 rounded-[var(--radius-md)] border bg-[var(--surface)] p-4 sm:p-5">
      <h3 className="break-words text-sm font-semibold">{name}</h3>
      <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
        {[
          ["Distance", `${track.distance.toFixed(1)} km`],
          [
            "Ascent",
            track.gain != null
              ? `${Math.round(track.gain).toLocaleString()} m`
              : "Unavailable",
          ],
          [
            "Highest",
            track.max != null
              ? `${Math.round(track.max).toLocaleString()} m`
              : "Unavailable",
          ],
          [
            "Lowest",
            track.min != null
              ? `${Math.round(track.min).toLocaleString()} m`
              : "Unavailable",
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-[var(--muted)]">{label}</dt>
            <dd className="mt-1 font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {track.completeElevation ? (
        <figure>
          <figcaption className="mb-2 text-xs text-[var(--muted)]">
            Elevation profile · metres over distance
          </figcaption>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`Elevation profile from ${track.min} to ${track.max} metres over ${track.distance.toFixed(1)} kilometres`}
            className="h-36 w-full"
          >
            {[0.25, 0.5, 0.75].map((v) => (
              <line
                key={v}
                x1="0"
                x2={width}
                y1={v * height}
                y2={v * height}
                stroke="var(--border)"
              />
            ))}
            {Array.from(segments.entries()).map(([id, points]) => (
              <polyline
                key={id}
                points={points.join(" ")}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.5"
              />
            ))}
          </svg>
          <div className="flex justify-between text-xs text-[var(--muted)]">
            <span>
              0 km · {track.min}–{track.max} m
            </span>
            <span>{track.distance.toFixed(1)} km</span>
          </div>
        </figure>
      ) : (
        <p className="text-sm text-[var(--muted)]">
          Elevation is missing from some or all track points. A complete profile
          and ascent cannot be calculated.
        </p>
      )}
      <p className="text-xs text-[var(--muted)]">
        Approximate calculations from recorded track points. GPS noise can
        affect distance and ascent.
      </p>
    </div>
  );
}
