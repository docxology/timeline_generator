# Shared package development

The `shared` workspace package exports graph types, Zod schemas, and graph
constants for the other packages. Start with the [package overview](../shared.md),
[source map](source.md), and [tests](tests.md).

From the workspace root, use `pnpm --filter shared typecheck` for TypeScript
and `pnpm --filter shared test src/__tests__` for the source suites.
Use the [workspace build](../workspace.md) to check downstream consumers.
