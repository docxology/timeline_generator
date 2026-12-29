# Testing

## Test Framework

The project uses [Vitest](https://vitest.dev/) for the shared, seed-data, and backend packages. The frontend has a type and production bundle check via `pnpm build`. The current root test command does not run a browser suite.

## Running Tests

```bash
# Shared, seed-data, and backend suites
pnpm test

# Source tests for one package
pnpm --filter shared test src/__tests__
pnpm --filter seed-data test src/__tests__
pnpm --filter backend test src/__tests__

# Watch mode
pnpm --filter shared exec vitest --dir src
```

The root `pnpm test` command searches each package’s `src` directory. The
individual package commands also select source tests, since workspace builds
can leave compiled copies under `dist/__tests__`.

After [installing the locked workspace](getting-started.md#install-and-verify),
you can add the V8 coverage provider to `shared` at its installed Vitest
version. This updates the shared package manifest and the workspace lockfile.

```bash
vitest_version=$(pnpm --filter shared exec node -p 'require("vitest/package.json").version') &&
  pnpm --filter shared add --save-dev --save-exact "@vitest/coverage-v8@$vitest_version" &&
  pnpm --filter shared exec vitest run --dir src --coverage
```

## Test Structure

```
packages/
├── shared/
│   └── src/__tests__/
│       ├── constants.test.ts     # Enum completeness, color map coverage (25 tests)
│       ├── schemas.test.ts       # Zod validation pass/fail cases (30 tests)
│       └── exports.test.ts       # Barrel export completeness (17 tests)
├── backend/
│   └── src/__tests__/
│       ├── store.test.ts         # IGraphStore CRUD, network queries, edge update, graph assembly (51 tests)
│       ├── routes.test.ts        # Store-level route logic + normalizations (45 tests)
│       ├── graph-integrity.test.ts # Fastify and graph contracts (13 default tests)
│       └── research-routes.test.ts # Fastify HTTP integration for Add/Enrich endpoints (8 tests)
└── seed-data/
    └── src/__tests__/
        └── data-integrity.test.ts  # Referential integrity, schema validation, edge type consistency (28 tests)
```

## Source test inventory

| Package | Files | Tests | Coverage |
|---|---|---|---|
| `shared` | 3 | 72 | Schemas, constants, barrel exports |
| `seed-data` | 1 | 28 | Data integrity, referential checks, edge type consistency |
| `backend` | 4 | 117 | Store methods, graph integrity, HTTP handlers, research/enrichment |
| **Default total** | **8** | **217** | |

## Persistent graph checks

The default suite runs the [graph contracts](../packages/backend/src/__tests__/graph-integrity.test.ts)
through Fastify with an in-memory graph. To repeat them against Neo4j, use a
dedicated, empty local Neo4j 5.26 instance with no application connected.
Set `NEO4J_USER` and `NEO4J_PASSWORD` for that instance. For example, if its
Bolt port is 17687, run the following from the workspace root.

```bash
TIMELINE_NEO4J_TESTS=1 NEO4J_URI=bolt://127.0.0.1:17687 \
  pnpm --filter backend test src/__tests__/graph-integrity.test.ts
```

The suite requires an explicit loopback Bolt URI and checks for an empty
database before writing. It loads the seed data for a GET-to-PATCH round trip
and creates fictional people, links and events to test cycles, parallel links,
isolated people and shared event ownership. Cleanup targets seed and fixture
IDs. Use a disposable database so an interrupted run cannot affect application
data.

## Test Categories

### Unit Tests (`shared`)

1. **Schema validation** — valid data passes, invalid data fails with correct error messages
2. **Constants completeness** — every `EdgeType` has a category mapping, every `EdgeCategory` has a color
3. **Confidence tiers** — tiers cover 0.0–1.0 without gaps
4. **Barrel exports** — all types, schemas, enums, constants accessible through package index

### Data Integrity Tests (`seed-data`)

1. **Referential integrity** — all edge `sourceId`/`targetId` reference existing persons
2. **All event `personId`** values reference existing persons
3. **Schema validation** — all seed entities pass their Zod schemas
4. **Unique IDs** — no duplicate IDs across entities
5. **Date consistency** — birth dates precede death dates
6. **Edge type validity** — all seed edge types are valid `EdgeType` enum values
7. **Category mapping** — all seed edge types have a valid `EDGE_TYPE_TO_CATEGORY` mapping
8. **No duplicate edges** — no two edges share the same source, target, and type
9. **Strength bounds** — all edge strengths in `[0, 1]` when present
10. **Event quality** — all events have non-empty titles

### Store Tests (`backend`)

1. **CRUD operations** — create, read, update, delete for persons, edges, events
2. **Search filtering** — text search matches name, alternateNames, and tags
3. **Ego network** — BFS traversal returns correct neighbors and edges at configured depth
4. **Shortest path** — finds correct paths, returns null for disconnected nodes
5. **Timeline data** — correct year calculations, time range computation, living persons
6. **Degree computation** — correct degree counts for all nodes
7. **Edge update** — partial updates preserve unmodified fields, returns undefined for nonexistent
8. **Full graph assembly** — assembled graph has valid node-edge referential integrity

### Route logic cases (`backend`)

1. **Person routes** — CRUD, search filters, events, ego network (16 tests)
2. **Edge routes** — CRUD, error handling (10 tests)
3. **Graph routes** — timeline data, shortest path, full graph payload, counts (8 tests)

### Research and enrichment cases (`backend`)

1. **normalizePersonData** — field defaults, confidence clamping, string occupation conversion, date preservation (7 tests)
2. **Enrichment merge logic** — occupation dedup, tag dedup, birthDate update (4 tests)

The general route logic tests call the in-memory store directly. The
research route tests additionally use Fastify injection and a stubbed
provider response. These tests require neither a live Neo4j instance
nor a provider key.

## Writing Tests

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { PersonSchema } from 'shared';

describe('PersonSchema', () => {
  it('validates a complete person record', () => {
    const result = PersonSchema.safeParse({
      id: 'test-person',
      canonicalName: 'Test Person',
      occupations: [{ name: 'Engineer' }],
      confidence: 0.85,
    });
    expect(result.success).toBe(true);
  });

  it('rejects missing required fields', () => {
    const result = PersonSchema.safeParse({ id: 'missing-name' });
    expect(result.success).toBe(false);
  });
});
```

## Coverage Targets

| Package | Target | Notes |
|---|---|---|
| `shared` | 95%+ | All schemas, constants, and exports |
| `backend/store` | 90%+ | All methods exercised |
| `backend/routes` | 85%+ | Route handler logic |
| `seed-data` | 100% | Full referential integrity |
