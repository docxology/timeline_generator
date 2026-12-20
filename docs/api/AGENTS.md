# Interface documentation guidance

Use the [API index](README.md) to locate the REST, TypeScript, browser or command
contract. Keep route details in the [HTTP reference](../api-reference.md).
Check request and response behavior against the [backend route sources](../../packages/backend/src/routes/)
and [server registration](../../packages/backend/src/server.ts).
Check names against the [shared barrel](../../packages/shared/src/index.ts)
and the [browser client](../../packages/frontend/src/api/client.ts).
Distinguish shared schemas from the validation each route actually performs.

Use the in-memory fixture for routine verification. Record separately any
use of the persistent store or the optional [research provider](../research.md).
