# backend/src/

Backend source code. Entry point: `server.ts`.

| File/Dir | Description |
|----------|-------------|
| `server.ts` | Fastify server bootstrap (port 3001, CORS, route registration) |
| `store.ts` | `IGraphStore` interface + lazy proxy singleton |
| `routes/` | 4 route modules (persons, edges, graph, research) |
| [`__tests__/`](tests.md) | Store, route logic, and research route suites |
