export interface TrackPoint {
  lat: number;
  lon: number;
  ele: number | null;
  segment: number;
}
export function readGPX(text: string): TrackPoint[] {
  const xml = new DOMParser().parseFromString(text, "application/xml");
  if (xml.querySelector("parsererror"))
    throw Error("This file is not valid GPX XML.");
  const segments = Array.from(xml.getElementsByTagName("trkseg"));
  const points: TrackPoint[] = [];
  segments.forEach((segment, index) =>
    Array.from(segment.getElementsByTagName("trkpt")).forEach((p) => {
      const lat = p.getAttribute("lat");
      const lon = p.getAttribute("lon");
      const elevation = p.getElementsByTagName("ele")[0]?.textContent;
      if (
        lat == null ||
        lon == null ||
        !Number.isFinite(Number(lat)) ||
        !Number.isFinite(Number(lon)) ||
        Math.abs(Number(lat)) > 90 ||
        Math.abs(Number(lon)) > 180
      )
        return;
      points.push({
        lat: Number(lat),
        lon: Number(lon),
        ele:
          elevation?.trim() && Number.isFinite(Number(elevation))
            ? Number(elevation)
            : null,
        segment: index,
      });
    }),
  );
  if (points.length < 2)
    throw Error(
      "No supported track found. Use a GPX file with at least two track points; route-only and waypoint-only files are not supported.",
    );
  return points;
}
export function analyzeTrack(points: TrackPoint[]) {
  let distance = 0;
  let gain = 0;
  const profile = points.map((p, i) => {
    const prev = points[i - 1];
    if (prev && p.segment === prev.segment) {
      const rad = Math.PI / 180;
      const a =
        Math.sin(((p.lat - prev.lat) * rad) / 2) ** 2 +
        Math.cos(prev.lat * rad) *
          Math.cos(p.lat * rad) *
          Math.sin(((p.lon - prev.lon) * rad) / 2) ** 2;
      distance +=
        6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
      if (p.ele != null && prev.ele != null)
        gain += Math.max(0, p.ele - prev.ele);
    }
    return { ...p, distance };
  });
  const elevations = points.flatMap((p) => (p.ele == null ? [] : [p.ele]));
  return {
    distance,
    gain: elevations.length === points.length ? gain : null,
    min: elevations.length ? elevations.reduce((a, b) => Math.min(a, b)) : null,
    max: elevations.length ? elevations.reduce((a, b) => Math.max(a, b)) : null,
    completeElevation: elevations.length === points.length,
    profile,
  };
}
