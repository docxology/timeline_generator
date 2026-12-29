# Timeline Generator

Timeline Generator is a browser-based temporal knowledge graph. It places
people, dated events, and typed relationships in a linked graph and timeline.

- [Documentation](docs/README.md)
- [Local setup](docs/getting-started.md)
- [Software manuscript](docs/manuscript/README.md)
- [Verification commands](docs/verification.md)

[MIT License](LICENSE) · [Citation metadata](CITATION.cff) ·
[Changelog](CHANGELOG.md)

## Citation and license

Released under the [MIT License](LICENSE). See [CITATION.cff](CITATION.cff)
for software citation metadata (development version `2026.12.29`) and [CHANGELOG.md](CHANGELOG.md)
for release history. Every surface is indexed in
[docs/documentation-index.md](docs/documentation-index.md).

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
