# Changelog

All notable changes to `timeline_generator` are documented here. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
[Calendar Versioning](https://calver.org/).

## [Unreleased]

### Fixed

- Reuse matching timeline events across repeated and overlapping enrichment requests.
- Limit timeline rows and dates to the requested people. Only person-to-person
  links contribute to graph degrees and edge counts.
- Delete a person's exclusively owned events with the person and reassign
  shared events when their primary owner is deleted.
- Validate network filters and use parameterized queries for up to three hops.
- Keep person IDs immutable and allow PATCH to clear optional person and edge
  properties with JSON `null`. Return nested person fields and edge tags as
  structured values so clients can reuse them in updates.

## [2026.12.29] (planned)

### Changed

- Use calendar versions for development. Keep existing release identifiers.

## [0.1.0] - 2026-12-26

### Added

- Repository-standard documentation surfaces: `docs/documentation-index.md`,
  `docs/repository-standard.md`, `docs/verification.md`, four guides under
  `docs/guides/`, a real `docs/api/index.md` pointing at the REST/workspace/
  frontend references, `docs/releases/v0.1.0.md`, and `CONTRIBUTING.md`.
- `pyproject.toml` (version `0.1.0`) for the Python repository-standard
  tooling (`pytest`, `pyyaml`), documenting that `package.json` is the primary
  Node/pnpm manifest; version aligned with the root and workspace packages.
- `tests/test_repository_standard.py` validating real repository files
  (docs, manuscript sections/placeholders, cross-surface versions, CI wiring).
- `scripts/render_manuscript.py` and `scripts/check_versioning.py`; ignored
  `output/manuscript/` render directory.
- `compliance_profile.yaml` (including Node/Python manifest mapping),
  `codemeta.json`, and `docs/releases/v0.1.0.md`.

### Changed

- `CITATION.cff` adds `version: "0.1.0"` (matching `package.json`,
  `pyproject.toml`, `docs/manuscript/config.yaml`, and CHANGELOG).
- `docs/manuscript/config.yaml` declares the ordered `files` list of the six
  existing sections (`00_abstract.md`, `01_introduction.md`, `02_design.md`,
  `03_verification.md`, `04_scope.md`, `99_references.md`).
- README adds citation/changelog/verification links.
- CI (`.github/workflows/ci.yml`) keeps the Node Vitest job and adds a
  Python 3.12 compliance job (pytest, version check, manuscript
  validate/render/check) with SHA-pinned actions.
