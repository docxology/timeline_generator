# Workspace contracts

The manifests mark both [`shared`](../../packages/shared/package.json) and
[`seed-data`](../../packages/seed-data/package.json) as private workspace
packages. Their package roots export the TypeScript source entry points.

| Owner | Names at the package root |
| --- | --- |
| [`shared` types](../../packages/shared/src/types.ts) | `Place`, `Source`, `Affiliation`, `Occupation`, `MajorWork`, `Person`, `TemporalEvent`, `Edge`, `FocalGraph`, `NetworkResponse`, `TimelineData`, `PathResult`, `EnrichmentResult`, `GraphNode`, `GraphLink` |
| [`shared` enums](../../packages/shared/src/constants.ts) | `EdgeType`, `EdgeCategory`, `EventType`, `DatePrecision`, `EdgeDirection` |
| [`shared` defaults and mappings](../../packages/shared/src/constants.ts) | `EDGE_TYPE_TO_CATEGORY`, `EDGE_CATEGORY_COLORS`, `DEFAULT_VISIBLE_CATEGORIES`, `CONFIDENCE_TIERS`, `DOMAIN_COLORS`, `LAYER_PRESETS` |
| [`shared` record schemas](../../packages/shared/src/schemas.ts) | `PlaceSchema`, `SourceSchema`, `PersonSchema`, `TemporalEventSchema`, `EdgeSchema`, `FocalGraphSchema` |
| [`shared` mutation schemas](../../packages/shared/src/schemas.ts) | `CreatePersonSchema`, `UpdatePersonSchema`, `CreateEdgeSchema`, `UpdateEdgeSchema`, `CreateEventSchema` |
| [`seed-data` barrel](../../packages/seed-data/src/index.ts) | `seedPersons`, `seedEdges`, `seedEvents`, the packaged graph records described in the [seed guide](../seed-data.md) |

Use the shared Zod schemas when a caller needs explicit validation. The
current person and edge route handlers pass JSON bodies to the store; the
presence of a shared schema does not define an automatic HTTP validation
response. See the [data model](../data-model.md) for record conventions.

The backend [`IGraphStore`](../../packages/backend/src/store.ts) owns person,
edge and event operations, ego networks and paths, timeline data, degrees and
counts. `setGraphStore` registers the implementation, `getStore` requires
registration, and the `store` proxy resolves it for the routes. The same module
provides `getTimelineTimeRange` for the timeline response.
[Server startup](../../packages/backend/src/server.ts) initializes Neo4j,
applies constraints and hydrates the seed before registering the
[Neo4j store](../../packages/backend/src/neo4jStore.ts). The
[in-memory test store](../developer/backend/tests.md) supports the route suite.

## Local commands

Run these from the checkout root using the [workspace manifest](../../package.json)
and [Node pin](../../.node-version).

| Command | Behavior |
| --- | --- |
| `pnpm dev` | Runs the Fastify and Vite development scripts concurrently. `pnpm dev:backend` and `pnpm dev:frontend` run either script separately. Backend startup requires a reachable Neo4j. |
| `pnpm build` | Builds `shared`, `seed-data`, `backend`, and `frontend` in that order. |
| `pnpm test` | Runs the `shared`, `seed-data`, and `backend` Vitest suites without starting the app or a live Neo4j instance. |
| `pnpm --filter backend start` | Runs the compiled backend entry point. Build the workspace first and configure Neo4j as described in [Configuration](../configuration.md). |
| `pnpm --filter frontend preview` | Previews the built frontend with Vite. See the [frontend guide](../frontend-guide.md) for the browser and backend development topology. |
| [`./run.sh`](../../run.sh) | Checks prerequisites, prepares dependencies and Docker Compose Neo4j, and runs the normal verification and launch stages. `--skip-tests` skips the test stage. `--test-only` skips the final app launch after preparation and tests. |
