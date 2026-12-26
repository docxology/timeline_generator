# Changelog

All notable changes to Timeline Generator are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Changed

- CI now verifies the workspace build (`pnpm build`) after the test suite.
- Added version and release metadata to `CITATION.cff`.

## [0.1.0] - 2026-12-25

### Added

- Browser-based temporal knowledge graph with React/D3 frontend and Fastify +
  Neo4j backend.
- Monorepo packages: shared types/Zod models, seed-data network, Fastify REST
  API, and Vite frontend with timeline brushing and graph views.
- Documentation suite (`docs/`), manuscript sources (`docs/manuscript/`), and
  automated test suites for shared, seed-data, backend, and relay workflows.
- Local orchestration via `run.sh`, Docker Compose Neo4j, and pnpm workspaces.
