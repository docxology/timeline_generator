# Versioning and releases

Use calendar versions (`YYYY.MM.DD`) for development. A planned changelog entry identifies a development version. Publish release notes and a date only when the release ships. Keep earlier tags and release identifiers unchanged.

The root `package.json` and all four workspace manifests under `packages/*` own the application version. `pyproject.toml` mirrors version
`2026.12.29` for the standard's Python tooling checks.

The version must agree across:

1. `package.json` → `version` (`2026.12.29` across all five manifests)
2. `pyproject.toml` → `[project].version` (`2026.12.29`)
3. `CITATION.cff` → `version` (`2026.12.29`)
4. `CHANGELOG.md` → first version heading (`## [2026.12.29] (planned)`)
5. `docs/manuscript/config.yaml` → `paper.version` (`2026.12.29`)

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
