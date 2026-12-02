"use client";

import * as React from "react";

interface Location {
  latitude: number;
  longitude: number;
}

interface TerrainMapProps {
  discoveries: (Location & { id: string; name: string })[];
  activeDiscovery?: {
    id?: string;
    latitude: number | null;
    longitude: number | null;
  } | null;
  initialView: Location & { zoom: number; bearing: number };
  routeLine: google.maps.LatLngLiteral[] | null;
  userGeolocation: Location | null;
  onSelectDiscovery: (id: string) => void;
  onFallback: () => void;
}

export function TerrainMap({
  discoveries,
  activeDiscovery,
  initialView,
  routeLine,
  userGeolocation,
  onSelectDiscovery,
  onFallback,
}: TerrainMapProps) {
  const container = React.useRef<HTMLDivElement>(null);
  const startingView = React.useRef(initialView);
  const mapRef = React.useRef<google.maps.maps3d.Map3DElement | null>(null);
  const [initialized, setInitialized] = React.useState(false);
  const [error, setError] = React.useState(false);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let disposed = false;
    let element: google.maps.maps3d.Map3DElement | undefined;
    const fail = () => {
      if (!disposed) {
        setError(true);
        setLoading(false);
      }
    };
    const ready = (event: Event) => {
      if (!disposed && (event as google.maps.maps3d.SteadyChangeEvent).isSteady)
        setLoading(false);
    };
    // Place details are handled by discovery selection, including custom pins
    // that have coordinates but no Google place ID.
    const preventPlacePopover = (event: Event) => event.preventDefault();

    async function initialize() {
      try {
        const { Map3DElement } = (await google.maps.importLibrary(
          "maps3d",
        )) as google.maps.Maps3DLibrary;
        if (disposed || !container.current) return;
        const view = startingView.current;
        element = new Map3DElement({
          center: { lat: view.latitude, lng: view.longitude, altitude: 0 },
          // Keep terrain visible even when entering from a continent-wide 2D view.
          range: Math.min(
            100_000,
            Math.max(1_000, 40_000_000 / 2 ** view.zoom),
          ),
          tilt: 65,
          heading: view.bearing,
        });
        element.setAttribute("mode", "hybrid");
        element.style.cssText = "width:100%;height:100%;";
        element.addEventListener("gmp-error", fail);
        element.addEventListener("gmp-steadychange", ready);
        element.addEventListener("gmp-click", preventPlacePopover);
        container.current.append(element);
        mapRef.current = element;
        setInitialized(true);
      } catch (cause) {
        console.error("3D terrain initialization failed:", cause);
        fail();
      }
    }

    void initialize();
    return () => {
      disposed = true;
      element?.removeEventListener("gmp-error", fail);
      element?.removeEventListener("gmp-steadychange", ready);
      element?.removeEventListener("gmp-click", preventPlacePopover);
      element?.remove();
      mapRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers = discoveries.map((discovery) => {
      // The installed Maps typings predate the current 3D marker classes.
      const marker = document.createElement("gmp-marker-3d-interactive");
      marker.setAttribute(
        "position",
        `${discovery.latitude},${discovery.longitude},0`,
      );
      marker.setAttribute("altitude-mode", "clamp-to-ground");
      marker.setAttribute(
        "label",
        `${activeDiscovery?.id === discovery.id ? "Selected: " : ""}${discovery.name}`,
      );
      marker.addEventListener("gmp-click", (event) => {
        event.preventDefault();
        onSelectDiscovery(discovery.id);
      });
      map.append(marker);
      return marker;
    });
    if (userGeolocation) {
      const marker = document.createElement("gmp-marker-3d");
      marker.setAttribute(
        "position",
        `${userGeolocation.latitude},${userGeolocation.longitude},0`,
      );
      marker.setAttribute("altitude-mode", "clamp-to-ground");
      marker.setAttribute("label", "My location");
      map.append(marker);
      markers.push(marker);
    }
    return () => markers.forEach((marker) => marker.remove());
  }, [
    initialized,
    discoveries,
    userGeolocation,
    onSelectDiscovery,
    activeDiscovery?.id,
  ]);

  React.useEffect(() => {
    const map = mapRef.current;
    if (
      !map ||
      activeDiscovery?.latitude == null ||
      activeDiscovery.longitude == null
    )
      return;
    map.center = {
      lat: activeDiscovery.latitude,
      lng: activeDiscovery.longitude,
      altitude: 0,
    };
    map.range = 12_000;
    map.tilt = 65;
  }, [initialized, activeDiscovery]);

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !routeLine?.length) return;
    let disposed = false;
    let line: google.maps.maps3d.Polyline3DElement | undefined;
    async function drawRoute() {
      const { Polyline3DElement, AltitudeMode } =
        (await google.maps.importLibrary(
          "maps3d",
        )) as google.maps.Maps3DLibrary;
      if (disposed || !map || !routeLine) return;
      line = new Polyline3DElement({
        coordinates: routeLine,
        altitudeMode: AltitudeMode.CLAMP_TO_GROUND,
        strokeColor: "#2f5d46",
        strokeWidth: 5,
        drawsOccludedSegments: true,
      });
      map.append(line);
      const bounds = new google.maps.LatLngBounds();
      routeLine.forEach((point) => bounds.extend(point));
      const center = bounds.getCenter();
      const span = bounds.toSpan();
      const meters = Math.max(
        span.lat() * 111_320,
        span.lng() * 111_320 * Math.cos((center.lat() * Math.PI) / 180),
      );
      map.center = { lat: center.lat(), lng: center.lng(), altitude: 0 };
      map.range = Math.max(3_000, meters * 2);
    }
    void drawRoute().catch((cause) =>
      console.error("3D route overlay failed:", cause),
    );
    return () => {
      disposed = true;
      line?.remove();
    };
  }, [initialized, routeLine]);

  return (
    <div className="absolute inset-0">
      <div
        ref={container}
        className="h-full w-full"
        aria-label="Interactive 3D terrain map"
      />
      {loading && !error && (
        <div
          role="status"
          className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-[var(--muted)]"
        >
          Loading 3D terrain…
        </div>
      )}
      {error ? (
        <div
          role="alert"
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[var(--background)] p-6 text-center text-sm"
        >
          <p>
            3D terrain could not load. Try Satellite view or check your
            connection and browser support for WebGL.
          </p>
          <button
            type="button"
            onClick={onFallback}
            className="rounded-[var(--radius-sm)] bg-[var(--primary)] px-4 py-2 font-semibold text-[var(--primary-foreground)]"
          >
            Use Satellite
          </button>
        </div>
      ) : (
        <div className="absolute bottom-8 left-3 flex gap-1 rounded-[var(--radius-md)] border bg-[var(--surface)] p-1 shadow-[var(--shadow-soft)]">
          <button
            type="button"
            aria-label="Rotate map left"
            onClick={() => {
              const map = mapRef.current;
              if (map) map.heading = ((map.heading ?? 0) + 330) % 360;
            }}
            className="rounded px-3 py-2 text-xs font-semibold hover:bg-[var(--surface-muted)]"
          >
            ↶
          </button>
          <button
            type="button"
            aria-label="Rotate map right"
            onClick={() => {
              const map = mapRef.current;
              if (map) map.heading = ((map.heading ?? 0) + 30) % 360;
            }}
            className="rounded px-3 py-2 text-xs font-semibold hover:bg-[var(--surface-muted)]"
          >
            ↷
          </button>
          <button
            type="button"
            onClick={() => {
              const map = mapRef.current;
              if (map) map.tilt = (map.tilt ?? 65) > 10 ? 0 : 65;
            }}
            className="rounded px-3 py-2 text-xs font-semibold hover:bg-[var(--surface-muted)]"
          >
            Tilt
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => {
              const map = mapRef.current;
              if (map) map.range = Math.max(100, (map.range ?? 12_000) / 1.5);
            }}
            className="rounded px-3 py-2 text-xs font-semibold hover:bg-[var(--surface-muted)]"
          >
            +
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => {
              const map = mapRef.current;
              if (map)
                map.range = Math.min(63_170_000, (map.range ?? 12_000) * 1.5);
            }}
            className="rounded px-3 py-2 text-xs font-semibold hover:bg-[var(--surface-muted)]"
          >
            −
          </button>
        </div>
      )}
    </div>
  );
}
