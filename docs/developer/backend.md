# Backend package

Fastify REST API backed by Neo4j graph database, 19 endpoints including health, and Perplexity AI integration.

## Architecture

```
src/
├── server.ts           # Fastify server bootstrap (port 3001)
├── store.ts           # IGraphStore interface + singleton
├── routes/
│   ├── persons.ts     # 8 person CRUD + events + network routes
│   ├── edges.ts       # 5 edge CRUD routes
│   ├── graph.ts       # 3 graph query routes (timeline, paths, full)
│   └── research.ts    # 2 Perplexity research routes
└── __tests__/
    ├── store.test.ts           # In-memory IGraphStore cases
    ├── routes.test.ts          # Store-level route cases and normalization cases
    ├── graph-integrity.test.ts # HTTP and store contracts with optional Neo4j checks
    └── research-routes.test.ts # Fastify injection cases for add/enrich
```

## Key Components

### IGraphStore (`store.ts`)

Async graph store interface implemented by Neo4jStore (Cypher queries) in production. 19 interface methods covering:

- Person CRUD + filtered queries (search, domain, year range)
- Edge CRUD + person-scoped queries
- Event creation and chronological retrieval
- BFS ego network traversal
- Shortest path finding
- Timeline data aggregation
- Degree computation

### Routes

Route modules register the application endpoints. The server adds `/api/health`. See [API reference](../api-reference.md) for full documentation.

## Running

```bash
pnpm --filter backend dev      # Start on port 3001
pnpm --filter backend test     # Run the backend suite
pnpm --filter backend build    # tsc → dist/
```

## Environment

| Variable | Required | Description |
|----------|----------|-------------|
| `PERPLEXITY_API_KEY` | No | Enables AI research; graceful fallback if missing |
| `PORT` | No | Server port (default: 3001) |

[Backend developer guide](backend/README.md).
