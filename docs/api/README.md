# Timeline Generator interfaces

The [REST reference](../api-reference.md) documents the 19 routes exposed by
the Fastify server. Its base URL defaults to `http://localhost:3001`. The
Vite development server proxies browser requests from `/api` to that
address. The browser client uses relative URLs.

| Interface | Contract and owner |
| --- | --- |
| REST requests and responses | The [HTTP reference](../api-reference.md) describes bodies, filters, success and error responses. The [route map](../developer/backend/routes.md) identifies the registering modules. |
| Browser integration | The [client guide](../developer/frontend/api.md) lists the 14 methods on the internal `api` object and their relationship to the REST routes. |
| Shared TypeScript contracts | The [workspace contracts](workspace.md) list the shared type, schema and constant exports, the seed exports and the internal graph store interface. |
| Local commands | The [workspace commands](workspace.md#local-commands) distinguish development, build, tests and the Docker-backed launcher. |
| Optional research | The [research guide](../research.md) explains provider configuration. The [HTTP reference](../api-reference.md#research-perplexity-ai) covers requests and graph writes. |
| Verification and rendering | [Testing](../testing.md) explains the in-memory test scope. The [manuscript guide](../manuscript/README.md#render-and-validate) records the pinned Template render with the saved fictional fixture. |
