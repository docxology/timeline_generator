# API Reference

The default base URL is `http://localhost:3001`. The server accepts a
`PORT` override. Requests with a JSON body use `Content-Type: application/json`.
See the [API index](api/README.md) for browser and workspace interfaces.
The examples show representative fields; see [shared contracts](api/workspace.md) for record definitions.

The person, network, and timeline handlers parse their documented filters
directly. These filters carry no uniform schema-based validation response.

---

## Health Check

### `GET /api/health`

Returns server status. The [health handler](../packages/backend/src/server.ts)
sets `version` to the API status value `1.0.0`. The
[workspace manifest](../package.json) records the separately maintained
software package version.

**Response:**

```json
{
  "status": "ok",
  "version": "1.0.0",
  "name": "Timeline Generator API",
  "engine": "neo4j",
  "timestamp": "2026-03-03T19:00:25.216Z"
}
```

---

## Persons

Treat `Person.id` as an opaque unique string and pass back the stored value
in path parameters and graph references. The backend generates a UUID for
new people. Seed records use stable slugs such as `bucky-fuller`.
See the [identifier convention](data-model.md#person-person).

### `GET /api/persons`

List all persons with optional filters.

**Query Parameters:**

| Param | Type | Description |
|---|---|---|
| `search` | `string` | Search text passed to the store. Neo4j searches canonical names case-insensitively. |
| `domain` | `string` | Primary-domain text passed to the store |
| `minYear` | integer | Minimum birth year, parsed from the query string with `parseInt` |
| `maxYear` | integer | Maximum birth year, parsed from the query string with `parseInt` |

**Response:**

```json
{
  "data": [
    {
      "id": "bucky-fuller",
      "canonicalName": "R. Buckminster Fuller",
      "birthDate": "1895-07-12",
      "deathDate": "1983-07-01",
      "primaryDomain": "architecture",
      "confidence": 0.97,
      "occupations": [],
      "affiliations": []
    }
  ],
  "total": 1
}
```

### `GET /api/persons/:id`

Get a single person by ID.

**Response:** `Person` object or `404`.

### `POST /api/persons`

Create a new person.

**Request Body:** Person fields without `id`. The shared input shape is
[`CreatePersonSchema`](../packages/shared/src/schemas.ts); the route delegates
to the store. The store assigns an ID.

**Response:** `201` with created `Person`.

### `PATCH /api/persons/:id`

Update an existing person.

**Request Body:** Partial person fields. Use the path parameter for identity.

**Response:** Updated `Person` or `404`.

### `DELETE /api/persons/:id`

Delete a person. The Neo4j store removes the person node and its incident
relationships, including person edges and `HAS_EVENT` links. Event nodes
remain in Neo4j after their link to that person is removed. The in-memory
test store removes only the person entry. See
[deletion behavior by store](backend-guide.md#deletion-behavior).

**Response:** `{ "success": true }` or `404`.

---

## Person Events

### `GET /api/persons/:id/events`

List temporal events for a person, sorted chronologically. A missing
person returns `404`.

**Response:**

```json
{
  "data": [
    {
      "id": "ev-bucky-birth",
      "personId": "bucky-fuller",
      "type": "BIRTH",
      "title": "Born in Milton, Massachusetts",
      "date": "1895-07-12",
      "datePrecision": "day"
    }
  ],
  "total": 1
}
```

### `POST /api/persons/:id/events`

Add an event to a person.

**Request Body:** Event fields without the generated `id`. The route takes
`personId` from the path.

**Response:** `201` with the created `TemporalEvent`, or `404` when the
person does not exist.

---

## Person Network

### `GET /api/persons/:id/network`

Get the ego network around a person.

**Query Parameters:**

| Param | Type | Default | Description |
|---|---|---|---|
| `depth` | integer | `1` | Traversal depth, parsed from the query string with `parseInt` |
| `edgeTypes` | `string` | all | The handler splits the comma-separated list of edge types before passing it to the store |

**Response:**

```json
{
  "center": { "id": "bucky-fuller", "canonicalName": "R. Buckminster Fuller" },
  "neighbors": [],
  "edges": []
}
```

---

## Edges

### `GET /api/edges`

List all edges.

**Response:**

```json
{
  "data": [],
  "total": 0
}
```

### `GET /api/edges/:id`

Get a single edge by ID. Returns the `Edge` or `404`.

### `POST /api/edges`

Create a new edge.

**Request Body:** Edge fields without `id`, including existing source and
target person IDs. The shared input shape is
[`CreateEdgeSchema`](../packages/shared/src/schemas.ts). Returns `201` with
the created `Edge`.

### `PATCH /api/edges/:id`

Update an existing edge. The Neo4j store keeps its identity, endpoints and
relationship type. Returns the updated `Edge` or `404`.

### `DELETE /api/edges/:id`

Delete an edge while keeping the endpoint people and their events. Returns
`{ "success": true }` or `404`.

---

## Graph

### `GET /api/graph/full`

Get the full graph dataset for D3 visualization.

**Response:**

```json
{
  "nodes": [
    {
      "id": "bucky-fuller",
      "canonicalName": "R. Buckminster Fuller",
      "degree": 1
    }
  ],
  "links": [
    {
      "id": "edge-bucky-shoji",
      "sourceId": "bucky-fuller",
      "targetId": "shoji-sadao",
      "edgeType": "COLLABORATED_WITH"
    }
  ]
}
```

### `GET /api/timeline`

Get timeline data for rendering lifespan bars. In this response,
`edges[].type` carries the relationship's `EdgeType`. In the full graph
and shortest path responses the corresponding fields are
`links[].edgeType` and `edges[].edgeType`. An event's `type` still
contains an `EventType`. See the
[shared response contracts](../packages/shared/src/types.ts).

**Query Parameters:**

| Param | Type | Description |
|---|---|---|
| `personIds` | `string` | Optional comma-separated person IDs. The handler splits the values and passes the list to the store. Omitting it requests the full timeline. |

**Response:**

```json
{
  "persons": [
    { "id": "bucky-fuller", "name": "R. Buckminster Fuller", "birthYear": 1895, "deathYear": 1983, "domain": "architecture", "events": [] }
  ],
  "edges": [
    { "id": "...", "sourceId": "...", "targetId": "...", "type": "COLLABORATED_WITH", "startYear": 1954, "endYear": 1983, "confidence": 0.95 }
  ],
  "timeRange": { "min": 1879, "max": 2026 }
}
```

### `GET /api/paths`

Find the shortest path between two persons.

- A missing `from` or `to` returns HTTP `400` with the JSON error message
  `Both "from" and "to" query params required`.
- An unknown endpoint or two disconnected people return HTTP `404` with
  `{"error":"No path found between these persons"}`.
- The same known person ID for both parameters returns HTTP `200`, a
  one-person `path`, an empty `edges` array, and `totalHops: 0`.

**Query Parameters:**

| Param | Type | Required | Description |
|---|---|---|---|
| `from` | `string` | ✅ | Source person ID |
| `to` | `string` | ✅ | Target person ID |

**Response:**

```json
{
  "path": [ { "id": "bucky-fuller" }, { "id": "john-cage" } ],
  "edges": [ { "id": "edge-example", "edgeType": "CONTEMPORANEOUS_AT" } ],
  "totalHops": 1
}
```

---

## Research (Perplexity AI)

### `POST /api/research`

Research a person using Perplexity Sonar API. Returns structured biographical data, suggested connections, and timeline events.

**Request Body:**

```json
{
  "query": "Nikola Tesla",
  "addToGraph": false
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `query` | `string` | ✅ | Person name or search query |
| `addToGraph` | `boolean` | No | If `true`, may create a person, edges to matched people and suggested events |

**Response:**

```json
{
  "person": {
    "canonicalName": "Nikola Tesla",
    "birthDate": "1856-07-10",
    "deathDate": "1943-01-07",
    "bioSummary": "Serbian-American inventor...",
    "primaryDomain": "engineering",
    "occupations": [{"name": "Engineer"}, {"name": "Inventor"}],
    "tags": ["electricity", "AC power"]
  },
  "suggestedEdges": [
    {
      "targetName": "Thomas Edison",
      "edgeType": "OPPOSED",
      "confidence": 0.8,
      "description": "Rival in the War of Currents"
    }
  ],
  "suggestedEvents": [
    { "type": "BIRTH", "title": "Born in Smiljan", "date": "1856-07-10" }
  ],
  "summary": "Nikola Tesla was a Serbian-American inventor...",
  "citations": ["https://en.wikipedia.org/wiki/Nikola_Tesla"],
  "source": "perplexity"
}
```

**When `addToGraph: true`:**

- If the store search for the returned canonical name finds no match, the
  route creates a person and reports `addedToGraph: true`. It processes
  suggested edges and events when supplied. `addedEdges` appears when edge
  suggestions were supplied.
- If the store search finds a match, the response reports `addedToGraph: false`
  and the first search result as `existingPersonId`.

Live research requires `PERPLEXITY_API_KEY`. The missing-key fallback
returns HTTP `200` with `person: null`, `error`, `query` and `summary`
without a provider call. A blank query returns `400`. When a decoded provider response contains
message text that cannot be parsed as JSON, the route returns that text as
the summary with `person: null` and `parseError: true`. Provider request
failures and failures decoding the outer response body return `500`.
For live requests, the graph's current canonical person names are included in
the provider prompt. See [Research](research.md) for setup and data handling.

### `POST /api/research/enrich/:id`

Enrich an existing person with additional Perplexity research. Pass the
person ID in the path. The route reads no request body and returns `404`
if the person does not exist. For an existing person the missing-key
fallback returns HTTP `200` with the same fields as the research fallback,
plus `enrichedPersonId`.

**Response:**

```json
{
  "person": { "canonicalName": "Example Person" },
  "enrichedFields": ["birthDate", "occupations", "tags"],
  "addedEdges": [
    {
      "id": "edge-1",
      "sourceId": "person-id",
      "targetId": "other-person-id",
      "edgeType": "COLLABORATED_WITH",
      "confidence": 0.5
    }
  ],
  "addedEvents": [
    { "type": "PUBLICATION", "title": "Published Example Paper", "date": "1960" }
  ],
  "enrichedPersonId": "person-id"
}
```

The route matches suggested targets against existing canonical names
and aliases, case-insensitively. Enrichment skips an edge when the two people
already share an edge in either direction. The added-edge and added-event
lists appear when the provider supplies the corresponding suggestions.

---

## Error Responses

Errors returned explicitly by the routes use this format. Framework or
storage errors may use a different response shape.

```json
{
  "error": "Person not found"
}
```

| Status | Meaning |
|---|---|
| `400` | Bad request (missing params) |
| `404` | Resource not found |
| `500` | Internal server error |
