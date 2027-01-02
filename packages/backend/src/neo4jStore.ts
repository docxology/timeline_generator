/**
 * @module neo4jStore
 * @description Persistent graph operations backed by Neo4j.
 */
import {
    getTimelineTimeRange, NetworkOptionsSchema, PersonNotFoundError,
    type IGraphStore, type PersonPatch, type EdgePatch,
} from './store.js';
import type { Person, Edge, TemporalEvent, TimelineData, PathResult, NetworkResponse } from 'shared';
import { EdgeType, UpdateEdgeSchema, UpdatePersonSchema } from 'shared';
import { getDriver } from './neo4j.js';
import { v4 as uuid } from 'uuid';

// One hop in either direction. Keep the stored edge orientation in the response.
const ADJACENT_PEOPLE = `
    MATCH (s:Person)-[r]-(t:Person)
    WHERE s.id IN $personIds AND (size($edgeTypes) = 0 OR type(r) IN $edgeTypes)
    RETURN t AS neighbor, startNode(r).id AS sourceId, endNode(r).id AS targetId, type(r) AS edgeType, r
`;

/**
 * Neo4j-backed graph store implementing the IGraphStore interface.
 * Uses Cypher queries to interact with the persistent Neo4j database.
 */
export class Neo4jStore implements IGraphStore {
    async getAllPersons(filters?: { search?: string; domain?: string; minYear?: number; maxYear?: number; }): Promise<Person[]> {
        const session = getDriver().session();
        try {
            let query = `MATCH (p:Person)`;
            const conditions: string[] = [];
            const params: any = {};

            if (filters?.search) {
                // Hydration and writes JSON-encode list fields, while older
                // graphs may store native lists. Match either representation.
                const textListMatches = (field: string) => `(
                    CASE
                        WHEN p.${field} IS NULL THEN false
                        WHEN valueType(p.${field}) = 'LIST' THEN any(value IN p.${field} WHERE toLower(toString(value)) CONTAINS toLower($search))
                        ELSE toLower(toString(p.${field})) CONTAINS toLower($search)
                    END
                )`;
                conditions.push(`(toLower(p.canonicalName) CONTAINS toLower($search) OR ${textListMatches('alternateNames')} OR ${textListMatches('tags')})`);
                params.search = filters.search;
            }
            if (filters?.domain) {
                conditions.push(`p.primaryDomain = $domain`);
                params.domain = filters.domain;
            }
            if (filters?.minYear !== undefined) {
                conditions.push(`toInteger(substring(p.birthDate, 0, 4)) >= $minYear`);
                params.minYear = filters.minYear;
            }
            if (filters?.maxYear !== undefined) {
                conditions.push(`toInteger(substring(p.birthDate, 0, 4)) <= $maxYear`);
                params.maxYear = filters.maxYear;
            }

            if (conditions.length > 0) {
                query += ` WHERE ` + conditions.join(' AND ');
            }

            query += ` RETURN p`;

            const result = await session.executeRead(tx => tx.run(query, params));
            return result.records.map(record => this.mapNodeToPerson(record.get('p')));
        } finally {
            await session.close();
        }
    }

    async getPersonById(id: string): Promise<Person | undefined> {
        const session = getDriver().session();
        try {
            const result = await session.executeRead(tx => tx.run(
                `MATCH (p:Person {id: $id}) RETURN p`,
                { id }
            ));
            if (result.records.length === 0) return undefined;
            return this.mapNodeToPerson(result.records[0].get('p'));
        } finally {
            await session.close();
        }
    }

    async createPerson(data: Omit<Person, 'id'>): Promise<Person> {
        const session = getDriver().session();
        const id = uuid();
        try {
            const props = { ...data, id };
            const result = await session.executeWrite(tx => tx.run(
                `CREATE (p:Person $props) RETURN p`,
                { props: this.serializeObject(props) }
            ));
            return this.mapNodeToPerson(result.records[0].get('p'));
        } finally {
            await session.close();
        }
    }

    /**
     * @param id - The existing person's immutable ID.
     * @param data - Mutable properties, with null to clear optional fields.
     * @returns The updated person or undefined for a missing ID.
     */
    async updatePerson(id: string, data: PersonPatch): Promise<Person | undefined> {
        // Parse again to strip identity fields from direct store calls.
        const props = this.serializeObject(UpdatePersonSchema.parse(data), 'patch');
        const session = getDriver().session();
        try {
            const result = await session.executeWrite(tx => tx.run(
                `MATCH (p:Person {id: $id})
                 SET p += $data
                 RETURN p`,
                { id, data: props }
            ));
            if (result.records.length === 0) return undefined;
            return this.mapNodeToPerson(result.records[0].get('p'));
        } finally {
            await session.close();
        }
    }

    /**
     * Keep a shared event's primary owner if they survive. Otherwise the
     * smallest remaining person ID becomes its new primary owner.
     * @param id - Person whose links and exclusively owned events to remove.
     * @returns Whether the person existed.
     */
    async deletePerson(id: string): Promise<boolean> {
        const session = getDriver().session();
        try {
            const result = await session.executeWrite(tx => tx.run(
                `MATCH (p:Person {id: $id})
                 OPTIONAL MATCH (p)-[:HAS_EVENT]->(e:Event)
                 OPTIONAL MATCH (other:Person)-[:HAS_EVENT]->(e)
                 WHERE other <> p
                 WITH p, e, count(other) AS owners, min(other.id) AS successor
                 FOREACH (shared IN CASE WHEN owners > 0 AND e.personId = p.id THEN [e] ELSE [] END |
                     SET shared.personId = successor)
                 WITH p, collect(CASE WHEN owners = 0 THEN e END) AS ownedEvents
                 FOREACH (event IN ownedEvents | DETACH DELETE event)
                 DETACH DELETE p
                 RETURN count(p) as count`,
                { id }
            ));
            return result.records[0].get('count').toNumber() > 0;
        } finally {
            await session.close();
        }
    }

    async getAllEdges(): Promise<Edge[]> {
        const session = getDriver().session();
        try {
            const result = await session.executeRead(tx => tx.run(
                `MATCH (s:Person)-[r]->(t:Person) RETURN s.id as sourceId, t.id as targetId, type(r) as edgeType, r`
            ));
            return result.records.map(record => this.mapRelToEdge(record));
        } finally {
            await session.close();
        }
    }

    async getEdgeById(id: string): Promise<Edge | undefined> {
        const session = getDriver().session();
        try {
            const result = await session.executeRead(tx => tx.run(
                `MATCH (s:Person)-[r]->(t:Person) WHERE r.id = $id RETURN s.id as sourceId, t.id as targetId, type(r) as edgeType, r`,
                { id }
            ));
            if (result.records.length === 0) return undefined;
            return this.mapRelToEdge(result.records[0]);
        } finally {
            await session.close();
        }
    }

    /**
     * @param personId - One endpoint of each returned relationship.
     * @param edgeTypes - Optional relationship type filter.
     * @returns Unique incident person edges in their stored orientation.
     */
    async getEdgesForPerson(personId: string, edgeTypes?: EdgeType[]): Promise<Edge[]> {
        const session = getDriver().session();
        try {
            const result = await session.executeRead(tx => tx.run(ADJACENT_PEOPLE, {
                personIds: [personId], edgeTypes: edgeTypes ?? [],
            }));

            // Deduplicate undirected returns since MATCH -[r]- matches both ways
            const uniqueEdges = new Map<string, Edge>();
            result.records.forEach(record => {
                const edge = this.mapRelToEdge(record);
                if (!uniqueEdges.has(edge.id)) uniqueEdges.set(edge.id, edge);
            });
            return Array.from(uniqueEdges.values());
        } finally {
            await session.close();
        }
    }

    async createEdge(data: Omit<Edge, 'id'>): Promise<Edge> {
        const session = getDriver().session();
        const id = uuid();
        try {
            // Can't parameterize relationship type in Cypher natively like node labels, must string inject
            const edgeType = data.edgeType.replace(/[^A-Z_]/g, '');
            const props = this.serializeObject({ ...data, id });
            // Delete sourceId, targetId, edgeType from props to avoid duplication on relationship properties
            delete (props as any).sourceId;
            delete (props as any).targetId;
            delete (props as any).edgeType;

            const query = `
                MATCH(s: Person { id: $sourceId }), (t: Person { id: $targetId })
                CREATE (s) - [r: \`${edgeType}\` $props]->(t)
                RETURN s.id as sourceId, t.id as targetId, type(r) as edgeType, r
            `;
            const result = await session.executeWrite(tx => tx.run(query, {
                sourceId: data.sourceId,
                targetId: data.targetId,
                props
            }));
            return this.mapRelToEdge(result.records[0]);
        } finally {
            await session.close();
        }
    }

    /**
     * @param id - Existing relationship ID.
     * @param data - Mutable properties, with null to clear optional fields.
     * @returns The updated edge or undefined for a missing ID.
     */
    async updateEdge(id: string, data: EdgePatch): Promise<Edge | undefined> {
        const props = this.serializeObject(UpdateEdgeSchema.parse(data), 'patch');
        const session = getDriver().session();
        try {
            const result = await session.executeWrite(tx => tx.run(
                `MATCH (s:Person)-[r]->(t:Person) WHERE r.id = $id
                 SET r += $props
                 RETURN s.id as sourceId, t.id as targetId, type(r) as edgeType, r`,
                { id, props }
            ));
            if (result.records.length === 0) return undefined;
            return this.mapRelToEdge(result.records[0]);
        } finally {
            await session.close();
        }
    }

    async deleteEdge(id: string): Promise<boolean> {
        const session = getDriver().session();
        try {
            const result = await session.executeWrite(tx => tx.run(
                `MATCH ()-[r]->() WHERE r.id = $id
                 DELETE r
                 RETURN count(r) as count`,
                { id }
            ));
            return result.records[0].get('count').toNumber() > 0;
        } finally {
            await session.close();
        }
    }

    async getEventsForPerson(personId: string): Promise<TemporalEvent[]> {
        const session = getDriver().session();
        try {
            const result = await session.executeRead(tx => tx.run(
                `MATCH (p:Person {id: $personId})-[:HAS_EVENT]->(e:Event)
                 RETURN e ORDER BY e.date ASC`,
                { personId }
            ));
            return result.records.map(record => this.mapNodeToEvent(record.get('e')));
        } finally {
            await session.close();
        }
    }

    async createEvent(data: Omit<TemporalEvent, 'id'>): Promise<TemporalEvent> {
        const session = getDriver().session();
        const id = uuid();
        try {
            const props = this.serializeObject({ ...data, id });
            const result = await session.executeWrite(tx => tx.run(
                `MATCH (p:Person {id: $personId})
                 CREATE (p)-[:HAS_EVENT]->(e:Event $props)
                 RETURN e`,
                { personId: data.personId, props }
            ));
            return this.mapNodeToEvent(result.records[0].get('e'));
        } finally {
            await session.close();
        }
    }

    async createSuggestedEvent(data: Omit<TemporalEvent, 'id'>): Promise<TemporalEvent | undefined> {
        const session = getDriver().session();
        try {
            const props = this.serializeObject({ ...data, id: uuid() });
            // Lock the owning person before checking linked events. Neo4j keeps
            // the lock until commit even after the temporary property is removed.
            const result = await session.executeWrite(tx => tx.run(
                `MATCH (p:Person {id: $personId})
                 SET p._timelineEnrichmentLock = true
                 REMOVE p._timelineEnrichmentLock
                 WITH p
                 WHERE NOT EXISTS {
                     MATCH (p)-[:HAS_EVENT]->(existing:Event)
                     WHERE existing.type = $props.type AND existing.title = $props.title
                       AND existing.date = $props.date
                       AND coalesce(existing.endDate, '') = coalesce($props.endDate, '')
                 }
                 CREATE (p)-[:HAS_EVENT]->(e:Event $props)
                 RETURN e`,
                { personId: data.personId, props }
            ));
            const record = result.records[0];
            return record ? this.mapNodeToEvent(record.get('e')) : undefined;
        } finally {
            await session.close();
        }
    }

    /**
     * Traverse a breadth-first frontier in one read transaction.
     * @param personId - Center person.
     * @param depth - Maximum hops, from one through three.
     * @param edgeTypes - Allowed relationship types, or all when omitted.
     * @returns The center, unique neighbors and connecting person edges.
     */
    async getEgoNetwork(personId: string, depth: number = 1, edgeTypes?: EdgeType[]): Promise<NetworkResponse> {
        const options = NetworkOptionsSchema.parse({ depth, edgeTypes });
        const session = getDriver().session();
        try {
            return await session.executeRead(async tx => {
                const result = await tx.run('MATCH (p:Person {id: $personId}) RETURN p', { personId });
                if (!result.records.length) throw new PersonNotFoundError(`Person not found: ${personId}`);
                const center = this.mapNodeToPerson(result.records[0].get('p'));
                const neighbors = new Map<string, Person>();
                const edges = new Map<string, Edge>();
                let frontier = [personId];

                for (let hop = 0; hop < options.depth && frontier.length; hop++) {
                    const next = await tx.run(ADJACENT_PEOPLE, {
                        personIds: frontier, edgeTypes: options.edgeTypes ?? [],
                    });
                    frontier = [];
                    for (const record of next.records) {
                        const edge = this.mapRelToEdge(record);
                        edges.set(edge.id, edge);
                        const neighbor = this.mapNodeToPerson(record.get('neighbor'));
                        if (neighbor.id === personId || neighbors.has(neighbor.id)) continue;
                        neighbors.set(neighbor.id, neighbor);
                        frontier.push(neighbor.id);
                    }
                }
                return { center, neighbors: [...neighbors.values()], edges: [...edges.values()] };
            });
        } finally {
            await session.close();
        }
    }

    async findShortestPath(fromId: string, toId: string): Promise<PathResult | null> {
        const session = getDriver().session();
        try {
            // Check existence
            const existence = await session.executeRead(tx => tx.run(
                `MATCH (a:Person {id: $fromId}), (b:Person {id: $toId}) RETURN count(a) as a, count(b) as b`,
                { fromId, toId }
            ));
            if (existence.records[0].get('a').toNumber() === 0 || existence.records[0].get('b').toNumber() === 0) return null;

            if (fromId === toId) {
                const nodeRes = await session.executeRead(tx => tx.run(`MATCH (p:Person {id: $fromId}) RETURN p`, { fromId }));
                return { path: [this.mapNodeToPerson(nodeRes.records[0].get('p'))], edges: [], totalHops: 0 };
            }

            const query = `
                MATCH (start:Person {id: $fromId}), (end:Person {id: $toId})
                MATCH path = shortestPath((start)-[*]-(end))
                RETURN path
            `;
            const result = await session.executeRead(tx => tx.run(query, { fromId, toId }));
            if (result.records.length === 0 || !result.records[0].get('path')) return null;

            const pathObj = result.records[0].get('path');

            // Reconstruct path
            // The JS driver returns a Path object with segments
            const persons: Person[] = [];
            const edges: Edge[] = [];

            // Add the start node
            persons.push(this.mapNodeToPerson(pathObj.start));

            for (const segment of pathObj.segments) {
                // segment.relationship, segment.end
                const rel = segment.relationship;

                // Map sourceId/targetId from the segment's start/end node properties
                const segStart = segment.start.properties;
                const segEnd = segment.end.properties;
                const edgeProps = rel.properties;
                const edge: Edge = {
                    id: edgeProps.id,
                    sourceId: segStart.id,
                    targetId: segEnd.id,
                    edgeType: rel.type as EdgeType,
                    direction: edgeProps.direction,
                    confidence: edgeProps.confidence,
                    description: edgeProps.description
                };
                edges.push(edge);
                persons.push(this.mapNodeToPerson(segment.end));
            }

            // Quick secondary pass to map source/target correctly
            // Since shortest path can traverse backwards, we fetch the real directions
            if (edges.length > 0) {
                const edgeIds = edges.map(e => e.id);
                const relsRes = await session.executeRead(tx => tx.run(
                    `MATCH (s:Person)-[r]->(t:Person) WHERE r.id IN $edgeIds
                     RETURN r.id as id, s.id as sourceId, t.id as targetId`,
                    { edgeIds }
                ));
                relsRes.records.forEach(r => {
                    const id = r.get('id');
                    const targetEdge = edges.find(e => e.id === id);
                    if (targetEdge) {
                        targetEdge.sourceId = r.get('sourceId');
                        targetEdge.targetId = r.get('targetId');
                    }
                });
            }

            return { path: persons, edges, totalHops: edges.length };
        } finally {
            await session.close();
        }
    }

    /**
     * @param personIds - Optional selection of people.
     * @returns Selected lifespans, events, internal edges and date range.
     */
    async getTimelineData(personIds?: string[]): Promise<TimelineData> {
        const session = getDriver().session();
        try {
            // First fetch persons and their events
            let personQuery = `MATCH (p:Person)`;
            const params: any = {};

            if (personIds && personIds.length > 0) {
                personQuery += ` WHERE p.id IN $personIds`;
                params.personIds = personIds;
            }
            personQuery += ` OPTIONAL MATCH (p)-[:HAS_EVENT]->(e:Event) RETURN p, collect(e) as events`;

            const pResult = await session.executeRead(tx => tx.run(personQuery, params));

            const timelinePersons = pResult.records.map(r => {
                const p = this.mapNodeToPerson(r.get('p'));

                const events = r.get('events').filter((e: any) => e != null).map((e: any) => this.mapNodeToEvent(e))
                    .sort((a: any, b: any) => a.date.localeCompare(b.date));

                const birthYear = p.birthDate ? parseInt(p.birthDate.substring(0, 4)) : null;
                const deathYear = p.deathDate ? parseInt(p.deathDate.substring(0, 4)) : null;

                return {
                    id: p.id,
                    name: p.canonicalName,
                    birthYear,
                    deathYear,
                    domain: p.primaryDomain || 'default',
                    events
                };
            });

            // Fetch edges between these persons
            let edgeQuery = `MATCH (s:Person)-[r]->(t:Person)`;
            if (personIds && personIds.length > 0) {
                edgeQuery += ` WHERE s.id IN $personIds AND t.id IN $personIds`;
            }
            edgeQuery += ` RETURN s.id as sourceId, t.id as targetId, type(r) as edgeType, r`;

            const eResult = await session.executeRead(tx => tx.run(edgeQuery, params));
            const timelineEdges = eResult.records.map(r => {
                const rel = r.get('r');
                const props = rel.properties;
                return {
                    id: props.id,
                    sourceId: r.get('sourceId'),
                    targetId: r.get('targetId'),
                    type: r.get('edgeType'),
                    startYear: props.startDate ? parseInt(props.startDate.substring(0, 4)) : null,
                    endYear: props.endDate ? parseInt(props.endDate.substring(0, 4)) : null,
                    confidence: props.confidence
                };
            });

            return {
                persons: timelinePersons,
                edges: timelineEdges,
                timeRange: getTimelineTimeRange(timelinePersons),
            };
        } finally {
            await session.close();
        }
    }

    /** @returns The number of incident person links for every person, including zero. */
    async getDegreesMap(): Promise<Map<string, number>> {
        const session = getDriver().session();
        try {
            const query = `
                MATCH (p:Person)
                OPTIONAL MATCH (p)-[r]-(:Person)
                RETURN p.id as id, count(r) as degree
            `;
            const result = await session.executeRead(tx => tx.run(query));
            const map = new Map<string, number>();
            result.records.forEach(r => {
                map.set(r.get('id'), r.get('degree').toNumber());
            });

            return map;
        } finally {
            await session.close();
        }
    }

    /** @returns Separate counts of people, person-to-person links and events. */
    async getCounts(): Promise<{ persons: number; edges: number; events: number; }> {
        const session = getDriver().session();
        try {
            const result = await session.executeRead(tx => tx.run(`
                MATCH (p:Person) WITH count(p) as persons
                OPTIONAL MATCH (:Person)-[r]->(:Person) WITH persons, count(r) as edges
                OPTIONAL MATCH (e:Event) RETURN persons, edges, count(e) as events
            `));
            const r = result.records[0];
            return {
                persons: r.get('persons').toNumber(),
                edges: r.get('edges').toNumber(),
                events: r.get('events').toNumber()
            };
        } finally {
            await session.close();
        }
    }

    // ── Serialization Helpers ───────────────────────────────────────

    // Hydration and store writes encode nested fields as JSON. Decode only
    // those fields so scalar strings retain their original representation.
    private decodeNested(value: unknown): unknown {
        if (typeof value !== 'string') return value;
        try {
            return JSON.parse(value);
        } catch {
            // Preserve plain text from older, unvalidated writes.
            return value;
        }
    }

    private mapNodeToPerson(node: any): Person {
        const props = { ...node.properties };
        for (const field of [
            'alternateNames', 'birthPlace', 'deathPlace', 'nationalities', 'occupations',
            'affiliations', 'provenance', 'tags', 'customFields',
        ]) {
            if (field in props) props[field] = this.decodeNested(props[field]);
        }
        return props as Person;
    }

    private mapRelToEdge(record: any): Edge {
        const sourceId = record.get('sourceId');
        const targetId = record.get('targetId');
        const edgeType = record.get('edgeType');
        const rel = record.get('r');
        const props = rel.properties;

        return {
            id: props.id,
            sourceId,
            targetId,
            edgeType: edgeType as EdgeType,
            direction: props.direction,
            confidence: props.confidence,
            startDate: props.startDate,
            endDate: props.endDate,
            description: props.description,
            evidence: this.decodeNested(props.evidence),
            tags: this.decodeNested(props.tags),
        } as Edge;
    }

    private mapNodeToEvent(node: any): TemporalEvent {
        const props = node.properties;
        return {
            ...props,
            participants: props.participants ? JSON.parse(props.participants) : undefined
        } as TemporalEvent;
    }

    /**
     * Translates rich nested objects into JSON strings for Neo4j storage
     * because Neo4j properties cannot be nested maps or array of maps.
     */
    private serializeObject(obj: object, mode: 'create' | 'patch' = 'create'): Record<string, unknown> {
        const clean: Record<string, unknown> = {};
        for (const [key, val] of Object.entries(obj)) {
            // SET += removes a property only when it receives a literal null.
            if (val === undefined || (val === null && mode === 'create')) continue;
            clean[key] = val !== null && typeof val === 'object' ? JSON.stringify(val) : val;
        }
        return clean;
    }
}
