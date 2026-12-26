# Getting started

Timeline Generator is a browser-based temporal knowledge graph: it places
people, dated events, and typed relationships in a linked graph and timeline,
with a React/D3 frontend, Fastify REST API, and Neo4j store.

## Install and run (Node/pnpm)

Use the Node.js version pinned in [../../.node-version](../../.node-version)
(26.14.0) and pnpm 11.29.0 (`npm install -g pnpm@11.29.0`):

```bash
pnpm install --frozen-lockfile
pnpm test     # shared, seed-data, and backend Vitest suites
pnpm build    # shared -> seed-data -> backend -> frontend
```

For the Neo4j-backed local application, run
`docker compose up -d --wait neo4j && pnpm dev`. See
[../getting-started.md](../getting-started.md) for prerequisites, ports,
configuration, and `run.sh`.

## Repository-standard checks (Python tooling)

Node/pnpm is the primary stack; Python tooling supports the docxology
repository-standard checks (`pyproject.toml` mirrors version `0.1.0`). Install
`pytest` and `pyyaml` (`python3 -m pip install -e ".[dev]"`), then:

```bash
python3 -m pytest -q
python3 scripts/check_versioning.py
python3 scripts/render_manuscript.py --root . --formats md,html --output-dir output/manuscript
python3 scripts/render_manuscript.py --root . --check
```

See [../verification.md](../verification.md) for what each check proves and
[../documentation-index.md](../documentation-index.md) for all guides.
