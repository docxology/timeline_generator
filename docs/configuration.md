# Configuration

## Environment & Ports

| Service | Port | Description |
|---|---|---|
| Backend API | `3001` | Fastify REST server |
| Frontend Dev | `5173` | Vite development server |
| Neo4j Browser | `7474` | Neo4j web interface |
| Neo4j Bolt | `7687` | Neo4j Bolt protocol |

The frontend Vite config proxies `/api/*` requests to the backend.

## Environment Variables

The backend loads `packages/backend/.env` when launched through the
workspace scripts. Process environment variables also apply.

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Backend API port |
| `NEO4J_URI` | `bolt://localhost:7687` | Neo4j Bolt connection URI |
| `NEO4J_USER` | `neo4j` | Neo4j username |
| `NEO4J_PASSWORD` | `secretPassword` | Neo4j password |
| `PERPLEXITY_API_KEY` | — | Perplexity Sonar API key for research |

## Docker Compose

Use the tracked [Compose file](../docker-compose.yml) for the pinned image,
ports, health check, and data volumes. Compose publishes the database
ports on the host. The shipped authentication defaults are intended for
local development. The application API has no built-in user authentication.
Vite's proxy target is fixed to port 3001 in the checked-in configuration.
If you change the backend port, update the proxy target for development.

## TypeScript

### Base Config (`tsconfig.base.json`)

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "exclude": ["node_modules", "dist"]
}
```

Each package extends this with its own `tsconfig.json`.

### Package-Specific Configs

- **shared/tsconfig.json** — standard library compilation
- **seed-data/tsconfig.json** — standard library compilation
- **backend/tsconfig.json** — adds `outDir`, `rootDir`, `composite`
- **frontend/tsconfig.json** — adds `jsx: "react-jsx"`, React DOM types

## Vite Configuration

**File:** `packages/frontend/vite.config.ts`

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
```

## pnpm Workspace

**File:** `pnpm-workspace.yaml`

```yaml
packages:
  - 'packages/*'

# pnpm 11+ build policy: allow esbuild's install script
allowBuilds:
  esbuild: true
```

## Package Dependencies

### Root

```json
{
  "devDependencies": {
    "concurrently": "^9.1.2",
    "typescript": "^5.7.3",
    "vitest": "^4.0.18"
  }
}
```

### Backend

- `fastify`, `@fastify/cors` — HTTP framework
- `neo4j-driver` — Neo4j Bolt protocol driver
- `dotenv` — environment variable loading
- `shared`, `seed-data` (workspace) — data and types
- `uuid` — ID generation for new persons, edges and events. Seed hydration retains the [authored person identifiers](seed-data.md#persons).
- `pino-pretty` — log formatting
- `tsx` (dev) — TypeScript execution
- `@types/node` (dev) — Node type definitions (`uuid` ships its own types)
- `vitest` (dev) — test runner

### Shared

- `zod` — runtime schema validation

### Seed Data

- `shared` (workspace) — types and constants

### Frontend

- `react`, `react-dom` — UI framework
- `d3` — data visualization
- `zustand` — state management
- `shared` (workspace) — types and constants
- `vite`, `@vitejs/plugin-react` (dev) — build tooling
- `tailwindcss`, `autoprefixer`, `postcss` (dev) — styling
