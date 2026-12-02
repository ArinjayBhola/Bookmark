# Terrain Vault

A personal mountain discovery and expedition research archive. The interface is a light-only field atlas built with Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Radix primitives, and TanStack Query. PostgreSQL is accessed through Drizzle; the existing Prisma packages are not the active data layer.

## Local review

```sh
npm ci
npm run dev
```

Open http://localhost:3000. The existing `.env` supplies local configuration. No database reset, migration, or seed is needed for this redesign.

- `/`: Explore — synchronized place directory and map, mobile map/list views, selection previews.
- `/tracking`: Archive — server search and pagination, with `search`, `region`, and `page` query parameters.
- `/dossier/[id]`: the complete discovery workspace, including research, logistics, journals, packing, weather, GPX analysis, and attachments.
- `/home`: personal tool launcher with the existing external destinations.

Search: Ctrl/Cmd+K. Add discovery: Ctrl/Cmd+I. Alt+M opens Explore; Alt+T opens Archive. Global shortcuts leave editable fields alone.

## Integrations

Configure `DATABASE_URL`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and optionally `R2_BUCKET_NAME` in `.env`. Keep database and storage credentials server-side. Maps need the provider APIs enabled for the configured key, including 3D terrain where supported.

Weather uses Open-Meteo through `/api/weather`. Geographic autofill uses Nominatim and only fills empty geography fields; manual entry is always available. Saved geographic choices remain in browser storage under the existing keys.

Uploads use `/api/upload`; private R2 attachments use `/api/media`. Missing storage configuration produces an error instead of substituting demonstration media. Removing attachment records or deleting a discovery leaves the physical storage objects in place. There is no application authentication; the redesign does not add or imply an access-control system.

GPX requires track segments containing track points. Route-only and waypoint-only files are unsupported. Distance and elevation gain are approximate; missing elevation does not become zero elevation. The weather indicator is an experimental heuristic, not an official avalanche bulletin or a mountain safety assessment. Journals preserve plain text, without Markdown rendering.

## Validation

```sh
npm run lint
npx tsc --noEmit
node --import tsx --test tests/atlas.test.ts
npm run build
```

Do not run persistence tests against the personal database. Use an isolated database and disposable storage prefix before exercising create, update, journal, packing, and upload/readback end to end.
