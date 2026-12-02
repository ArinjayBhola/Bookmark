"use client";

import * as React from "react";
import { readGPX } from "@/lib/gpx";
import { getMediaUrl } from "@/lib/media";
import {
  GoogleMap,
  useJsApiLoader,
  Polyline,
  OverlayView,
} from "@react-google-maps/api";
import useSupercluster from "use-supercluster";
import { Layers, LocateFixed, Mountain } from "lucide-react";
import { getDiscoveryById } from "@/app/actions/discovery";
import { useQuery } from "@tanstack/react-query";
import { TerrainMap } from "./terrain-map";

interface DiscoveryMapItem {
  id: string;
  name: string;
  elevation?: number | null;
  latitude: number;
  longitude: number;
}

interface ClusterProperties {
  cluster?: boolean;
  point_count?: number;
  discoveryId: string;
  name: string;
  elevation?: number | null;
}

interface MapEngineProps {
  showMyLocation?: boolean;
  discoveries: DiscoveryMapItem[];
  activeDossierId?: string | null;
  onSelectDiscovery: (id: string) => void;
}

interface ViewState {
  latitude: number;
  longitude: number;
  zoom: number;
  bearing: number;
  pitch: number;
}

export function MapEngine({
  showMyLocation = true,
  discoveries,
  activeDossierId,
  onSelectDiscovery,
}: MapEngineProps) {
  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "",
    version: "quarterly",
  });

  const [providerError, setProviderError] = React.useState(false);
  React.useEffect(() => {
    const host = window as typeof window & { gm_authFailure?: () => void };
    const previous = host.gm_authFailure;
    const failed = () => {
      setProviderError(true);
      previous?.();
    };
    host.gm_authFailure = failed;
    return () => {
      if (host.gm_authFailure === failed) host.gm_authFailure = previous;
    };
  }, []);
  const [map, setMap] = React.useState<google.maps.Map | null>(null);

  // A restored selection should not override the viewport saved before opening details.
  const focusedDiscoveryRef = React.useRef(activeDossierId);
  const restoredGPXRef = React.useRef(activeDossierId);
  // GPX Active Dossier Overlay State & Query
  const [routeLine, setRouteLine] = React.useState<
    { lat: number; lng: number }[] | null
  >(null);

  const { data: activeDiscovery } = useQuery({
    queryKey: ["active-dossier-map", activeDossierId],
    queryFn: () => (activeDossierId ? getDiscoveryById(activeDossierId) : null),
    enabled: !!activeDossierId,
  });

  const gpxFiles = React.useMemo(() => {
    return activeDiscovery?.media?.filter((m) => m.fileType === "GPX") || [];
  }, [activeDiscovery]);

  const [routeMessage, setRouteMessage] = React.useState<string | null>(null);
  // Synchronously reset routeLine during the render phase when the active dossier changes
  const [prevActiveDossierId, setPrevActiveDossierId] = React.useState<
    string | null | undefined
  >(activeDossierId);
  if (activeDossierId !== prevActiveDossierId) {
    setPrevActiveDossierId(activeDossierId);
    setRouteLine(null);
    setRouteMessage(null);
  }

  React.useEffect(() => {
    if (!gpxFiles.length) return;
    const controller = new AbortController();
    async function load() {
      try {
        const res = await fetch(getMediaUrl(gpxFiles[0]), {
          signal: controller.signal,
        });
        if (!res.ok) throw Error("The GPX attachment could not be retrieved.");
        const coords = readGPX(await res.text()).map((p) => ({
          lat: p.lat,
          lng: p.lon,
        }));
        if (controller.signal.aborted) return;
        setRouteMessage(null);
        setRouteLine(coords);
        if (map && restoredGPXRef.current !== activeDossierId) {
          restoredGPXRef.current = activeDossierId;
          const bounds = new google.maps.LatLngBounds();
          coords.forEach((p) => bounds.extend(p));
          map.fitBounds(bounds, 80);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setRouteLine(null);
          setRouteMessage(
            error instanceof Error ? error.message : "GPX overlay unavailable.",
          );
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [gpxFiles, map, activeDossierId]);

  const [userGeolocation, setUserGeolocation] = React.useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [copiedUserPin, setCopiedUserPin] = React.useState(false);
  const [locationMessage, setLocationMessage] = React.useState<string | null>(
    null,
  );
  const locationRequest = React.useRef<Promise<GeolocationPosition> | null>(
    null,
  );

  // Track if we restored from session storage so we don't overwrite with initial geolocation flyTo
  const isRestoredSession = React.useRef(false);
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      if (sessionStorage.getItem("terrain_vault_view_state")) {
        isRestoredSession.current = true;
      }
    }
  }, []);

  // 1. Session Storage Initialization
  const [mapMode, setMapMode] = React.useState<"STREET" | "SATELLITE" | "3D">(
    () => {
      if (typeof window !== "undefined") {
        const saved = sessionStorage.getItem("terrain_vault_map_mode");
        if (saved === "STREET" || saved === "SATELLITE" || saved === "3D")
          return saved;
      }
      return "STREET";
    },
  );

  const [viewState, setViewState] = React.useState<ViewState>(() => {
    if (typeof window !== "undefined") {
      const saved = sessionStorage.getItem("terrain_vault_view_state");
      if (saved) {
        try {
          return JSON.parse(saved) as ViewState;
        } catch (e) {
          console.error(e);
        }
      }
    }
    return {
      latitude: 28.3,
      longitude: 84.1,
      zoom: 5.2,
      bearing: 0,
      pitch: 0,
    };
  });

  React.useEffect(() => {
    if (!activeDossierId) {
      focusedDiscoveryRef.current = null;
      restoredGPXRef.current = null;
    }
  }, [activeDossierId]);
  // Fly-to selected discovery if there is no GPX file overlay
  React.useEffect(() => {
    if (
      activeDiscovery &&
      activeDiscovery.latitude != null &&
      activeDiscovery.longitude != null
    ) {
      if (focusedDiscoveryRef.current === activeDiscovery.id) return;
      focusedDiscoveryRef.current = activeDiscovery.id;
      const hasGpx = activeDiscovery.media?.some((m) => m.fileType === "GPX");
      if (!hasGpx) {
        if (map) {
          map.panTo({
            lat: activeDiscovery.latitude,
            lng: activeDiscovery.longitude,
          });
          map.setZoom(12);
        }

        setTimeout(() => {
          setViewState((prev) => ({
            ...prev,
            latitude: activeDiscovery.latitude!,
            longitude: activeDiscovery.longitude!,
            zoom: 12,
          }));
        }, 0);
      }
    }
  }, [activeDiscovery, map]);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("terrain_vault_map_mode", mapMode);
    }
  }, [mapMode]);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem(
        "terrain_vault_view_state",
        JSON.stringify(viewState),
      );
    }
  }, [viewState]);

  React.useEffect(() => {
    let disposed = false;
    // Reuse the request across Strict Mode's effect replay. Map initialization
    // must not trigger another permission prompt or location lookup.
    if (!locationRequest.current) {
      locationRequest.current = new Promise<GeolocationPosition>(
        (resolve, reject) => {
          if (!window.isSecureContext || !navigator.geolocation) {
            reject(
              new Error(
                "Location requires a supported browser and HTTPS (or localhost).",
              ),
            );
            return;
          }
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: false,
            timeout: 10_000,
            maximumAge: 300_000,
          });
        },
      );
    }
    void locationRequest.current.then(
      (position) => {
        if (disposed) return;
        setUserGeolocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });

        // Only flyTo and update viewState if we didn't restore a saved session state!
        if (!isRestoredSession.current) {
          setViewState((prev) => ({
            ...prev,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            zoom: 10,
          }));
        }
      },
      (error: GeolocationPositionError | Error) => {
        if (disposed) return;
        const messages: Record<number, string> = {
          1: "Location access is blocked. Allow location in your browser settings, then reload to show your position.",
          2: "Your location is currently unavailable. You can still explore the map.",
          3: "Finding your location timed out. You can still explore the map.",
        };
        setLocationMessage(
          "code" in error
            ? (messages[error.code] ??
                "Your location is unavailable. You can still explore the map.")
            : error.message,
        );
      },
    );
    return () => {
      disposed = true;
    };
  }, []);

  const points = React.useMemo(() => {
    return discoveries.map((d) => ({
      type: "Feature" as const,
      properties: {
        cluster: false,
        discoveryId: d.id,
        name: d.name,
        elevation: d.elevation,
      },
      geometry: {
        type: "Point" as const,
        coordinates: [d.longitude, d.latitude],
      },
    }));
  }, [discoveries]);

  const [bounds, setBounds] = React.useState<[number, number, number, number]>([
    -180, -90, 180, 90,
  ]);

  React.useEffect(() => {
    if (map) {
      const updateBounds = () => {
        const mapBounds = map.getBounds();
        if (mapBounds) {
          const ne = mapBounds.getNorthEast();
          const sw = mapBounds.getSouthWest();
          setBounds([sw.lng(), sw.lat(), ne.lng(), ne.lat()]);
        }
        setViewState((prev) => ({
          ...prev,
          zoom: map.getZoom() || prev.zoom,
          latitude: map.getCenter()?.lat() || prev.latitude,
          longitude: map.getCenter()?.lng() || prev.longitude,
          bearing: map.getHeading() ?? prev.bearing,
          pitch: map.getTilt() ?? prev.pitch,
        }));
      };

      const listener = map.addListener("idle", updateBounds);
      updateBounds();

      return () => {
        google.maps.event.removeListener(listener);
      };
    }
  }, [map]);

  const { clusters, supercluster } = useSupercluster({
    points,
    bounds,
    zoom: viewState.zoom,
    options: { radius: 50, maxZoom: 14 },
  });

  const activeMapTypeId = React.useMemo(() => {
    return mapMode === "STREET" ? "roadmap" : "satellite";
  }, [mapMode]);

  if (
    !process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    loadError ||
    providerError
  )
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
        <Layers className="size-8 text-[var(--muted)]" />
        <h2 className="text-lg font-semibold">Map unavailable</h2>
        <p className="max-w-sm text-sm text-[var(--muted)]">
          {providerError
            ? "Google Maps could not authorize this session or has reached a usage limit. You can still browse every saved place in the directory and archive."
            : loadError
              ? "The map provider could not load. Check your connection and try again."
              : "A Google Maps key is needed to display the map. Your saved places are still available in the directory and archive."}
        </p>
      </div>
    );
  if (!isLoaded)
    return (
      <div className="h-full w-full bg-[var(--background)] flex items-center justify-center text-[var(--muted)]">
        Loading Map...
      </div>
    );

  return (
    <div className="relative h-full w-full bg-[var(--background)]">
      {/* Map Style Toggle Overlay */}
      <div className="absolute right-4 top-4 z-20 flex items-center gap-1 rounded-[var(--radius-md)] border bg-[var(--surface)] p-1 font-sans shadow-[var(--shadow-soft)] ">
        <button
          type="button"
          aria-pressed={mapMode === "STREET"}
          onClick={() => {
            setMapMode("STREET");
          }}
          className={`flex items-center gap-1.5 rounded-[var(--radius-sm)] px-3 py-1.5 min-h-9 text-sm font-medium transition ${mapMode === "STREET" ? "bg-[var(--primary)] text-[var(--primary-foreground)] " : "text-[var(--muted)] hover:text-[var(--foreground)]"}`}
        >
          <Layers className="size-3.5" />
          Street
        </button>
        <button
          type="button"
          aria-pressed={mapMode === "SATELLITE"}
          onClick={() => {
            setMapMode("SATELLITE");
          }}
          className={`rounded-[var(--radius-sm)] px-3 py-1.5 min-h-9 text-sm font-medium transition ${mapMode === "SATELLITE" ? "bg-[var(--primary)] text-[var(--primary-foreground)] " : "text-[var(--muted)] hover:text-[var(--foreground)]"}`}
        >
          Satellite
        </button>
        <button
          type="button"
          aria-pressed={mapMode === "3D"}
          onClick={() => setMapMode("3D")}
          className={`flex items-center gap-1.5 rounded-[var(--radius-sm)] px-3 py-1.5 min-h-9 text-sm font-medium transition ${mapMode === "3D" ? "bg-[var(--primary)] text-[var(--primary-foreground)] " : "text-[var(--muted)] hover:text-[var(--foreground)]"}`}
        >
          <Mountain className="size-3.5" />
          3D
        </button>
      </div>

      <GoogleMap
        mapContainerStyle={{
          width: "100%",
          height: "100%",
          visibility: mapMode === "3D" ? "hidden" : "visible",
        }}
        center={{ lat: viewState.latitude, lng: viewState.longitude }}
        zoom={viewState.zoom}
        tilt={0}
        options={{
          mapTypeId: activeMapTypeId,
          disableDefaultUI: false,
          streetViewControl: true,
          mapTypeControl: false,
          // Discovery pins provide our place details; skip Google's POI popovers.
          clickableIcons: false,
          colorScheme: "LIGHT" as google.maps.ColorScheme,
        }}
        onLoad={setMap}
      >
        {/* GPX Route Polyline Overlay */}
        {routeLine && routeLine.length > 0 && (
          <Polyline
            path={routeLine}
            options={{
              strokeColor: "#2f5d46",
              strokeWeight: 5,
              strokeOpacity: 0.85,
            }}
          />
        )}

        {/* User Actual Geolocation Marker */}
        {showMyLocation && userGeolocation && (
          <OverlayView
            position={{
              lat: userGeolocation.latitude,
              lng: userGeolocation.longitude,
            }}
            mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET}
          >
            <div style={{ transform: "translate(-18px, -50%)" }}>
              <button
                type="button"
                aria-label="Copy my location coordinates"
                title="Copy location coordinates"
                className="flex items-center gap-2 whitespace-nowrap rounded-full border border-[var(--border-strong)] bg-[var(--surface)] p-1 pr-3 text-[var(--foreground)] shadow-[var(--shadow-soft)]"
                onClick={async (e) => {
                  e.stopPropagation();
                  try {
                    await navigator.clipboard.writeText(
                      `${userGeolocation.latitude.toFixed(6)}, ${userGeolocation.longitude.toFixed(6)}`,
                    );
                    setCopiedUserPin(true);
                    setTimeout(() => setCopiedUserPin(false), 2000);
                  } catch {
                    setLocationMessage(
                      "Clipboard unavailable. Your position is still marked on the map.",
                    );
                  }
                }}
              >
                <span className="flex size-7 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                  <LocateFixed className="size-4" />
                </span>
                <span className="text-xs font-semibold">
                  {copiedUserPin ? "Copied" : "My location"}
                </span>
              </button>
            </div>
          </OverlayView>
        )}

        {clusters.map((cluster) => {
          const [longitude, latitude] = cluster.geometry.coordinates;
          const {
            cluster: isCluster,
            point_count: pointCount,
            discoveryId,
            name,
            elevation,
          } = cluster.properties as ClusterProperties;

          if (isCluster) {
            return (
              <OverlayView
                key={`cluster-${cluster.id}`}
                position={{ lat: latitude, lng: longitude }}
                mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET}
              >
                <div style={{ transform: "translate(-50%, -50%)" }}>
                  <button
                    type="button"
                    aria-label={`Zoom to ${pointCount} places`}
                    className="flex size-10 items-center justify-center rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] text-sm font-semibold text-[var(--accent)] shadow-[var(--shadow-soft)]"
                    onClick={() => {
                      const zoom = Math.min(
                        supercluster?.getClusterExpansionZoom(
                          cluster.id as number,
                        ) || 12,
                        16,
                      );
                      if (map) {
                        map.panTo({ lat: latitude, lng: longitude });
                        map.setZoom(zoom);
                      }
                    }}
                  >
                    {pointCount}
                  </button>
                </div>
              </OverlayView>
            );
          }

          return (
            <OverlayView
              key={`marker-${discoveryId}`}
              position={{ lat: latitude, lng: longitude }}
              mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET}
            >
              <div style={{ transform: "translate(-50%, -100%)" }}>
                <button
                  type="button"
                  aria-label={`Show ${name}`}
                  className="group relative flex flex-col items-center cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectDiscovery(discoveryId);
                  }}
                >
                  {/* Tooltip on hover */}
                  <div className="absolute bottom-full mb-2 hidden group-hover:flex flex-col items-center pointer-events-none z-20">
                    <div className="flex items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-sm)] border bg-[var(--surface)] px-3 py-1.5 font-sans text-sm text-[var(--foreground)] shadow-[var(--shadow-soft)]">
                      <span className="font-bold">{name}</span>
                      {elevation && (
                        <span className="font-semibold text-[var(--accent)]">
                          ({elevation}m)
                        </span>
                      )}
                    </div>
                    <div className="-mt-1 size-2 rotate-45 border-b border-r bg-[var(--surface)]" />
                  </div>

                  {/* Marker Pin */}
                  <div
                    className={`flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 py-1.5   transition-all  group-hover:shadow-[var(--shadow-soft)] ${
                      activeDossierId === discoveryId
                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface)]"
                    }`}
                  >
                    <Mountain className="size-4" />
                    <span className="text-xs font-bold font-sans tracking-tight max-w-[120px] truncate">
                      {name}
                    </span>
                  </div>
                  <div className="h-2.5 w-1 rounded-b-sm bg-[var(--border-strong)] " />
                </button>
              </div>
            </OverlayView>
          );
        })}
      </GoogleMap>
      {mapMode === "3D" && (
        <TerrainMap
          discoveries={discoveries}
          activeDiscovery={activeDiscovery}
          initialView={viewState}
          routeLine={routeLine}
          userGeolocation={showMyLocation ? userGeolocation : null}
          onSelectDiscovery={onSelectDiscovery}
          onFallback={() => setMapMode("SATELLITE")}
        />
      )}
      {routeMessage && (
        <p
          role="status"
          className="absolute left-3 top-20 z-10 max-w-sm rounded border bg-[var(--surface)] p-3 text-sm"
        >
          Track overlay unavailable. Open full details for the attachment and
          analysis.
        </p>
      )}
      {showMyLocation && locationMessage && (
        <div
          role="status"
          className="absolute top-20 left-3 right-3 z-10 mx-auto max-w-md rounded-[var(--radius-md)] border bg-[var(--surface)] px-4 py-3 text-xs text-[var(--muted)] shadow-[var(--shadow-soft)]"
        >
          {locationMessage}
        </div>
      )}
    </div>
  );
}
