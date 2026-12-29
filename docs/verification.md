# Verification — timeline_generator

The repository has two verification lanes: the Node/TypeScript application
suite (Vitest via pnpm) and the Python repository-standard checks.

## Application lane (Node/pnpm)

Requires the Node.js version in `.node-version` (26.14.0) and pnpm 11.29.0:

```bash
pnpm install --frozen-lockfile
pnpm test      # shared, seed-data, and backend Vitest suites (src/**/__tests__)
pnpm build     # shared -> seed-data -> backend -> frontend
```

`pnpm test` runs the Vitest suites under `packages/shared`,
`packages/seed-data`, and `packages/backend`. See the [default test inventory](testing.md#source-test-inventory)
and [optional persistent graph checks](testing.md#persistent-graph-checks).
The default route and store tests require no live database. The frontend
package has no test script. To run the full app, use
`docker compose up -d --wait neo4j && pnpm dev`.

## Repository-standard lane (Python 3.11+)

Install the tooling extra (`python3 -m pip install -e ".[dev]"` or ensure
`pytest` and `pyyaml` are available), then run:

```bash
python3 -m pytest -q
python3 scripts/check_versioning.py
python3 scripts/render_manuscript.py --root . --formats md,html --output-dir output/manuscript
python3 scripts/render_manuscript.py --root . --check
```

| Surface | Verified by | Expected result |
| --- | --- | --- |
| Standard docs/manuscript/version invariants | `python3 -m pytest -q` | 5 tests pass in `tests/test_repository_standard.py` (real tracked files; no mocks) |
| Versioning | `python3 scripts/check_versioning.py` | `0.1.0` consistent in `pyproject.toml`, `CITATION.cff`, `CHANGELOG.md`; `package.json` + workspaces also `0.1.0` (checked by pytest) |
| Manuscript sources | `scripts/render_manuscript.py` validation | all six sections in `docs/manuscript/config.yaml` exist, are non-empty, and contain no unresolved placeholders |
| Manuscript render | render then `--check` | deterministic manifest in `output/manuscript/`; sources and outputs match digests |
| Compliance | `check_compliance.py --root .` from `template_docxology_public` | all required checks pass |

`output/manuscript/` is ignored by Git and never hand-edited. The pinned
full-manuscript PDF render with `docxology/template` (Pandoc + XeLaTeX, saved
fictional fixture) is documented in
[manuscript/README.md](manuscript/README.md#render-and-validate).

## CI

`.github/workflows/ci.yml` has two jobs with SHA-pinned actions: `test`
(pnpm install + `pnpm test`) and `compliance` (Python 3.12, pytest with pyyaml,
version check, manuscript validate/render/check).
