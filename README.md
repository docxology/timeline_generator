# Timeline Generator

Timeline Generator is a browser-based temporal knowledge graph. It places
people, dated events, and typed relationships in a linked graph and timeline.

- [Documentation](docs/README.md)
- [Local setup](docs/getting-started.md)
- [Software manuscript](docs/manuscript/README.md)

[MIT License](LICENSE)

## Install and run

Use the Node.js version pinned in [.node-version](.node-version) and
pnpm 11.29.0 (`npm install -g pnpm@11.29.0`).

```bash
pnpm install --frozen-lockfile
pnpm test     # shared, seed-data, and backend Vitest suites
pnpm build    # shared -> seed-data -> backend -> frontend
```

For the Neo4j-backed local application, run
`docker compose up -d --wait neo4j && pnpm dev`. See the
[getting started guide](docs/getting-started.md) for prerequisites, ports,
configuration, and the `run.sh` helper.
