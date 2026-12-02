# AGENTS.md — packages/

Monorepo workspace root. See the [workspace source map](../docs/developer/workspace.md) for package entrypoints, module guides, and test locations.

## Package Graph

```
seed-data → shared
backend → shared, seed-data
frontend → shared
```

## Build Order

Sequential: shared → seed-data → backend → frontend (enforced by root `pnpm build`).
