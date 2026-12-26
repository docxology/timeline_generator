# Contributing to timeline_generator

The project's application contribution guide is
[docs/contributing.md](docs/contributing.md). Read it together with
[AGENTS.md](AGENTS.md), [docs/README.md](docs/README.md), and
[docs/repository-standard.md](docs/repository-standard.md).

1. Create a focused branch from `main`.
2. Make changes in the relevant workspace package(s) under `packages/` and
   keep docs, manuscript, version metadata, and `CHANGELOG.md` in sync.
3. Run the Node suite and checks (requires the Node version in
   [.node-version](.node-version) and pnpm 11.29.0):

   ```bash
   pnpm install --frozen-lockfile
   pnpm test
   pnpm build
   ```

4. Run the Python repository-standard checks (Python 3.11+ with `pytest` and
   `pyyaml`, e.g. `python3 -m pip install -e ".[dev]"`):

   ```bash
   python3 -m pytest -q
   python3 scripts/check_versioning.py
   python3 scripts/render_manuscript.py --root . --formats md,html --output-dir output/manuscript
   python3 scripts/render_manuscript.py --root . --check
   ```

5. Open a pull request with problem, change, and validation evidence.
   Required CI checks must pass; do not bypass gates. Never force-push, move
   tags, or commit secrets or machine-local absolute paths. Do not commit
   `output/` renders.
