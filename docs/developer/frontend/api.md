# frontend/src/api/

API client layer. All backend communication goes through `client.ts`.

## client.ts

The exported `api` object wraps `fetchJSON()` for the following operations.

- Graph: `getFullGraph`, `getTimeline`, `findPath`
- Persons: `getPersons`, `getPerson`, `getPersonEvents`, `getPersonNetwork`, `createPerson`, `updatePerson`
- Edges: `getEdge`, `createEdge`, `updateEdge`
- Research: `research`, `enrichPerson`
