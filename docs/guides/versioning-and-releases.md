# Versioning and releases

`timeline_generator` uses Semantic Versioning. Node/pnpm is the primary stack:
`package.json` (root and the four workspace packages under `packages/*`) is
the authoritative application manifest. `pyproject.toml` mirrors version
`0.1.0` for the standard's Python tooling checks.

The version must agree across:

1. `package.json` → `version` (`0.1.0`; workspace packages also `0.1.0`)
2. `pyproject.toml` → `[project].version` (`0.1.0`)
3. `CITATION.cff` → `version` (`0.1.0`)
4. `CHANGELOG.md` → newest released heading (`## [0.1.0]`)
5. `docs/manuscript/config.yaml` → `paper.version` (`0.1.0`)

`scripts/check_versioning.py` verifies `pyproject.toml`, `CITATION.cff`, and
`CHANGELOG.md`; `tests/test_repository_standard.py` also checks `package.json`,
workspace manifests, and the manuscript config. `CHANGELOG.md` keeps an
`Unreleased` section.

Before release:

1. Update the version in all five locations above (and the workspace
   `package.json` files if they track the root release).
2. Move `CHANGELOG.md` entries under the new version heading; add
   `docs/releases/v<version>.md` with validation evidence.
3. Run the commands in [../verification.md](../verification.md).
4. Tag and publish only with maintainer authorization. Never move or delete
   tags or minted identifiers.
