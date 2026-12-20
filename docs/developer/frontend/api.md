# frontend/src/api/

API client layer. All backend communication goes through `client.ts`.

## client.ts

The exported `api` object wraps `fetchJSON()` for the following operations.

- Graph: `getFullGraph`, `getTimeline`, `findPath`
- Persons: `getPersons`, `getPerson`, `getPersonEvents`, `getPersonNetwork`, `createPerson`, `updatePerson`
- Edges: `getEdge`, `createEdge`, `updateEdge`
- Research: `research`, `enrichPerson`

The client targets the same origin under `/api` and sets a JSON content type
for requests with a body. A non-2xx response rejects with its JSON
`error` message where present, otherwise the status text for a non-JSON
response or a status-based error. The current methods use `any` for their
payloads, so call sites should use the [REST reference](../../api-reference.md)
for the response shapes. The client exposes person search text and network
depth; the REST reference also describes filters outside the wrapper. The
`research` method defaults its second argument, `addToGraph`, to `false`.

See the [API index](../../api/README.md) for the REST and workspace interfaces.
