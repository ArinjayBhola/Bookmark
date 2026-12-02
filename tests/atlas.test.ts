import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeTrack } from "../src/lib/gpx";
import { getMediaUrl } from "../src/lib/media";
import { discoverySchema } from "../src/lib/discovery-form";
test("blank optional measurements stay absent; zero coordinates are valid", () => {
  const basic = discoverySchema.parse({
    name: "A place",
    state: "A state",
    latitude: "",
    longitude: "",
    elevation: "",
  });
  assert.equal(basic.latitude, undefined);
  assert.equal(basic.longitude, undefined);
  assert.equal(basic.elevation, undefined);
  const zero = discoverySchema.parse({
    name: "A place",
    state: "A state",
    latitude: "0",
    longitude: "0",
  });
  assert.equal(zero.latitude, 0);
  assert.equal(zero.longitude, 0);
});
test("editing retains supported research fields and validates geography and scores", () => {
  const data = {
    name: "A place",
    state: "A state",
    localName: "Local name",
    routeNotes: "Keep\nspacing",
    waterSources: "Stream",
    permits: "Required",
    difficulty: "TECHNICAL",
    altitudeGain: 1200,
    remotenessScore: 8,
    customInfo: [{ label: "Valley", value: "Upper" }],
  };
  assert.deepEqual(discoverySchema.parse(data), data);
  assert.equal(
    discoverySchema.safeParse({ ...data, latitude: 91 }).success,
    false,
  );
  assert.equal(
    discoverySchema.safeParse({ ...data, remotenessScore: 1.5 }).success,
    false,
  );
  assert.equal(
    discoverySchema.safeParse({ ...data, name: "  " }).success,
    false,
  );
  assert.equal(
    discoverySchema.parse({ ...data, difficulty: "" }).difficulty,
    null,
  );
});
test("private media resolves through one proxy while external media stays external", () => {
  assert.equal(
    getMediaUrl({
      url: "https://account.r2.cloudflarestorage.com/bucket/gpx/a.gpx",
      key: "gpx/a.gpx",
    }),
    "/api/media?key=gpx%2Fa.gpx",
  );
  assert.equal(
    getMediaUrl({
      url: "https://account.r2.cloudflarestorage.com/bucket/images/a.jpg",
    }),
    "/api/media?key=images%2Fa.jpg",
  );
  assert.equal(
    getMediaUrl({ url: "https://example.org/a.jpg", key: "external-key" }),
    "https://example.org/a.jpg",
  );
});
test("track distance and ascent do not join separate segments", () => {
  const result = analyzeTrack([
    { lat: 0, lon: 0, ele: 100, segment: 0 },
    { lat: 0, lon: 0.01, ele: 150, segment: 0 },
    { lat: 30, lon: 80, ele: 1000, segment: 1 },
    { lat: 30, lon: 80.01, ele: 1020, segment: 1 },
  ]);
  assert.ok(result.distance > 2 && result.distance < 2.2);
  assert.equal(result.gain, 70);
  assert.equal(result.min, 100);
  assert.equal(result.max, 1020);
});
test("missing elevation never becomes a sea-level point or an ascent claim", () => {
  const result = analyzeTrack([
    { lat: 0, lon: 0, ele: null, segment: 0 },
    { lat: 0, lon: 0.01, ele: 100, segment: 0 },
  ]);
  assert.equal(result.completeElevation, false);
  assert.equal(result.gain, null);
  assert.equal(result.min, 100);
  const empty = analyzeTrack([
    { lat: 0, lon: 0, ele: null, segment: 0 },
    { lat: 0, lon: 0.01, ele: null, segment: 0 },
  ]);
  assert.equal(empty.min, null);
  assert.equal(empty.max, null);
});
