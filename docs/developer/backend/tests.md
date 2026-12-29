# Backend tests

| Source | Scope |
| --- | --- |
| [Store cases](../../../packages/backend/src/__tests__/store.test.ts) | In-memory CRUD, filters, events, graph queries |
| [Route logic cases](../../../packages/backend/src/__tests__/routes.test.ts) | Store operations delegated to by the HTTP layer and normalization cases |
| [Graph integrity cases](../../../packages/backend/src/__tests__/graph-integrity.test.ts) | Fastify injection, network bounds, PATCH readback, deletion and graph queries with [optional Neo4j coverage](../../testing.md#persistent-graph-checks) |
| [Research route cases](../../../packages/backend/src/__tests__/research-routes.test.ts) | Fastify injection using stubbed upstream responses |

See [testing](../../testing.md) for the workspace commands and coverage scope.
