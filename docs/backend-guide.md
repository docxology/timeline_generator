# Backend Guide

The backend is a Fastify-based REST API that serves graph data from a Neo4j graph database.

## Entry Point

**File:** `packages/backend/src/server.ts`

Initializes Fastify with:

- **Neo4j Initialization** — connects to Neo4j via Bolt protocol, applies schema constraints, hydrates seed data on first boot
- **Store Injection** — swaps the global store to `Neo4jStore` for persistent graph operations
- **CORS** — allows frontend dev servers (ports 5173, 5174, 3000)
- **Pino logging** — structured JSON logs with pino-pretty for development
- **Route registration** — modular route files for persons, edges, graph queries, and research
- **Health check** — `GET /api/health` returns server status, engine type, and version
- **Graceful shutdown** — closes Fastify and Neo4j driver on SIGINT/SIGTERM

## Neo4j Graph Store

**File:** `packages/backend/src/neo4jStore.ts`

The `Neo4jStore` class implements the `IGraphStore` interface using Cypher queries against the Neo4j database.

### IGraphStore Interface

**File:** `packages/backend/src/store.ts`

Defines the storage contract. All routes import and call methods on a lazy proxy singleton — the implementation is injected at boot.

### Methods

#### Person Operations

| Method | Signature | Description |
|---|---|---|
| `getAllPersons` | `(filters?) → Promise<Person[]>` | Cypher MATCH with WHERE conditions |
| `getPersonById` | `(id) → Promise<Person \| undefined>` | Cypher MATCH by id property |
| `createPerson` | `(data) → Promise<Person>` | Cypher CREATE with serialized props |
| `updatePerson` | `(id, data) → Promise<Person \| undefined>` | Cypher SET += partial update |
| `deletePerson` | `(id) → Promise<boolean>` | Removes the person, incident relationships and solely owned events |

#### Edge Operations

| Method | Signature | Description |
|---|---|---|
| `getAllEdges` | `() → Promise<Edge[]>` | MATCH directed relationships |
| `getEdgeById` | `(id) → Promise<Edge \| undefined>` | MATCH by relationship property |
| `getEdgesForPerson` | `(personId, edgeTypes?) → Promise<Edge[]>` | Undirected MATCH with deduplication |
| `createEdge` | `(data) → Promise<Edge>` | CREATE with dynamic relationship type |
| `updateEdge` | `(id, data) → Promise<Edge \| undefined>` | SET += on relationship properties |
| `deleteEdge` | `(id) → Promise<boolean>` | DELETE relationship by property |

#### Event Operations

| Method | Signature | Description |
|---|---|---|
| `getEventsForPerson` | `(personId) → Promise<TemporalEvent[]>` | MATCH via HAS_EVENT relationship |
| `createEvent` | `(data) → Promise<TemporalEvent>` | CREATE Event node + HAS_EVENT link |

#### Deletion behavior

| Operation | Neo4j | In-memory test store |
| --- | --- | --- |
| Delete a person | In one transaction, remove linked events with no other `Person` owner, then detach and delete the person. Shared events keep their other `HAS_EVENT` links. If their `personId` names the deleted person, it changes to the lexicographically smallest surviving owner ID. | Remove the person, incident edges and events with that `personId`. The fixture supports one owner per event. |
| Delete an edge | Deletes the matching relationship and preserves connected nodes. | Removes the edge entry and preserves its endpoint people and event records. |

The REST API has no event deletion route. The events route for a deleted
person returns `404` because it first checks for the person.
[Graph integrity tests](testing.md#persistent-graph-checks) cover deletion
and event counts in memory and optionally in Neo4j. See the
[Neo4j DELETE reference](https://neo4j.com/docs/cypher-manual/current/clauses/delete/)
for relationship detachment.

#### Graph Algorithms

| Method | Signature | Description |
|---|---|---|
| `getEgoNetwork` | `(personId, depth?, edgeTypes?) → Promise<NetworkResponse>` | Breadth-first traversal, one to three hops, with bound ID and edge type lists |
| `findShortestPath` | `(fromId, toId) → Promise<PathResult \| null>` | Native `shortestPath()` Cypher function |
| `getTimelineData` | `(personIds?) → Promise<TimelineData>` | Aggregated timeline with events and edges |
| `getDegreesMap` | `() → Promise<Map<string, number>>` | Count incident person links, including zero for isolated people |
| `getCounts` | `() → Promise<{persons, edges, events}>` | Count people, directed person-to-person links and event nodes separately |

## Seed Data Hydration

**File:** `packages/backend/src/hydrate.ts`

At startup, the server applies uniqueness constraints for `Person.id` and
`Event.id` before seed hydration. In one write transaction, hydration checks
for existing `:Person` nodes. If none exist, it inserts:

1. All seed persons (20) as `:Person` nodes
2. All seed edges (42) as typed relationships
3. All seed events (46) as `:Event` nodes linked via `-[:HAS_EVENT]->`

If a seed insert fails before commit, the transaction rolls back its inserts
and a later start can retry. If any `:Person` nodes already exist, hydration
skips the seed inserts.

## Route Modules

### `routes/persons.ts`

Handles `/api/persons/*` — CRUD, events, and ego network.

### `routes/edges.ts`

Handles `/api/edges/*` — CRUD operations.

### `routes/graph.ts`

Handles `/api/graph/full`, `/api/timeline`, and `/api/paths`.

### `routes/research.ts`

Handles `/api/research` and `/api/research/enrich/:id` for Perplexity AI queries.

**Key functions:**

- `normalizePersonData(data)` — ensures all required Person fields exist with sensible defaults before `createPerson`. Handles string-to-object occupation conversion, confidence clamping to `[0, 1]`, and date preservation.
- `callPerplexityAPI(name, apiKey, existingNames)` — sends a structured prompt to Perplexity Sonar API requesting JSON biographical data. Injects existing graph person names into the prompt so that `suggestedEdges` target names precisely match existing nodes.
- Edge matching uses exact case-insensitive comparison against `canonicalName` and `alternateNames` to prevent false negatives from fuzzy search.

## Development

```bash
# Start Neo4j
docker compose up -d

# Start with hot-reload
pnpm --filter backend dev

# Type-check
pnpm --filter backend build

# Run tests (uses in-memory MemoryStore, no Neo4j required)
pnpm --filter backend test
```

The backend runs via `tsx watch` which provides TypeScript execution without compilation step, file watching with auto-restart, and ESM module support.
