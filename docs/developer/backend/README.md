# Backend development

The Fastify server registers the REST routes and supplies the Neo4j-backed
store to their handlers. The [backend package overview](../backend.md) and
[operator guide](../../backend-guide.md) cover startup and configuration.

- [Source map](source.md) for the server, store, and test entry points.
- [Route map](routes.md) and [API reference](../../api-reference.md) for HTTP contracts.
- [Tests](tests.md) for in-memory store cases and Fastify injection.

Run `pnpm --filter backend test src/__tests__` from the workspace root after
the locked install. For a Neo4j-backed development session, follow
[local startup](../../getting-started.md#start-the-local-application).
