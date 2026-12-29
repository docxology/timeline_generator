# Testing

## Application suites (Vitest via pnpm)

Vitest tests live in `src/__tests__/` in the backend, shared, and seed-data
packages; the frontend package has no test script. Run them with:

```bash
pnpm test
```

`pnpm test` filters to shared, seed-data, and backend and runs `vitest run`.
Backend tests use the in-memory store (`packages/backend/src/__tests__/memoryStore.ts`)
for route and store coverage without Docker or Neo4j; see
[../testing.md](../testing.md) for scope. CI runs `pnpm install --frozen-lockfile`
followed by `pnpm test`.

## Repository-standard suite (pytest)

`tests/test_repository_standard.py` checks the standard surfaces against real
tracked files (no mocks):

- required docs exist and are non-empty;
- manuscript sections listed in `docs/manuscript/config.yaml` exist, stay
  inside `docs/manuscript/`, are non-empty, and have no unresolved
  `{{token}}`/`<<TOKEN>>` placeholders; `references.bib` is non-empty;
- version `2026.12.29` matches across `package.json`, workspace package manifests,
  `pyproject.toml`, `CITATION.cff`, `CHANGELOG.md`, and manuscript config;
- CI invokes Node tests, Python tests, version checks, and manuscript checks
  and pins every action by commit SHA;
- standard docs contain no machine-local `/Users/<name>/` or `/home/<name>/`
  paths.

Run with Python 3.11+ (`pytest`, `pyyaml` installed):

```bash
python3 -m pip install -e ".[dev]"
python3 -m pytest -q
```

CI runs the same suite on Python 3.12 in the `compliance` job alongside the
`test` job.
