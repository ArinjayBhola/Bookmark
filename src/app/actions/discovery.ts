"use server";

import { db } from "@/db";
import { discoveries, media, journalEntries } from "@/db/schema";
import { Difficulty, FileType } from "@/db/enums";
import {
  eq,
  and,
  or,
  ilike,
  gte,
  lte,
  desc,
  count,
  notInArray,
} from "drizzle-orm";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";

export interface GetDiscoveriesParams {
  region?: string;
  search?: string;
  bounds?: {
    _sw: { lat: number; lng: number };
    _ne: { lat: number; lng: number };
  };
}

export interface GetDiscoveriesPageParams extends GetDiscoveriesParams {
  page?: number;
  pageSize?: number;
}

function buildDiscoveryConditions({
  region = "ALL",
  search = "",
  bounds,
}: GetDiscoveriesParams) {
  const conditions = [];

  if (region && region !== "ALL") {
    conditions.push(eq(discoveries.region, region));
  }

  if (search && search.trim() !== "") {
    const searchTerm = `%${search.trim()}%`;
    conditions.push(
      or(
        ilike(discoveries.name, searchTerm),
        ilike(discoveries.localName, searchTerm),
        ilike(discoveries.region, searchTerm),
        ilike(discoveries.state, searchTerm),
        ilike(discoveries.country, searchTerm),
      ),
    );
  }

  if (bounds) {
    conditions.push(
      and(
        gte(discoveries.latitude, bounds._sw.lat),
        lte(discoveries.latitude, bounds._ne.lat),
        gte(discoveries.longitude, bounds._sw.lng),
        lte(discoveries.longitude, bounds._ne.lng),
      ),
    );
  }

  return conditions.length > 0 ? and(...conditions) : undefined;
}

const getDiscoveriesCached = unstable_cache(
  async (region: string, search: string, boundsStr: string) => {
    const where = buildDiscoveryConditions({
      region,
      search,
      bounds: boundsStr === "NONE" ? undefined : JSON.parse(boundsStr),
    });

    const results = await db.query.discoveries.findMany({
      columns: {
        id: true,
        name: true,
        localName: true,
        latitude: true,
        longitude: true,
        elevation: true,
        region: true,
        state: true,
        country: true,
        bestSeason: true,
      },
      where,
      with: {
        media: true,
      },
      orderBy: [desc(discoveries.createdAt)],
    });

    return results;
  },
  ["discoveries-list-cache"],
  { tags: ["discoveries"], revalidate: 3600 },
);

export async function getDiscoveries(params: GetDiscoveriesParams = {}) {
  const { region = "ALL", search = "", bounds } = params;
  const boundsStr = bounds ? JSON.stringify(bounds) : "NONE";

  return await getDiscoveriesCached(region, search, boundsStr);
}

export async function getDiscoveriesPage(
  params: GetDiscoveriesPageParams = {},
) {
  const requestedPage = Number.isFinite(params.page)
    ? Math.max(1, Math.floor(params.page || 1))
    : 1;
  const pageSize = Number.isFinite(params.pageSize)
    ? Math.min(50, Math.max(5, Math.floor(params.pageSize || 12)))
    : 12;
  const where = buildDiscoveryConditions(params);
  const totalRows = await db
    .select({ value: count() })
    .from(discoveries)
    .where(where);
  const total = Number(totalRows[0]?.value || 0);
  const page = Math.min(
    requestedPage,
    Math.max(1, Math.ceil(total / pageSize)),
  );
  const items = await db.query.discoveries.findMany({
    where,
    with: { media: true },
    orderBy: [desc(discoveries.createdAt)],
    limit: pageSize,
    offset: (page - 1) * pageSize,
  });

  return {
    items,
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getDiscoveryById(id: string) {
  if (!id) return null;
  const getCached = unstable_cache(
    async () => {
      const discovery = await db.query.discoveries.findFirst({
        where: eq(discoveries.id, id),
        with: {
          media: true,
        },
      });

      if (!discovery) return null;
      return discovery;
    },
    [`discovery-detail-${id}`],
    { tags: ["discoveries", `discovery-detail-${id}`], revalidate: 3600 },
  );

  return await getCached();
}

export async function createDiscovery(data: {
  name: string;
  localName?: string;
  latitude?: number | null;
  longitude?: number | null;
  elevation?: number | null;
  region?: string;
  state: string;
  country?: string;
  routeNotes?: string;
  difficulty?: Difficulty | null;
  technicality?: string;
  bestSeason?: string;
  waterSources?: string;
  campsites?: string;
  permits?: string;
  riskNotes?: string;
  acclimatization?: string;
  altitudeGain?: number | null;
  crowdLevel?: string;
  remotenessScore?: number | null;
  whySaved?: string;
  expeditionDreams?: string;
  futureIdeas?: string;
  emotionalNotes?: string;
  comparisons?: string;
  externalLinks?: string[];
  customInfo?: unknown;
  media?: {
    id?: string;
    name: string;
    fileType: FileType;
    url: string;
    key: string;
    size: number;
    mimeType: string;
  }[];
}) {
  const { media: mediaItems, ...fields } = data;

  const [discovery] = await db
    .insert(discoveries)
    .values({
      ...fields,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .returning();

  if (mediaItems && mediaItems.length > 0) {
    await db.insert(media).values(
      mediaItems.map((m) => ({
        ...m,
        discoveryId: discovery.id,
      })),
    );
  }

  const createdDiscovery = await getDiscoveryById(discovery.id);

  revalidateTag("discoveries", { expire: 0 });
  revalidateTag("exploration-stats", { expire: 0 });
  revalidatePath("/");
  revalidatePath("/tracking");
  return createdDiscovery;
}

export async function updateDiscovery(
  id: string,
  data: Partial<{
    name: string;
    localName?: string;
    latitude: number | null;
    longitude: number | null;
    elevation?: number | null;
    region?: string;
    state?: string;
    country?: string;
    routeNotes?: string;
    difficulty?: Difficulty | null;
    technicality?: string;
    bestSeason?: string;
    waterSources?: string;
    campsites?: string;
    permits?: string;
    riskNotes?: string;
    acclimatization?: string;
    altitudeGain?: number | null;
    crowdLevel?: string;
    remotenessScore?: number | null;
    whySaved?: string;
    expeditionDreams?: string;
    futureIdeas?: string;
    emotionalNotes?: string;
    comparisons?: string;
    externalLinks?: string[];
    customInfo?: unknown;
    media?: {
      id?: string;
      name: string;
      fileType: FileType;
      url: string;
      key: string;
      size: number;
      mimeType: string;
    }[];
  }>,
) {
  const { media: mediaItems, ...fields } = data;

  await db.transaction(async (tx) => {
    await tx
      .update(discoveries)
      .set({ ...fields, updatedAt: new Date() })
      .where(eq(discoveries.id, id));
    if (mediaItems) {
      const existing = await tx.query.media.findMany({
        where: eq(media.discoveryId, id),
      });
      const owned = new Set(existing.map((m) => m.id));
      const retained = mediaItems
        .filter((m) => m.id && owned.has(m.id))
        .map((m) => m.id!);
      await tx
        .delete(media)
        .where(
          retained.length
            ? and(eq(media.discoveryId, id), notInArray(media.id, retained))
            : eq(media.discoveryId, id),
        );
      for (const m of mediaItems) {
        const values = {
          name: m.name,
          fileType: m.fileType,
          url: m.url,
          key: m.key,
          size: m.size,
          mimeType: m.mimeType,
          discoveryId: id,
        };
        if (m.id && owned.has(m.id))
          await tx
            .update(media)
            .set(values)
            .where(and(eq(media.id, m.id), eq(media.discoveryId, id)));
        else await tx.insert(media).values(values);
      }
    }
  });

  revalidateTag("discoveries", { expire: 0 });
  revalidateTag("discovery-detail", { expire: 0 });
  revalidateTag(`discovery-detail-${id}`, { expire: 0 });
  revalidateTag("exploration-stats", { expire: 0 });
  revalidatePath("/");
  revalidatePath(`/dossier/${id}`);
  revalidatePath("/tracking");

  const updatedDiscovery = await getDiscoveryById(id);
  return updatedDiscovery;
}

export async function deleteDiscovery(id: string) {
  await db.delete(discoveries).where(eq(discoveries.id, id));

  revalidateTag("discoveries", { expire: 0 });
  revalidateTag("discovery-detail", { expire: 0 });
  revalidateTag("exploration-stats", { expire: 0 });
  revalidatePath("/");
  revalidatePath("/tracking");
  return true;
}

const getExplorationStatsCached = unstable_cache(
  async () => {
    const allDiscoveries = await db.query.discoveries.findMany({
      columns: {
        region: true,
        altitudeGain: true,
        elevation: true,
        difficulty: true,
      },
    });

    const statusCounts = {
      VISITED: 0,
      PLANNED: 0,
      DREAM_EXPEDITION: 0,
      COMPLETED: 0,
      ABANDONED: 0,
    };

    const difficultyCounts = {
      EASY: 0,
      MODERATE: 0,
      STRENUOUS: 0,
      TECHNICAL: 0,
      EXTREME: 0,
    };

    const regionCounts: Record<string, number> = {};
    let totalAltitudeGain = 0;
    let highestElevation = 0;

    allDiscoveries.forEach((d) => {
      if (d.region) {
        regionCounts[d.region] = (regionCounts[d.region] || 0) + 1;
      }
      if (d.altitudeGain) {
        totalAltitudeGain += d.altitudeGain;
      }
      if (d.elevation && d.elevation > highestElevation) {
        highestElevation = d.elevation;
      }
      if (d.difficulty && d.difficulty in difficultyCounts) {
        difficultyCounts[d.difficulty as keyof typeof difficultyCounts] += 1;
      }
    });

    return {
      total: allDiscoveries.length,
      statusCounts,
      difficultyCounts,
      regionCounts,
      totalAltitudeGain,
      highestElevation,
    };
  },
  ["exploration-stats-cache"],
  { tags: ["discoveries", "exploration-stats"], revalidate: 3600 },
);

export async function getExplorationStats() {
  return await getExplorationStatsCached();
}

export async function addJournalEntry(
  discoveryId: string,
  data: { title: string; content: string },
) {
  const [entry] = await db
    .insert(journalEntries)
    .values({
      discoveryId,
      title: data.title,
      content: data.content,
      date: new Date(),
    })
    .returning();

  revalidateTag("discoveries", { expire: 0 });
  revalidateTag("discovery-detail", { expire: 0 });
  revalidateTag(`discovery-detail-${discoveryId}`, { expire: 0 });
  revalidatePath(`/dossier/${discoveryId}`);
  return entry;
}
