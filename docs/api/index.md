# API index — timeline_generator

Timeline Generator exposes a Fastify REST API under `/api/` (default base URL
`http://localhost:3001`, Vite proxy `/api`), shared TypeScript contracts, and
an internal browser `api` client. This index maps the public API surfaces to
their maintained references; the detailed references are the source of truth.

## REST API (19 routes)

| Group | Routes | Detailed reference |
| --- | --- | --- |
| Health | `GET /api/health` | [api-reference.md](../api-reference.md#health-check) |
| Persons | list/filter, get, create, update, delete, events, ego network (8 routes) | [api-reference.md](../api-reference.md#persons) |
| Edges | list/filter, get, create, update, delete (5 routes) | [api-reference.md](../api-reference.md#edges) |
| Graph queries | `GET /api/graph/full`, `GET /api/timeline`, `GET /api/paths` (3 routes) | [api-reference.md](../api-reference.md) |
| Research | Perplexity-powered research and enrichment (2 routes; optional key, documented HTTP 200 fallback) | [api-reference.md](../api-reference.md#research-perplexity-ai) and [research.md](../research.md) |

Route registration lives in `packages/backend/src/routes/`
(`persons.ts`, `edges.ts`, `graph.ts`, `research.ts`) with server setup in
`packages/backend/src/server.ts`; see
[../developer/backend/routes.md](../developer/backend/routes.md).

## Browser client

The internal `api` object in `packages/frontend/src/api/client.ts` has 14
methods mapping to the REST routes; see
[../developer/frontend/api.md](../developer/frontend/api.md).

## Shared contracts and workspace exports

`packages/shared` exports types, Zod schemas, enums, and constants;
`packages/seed-data` exports the Fuller network dataset; `packages/backend`
exports the internal graph-store interface. See
[workspace.md](workspace.md) for the full export list and local commands.

## Verification

[../testing.md](../testing.md) covers the Vitest suites (`pnpm test`) and
in-memory test scope; [../verification.md](../verification.md) covers the
Python repository-standard checks and manuscript validation/rendering.
[../manuscript/README.md](../manuscript/README.md) documents the pinned
Template manuscript render.
