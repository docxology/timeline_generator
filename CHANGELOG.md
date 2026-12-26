# Changelog

All notable changes to `timeline_generator` are documented here. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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
