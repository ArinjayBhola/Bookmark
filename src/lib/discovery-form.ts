import * as z from "zod";

const optionalNumber = (min?: number, max?: number) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z
      .number()
      .min(min ?? -Infinity)
      .max(max ?? Infinity)
      .optional(),
  );
export const discoverySchema = z.object({
  name: z.string().trim().min(1, "Place name is required"),
  localName: z.string().optional(),
  latitude: optionalNumber(-90, 90),
  longitude: optionalNumber(-180, 180),
  elevation: optionalNumber(),
  region: z.string().optional(),
  state: z.string().trim().min(1, "State is required"),
  country: z.string().optional(),

  routeNotes: z.string().optional(),
  difficulty: z.preprocess(
    (v) => (v === "" ? null : v),
    z
      .enum(["EASY", "MODERATE", "STRENUOUS", "TECHNICAL", "EXTREME"])
      .nullable()
      .optional(),
  ),
  technicality: z.string().optional(),
  waterSources: z.string().optional(),
  campsites: z.string().optional(),
  permits: z.string().optional(),
  riskNotes: z.string().optional(),
  acclimatization: z.string().optional(),
  altitudeGain: optionalNumber(),
  crowdLevel: z.string().optional(),
  remotenessScore: optionalNumber(1, 10).refine(
    (v) => v == null || Number.isInteger(v),
    "Use a whole number from 1 to 10",
  ),
  whySaved: z.string().optional(),
  expeditionDreams: z.string().optional(),
  bestSeason: z.string().optional(),
  futureIdeas: z.string().optional(),
  emotionalNotes: z.string().optional(),
  comparisons: z.string().optional(),

  externalLinks: z.array(z.string()).optional(),
  customInfo: z
    .array(z.object({ label: z.string(), value: z.string() }))
    .optional(),
});

export type DiscoveryFormValues = z.infer<typeof discoverySchema>;
