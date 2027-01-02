/**
 * @module graph-integrity.test
 * @description HTTP and store contracts for seed data and a small fictional graph.
 * The optional Neo4j run requires a dedicated, empty local database.
 */
import Fastify, { type FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { seedEvents, seedPersons } from 'seed-data';
import { EdgeDirection, EdgeType, EventType, type Edge, type Person, type TemporalEvent } from 'shared';
import { hydrateSeedData } from '../hydrate.js';
import { closeNeo4j, getDriver, initNeo4j } from '../neo4j.js';
import { Neo4jStore } from '../neo4jStore.js';
import { edgeRoutes } from '../routes/edges.js';
import { graphRoutes } from '../routes/graph.js';
import { personRoutes } from '../routes/persons.js';
import { setGraphStore, type IGraphStore } from '../store.js';
import { MemoryStore } from './memoryStore.js';

it('checks network bounds and types before opening a Neo4j session', async () => {
    const graph = new Neo4jStore();
    for (const depth of [0, -1, 1.5, 4, NaN, Infinity]) {
        await expect(graph.getEgoNetwork('center', depth)).rejects.toBeInstanceOf(ZodError);
    }
    await expect(graph.getEgoNetwork('center', 1, ['UNKNOWN' as EdgeType])).rejects.toBeInstanceOf(ZodError);
});

it('returns a generic 500 when the Neo4j driver is unavailable', async () => {
    const app = Fastify();
    setGraphStore(new Neo4jStore());
    try {
        await app.register(personRoutes);
        const response = await app.inject('/api/persons/center/network');
        expect(response.statusCode).toBe(500);
        expect(response.json()).toEqual({ error: 'Network query failed' });
    } finally {
        await app.close();
    }
});

const backends = process.env.TIMELINE_NEO4J_TESTS === '1' ? ['memory', 'neo4j'] : ['memory'];

describe.each(backends)('Graph integrity (%s)', backend => {
    let app: FastifyInstance;
    let graph: IGraphStore;
    let baseline: Awaited<ReturnType<IGraphStore['getCounts']>>;
    let center: Person, peer: Person, isolated: Person;
    let edge: Edge, retained: TemporalEvent;
    const ids: string[] = [];
    const seedIds: string[] = [];

    async function removeFixtures(nodeIds: string[]): Promise<void> {
        if (backend !== 'neo4j' || !nodeIds.length) return;
        await getDriver().executeQuery(`
            MATCH (n)
            WHERE (n:Person OR n:Event) AND n.id IN $ids
            DETACH DELETE n
        `, { ids: nodeIds });
    }

    beforeAll(async () => {
        if (backend !== 'neo4j') return;
        if (!/^bolt:\/\/127\.0\.0\.1:\d+$/.test(process.env.NEO4J_URI ?? '')) {
            throw new Error('Set NEO4J_URI to the Bolt port of a dedicated local test database');
        }
        const driver = await initNeo4j();
        const result = await driver.executeQuery('MATCH (n) RETURN 1 LIMIT 1');
        if (result.records.length) throw new Error('Neo4j tests require an empty database');
        await hydrateSeedData();
        seedIds.push(...[...seedPersons, ...seedEvents].map(record => record.id));
    });

    afterAll(async () => {
        if (backend !== 'neo4j') return;
        try {
            await removeFixtures(seedIds);
        } finally {
            await closeNeo4j();
        }
    });

    /**
     * @param canonicalName - Fictional display name.
     * @param birthDate - Year for the timeline range.
     * @returns A person tracked for fixture cleanup.
     */
    async function createPerson(canonicalName: string, birthDate: string): Promise<Person> {
        const person = await graph.createPerson({
            canonicalName, birthDate, deathDate: '1980', bioSummary: 'Old text',
            alternateNames: ['Alias'], occupations: [], confidence: 0.8,
            provenance: [{ id: 'archive' }], customFields: { volumes: [1, 2] },
        });
        ids.push(person.id);
        return person;
    }

    beforeEach(async () => {
        graph = backend === 'neo4j' ? new Neo4jStore() : new MemoryStore();
        setGraphStore(graph);
        app = Fastify();
        await app.register(personRoutes);
        await app.register(edgeRoutes);
        await app.register(graphRoutes);
        baseline = await graph.getCounts();
        center = await createPerson('Aria Vale', '1930');
        peer = await createPerson('Mina Reed', '1890');
        isolated = await createPerson('Theo Birch', '1910');
        edge = await graph.createEdge({
            sourceId: peer.id, targetId: center.id, edgeType: EdgeType.CITED,
            direction: EdgeDirection.DIRECTED, confidence: 0.8,
            description: 'First edition', startDate: '1950', evidence: [{ id: 'edition' }], tags: ['book'],
        });
        const publication = await graph.createEvent({
            personId: peer.id, type: EventType.PUBLICATION, date: '1950', title: 'First edition',
        });
        ids.push(publication.id);
        retained = await graph.createEvent({
            personId: isolated.id, type: EventType.AWARD, date: '1960', title: 'Prize',
        });
        ids.push(retained.id);
    });

    afterEach(async () => {
        await app?.close();
        await removeFixtures(ids);
        ids.length = 0;
    });

    it('limits timeline rows, edges and dates while keeping people without events', async () => {
        const response = await app.inject(`/api/timeline?personIds=${center.id}`);
        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({
            persons: [expect.objectContaining({ id: center.id, events: [] })],
            edges: [], timeRange: { min: 1930, max: 1980 },
        });
        const both = await graph.getTimelineData([center.id, peer.id]);
        expect(both.persons).toHaveLength(2);
        expect(both.persons.find(p => p.id === peer.id)?.events[0].title).toBe('First edition');
        expect(both.edges.map(e => e.id)).toEqual([edge.id]);
        expect((await graph.getTimelineData(['missing'])).persons).toEqual([]);
    });

    it('counts person links once and gives an event-only person zero degree', async () => {
        const counts = await graph.getCounts();
        expect(counts).toEqual({ persons: baseline.persons + 3, edges: baseline.edges + 1, events: baseline.events + 2 });
        const degrees = await graph.getDegreesMap();
        expect(degrees.get(isolated.id)).toBe(0);
        expect(degrees.get(center.id)).toBe(1);
        expect(degrees.get(peer.id)).toBe(1);
        const full = (await app.inject('/api/graph/full')).json();
        expect(full.links).toHaveLength(counts.edges);
        expect(full.nodes).toContainEqual(expect.objectContaining({ id: isolated.id, degree: 0 }));
    });

    async function shareEvent(personIds: string[]): Promise<void> {
        await getDriver().executeQuery(`
            MATCH (p:Person), (e:Event {id: $eventId})
            WHERE p.id IN $personIds
            CREATE (p)-[:HAS_EVENT]->(e)
        `, { personIds, eventId: retained.id });
    }

    it('deletes only owned events and incident edges, preserving another owner', async () => {
        if (backend === 'neo4j') {
            await shareEvent([peer.id]);
            expect(await graph.getEventsForPerson(peer.id)).toHaveLength(2);
        }
        const url = `/api/persons/${peer.id}`;
        expect((await app.inject({ method: 'DELETE', url })).statusCode).toBe(200);
        expect((await app.inject({ method: 'DELETE', url })).statusCode).toBe(404);
        expect(await graph.getCounts()).toEqual({
            persons: baseline.persons + 2, edges: baseline.edges, events: baseline.events + 1,
        });
        expect(await graph.getEdgeById(edge.id)).toBeUndefined();
        expect(await graph.getEventsForPerson(isolated.id)).toMatchObject([{ id: retained.id, personId: isolated.id }]);
        expect(await graph.deletePerson(center.id)).toBe(true);
    });

    if (backend === 'neo4j') {
        it('reassigns a shared event when its primary owner is deleted', async () => {
            await shareEvent([center.id, peer.id]);
            const [first, last] = [center.id, peer.id].sort();
            expect(await graph.deletePerson(isolated.id)).toBe(true);
            const reassigned = expect.objectContaining({ id: retained.id, personId: first });
            const events = await app.inject(`/api/persons/${first}/events`);
            expect(events.json().data).toContainEqual(reassigned);
            const timeline = await graph.getTimelineData([last]);
            expect(timeline.persons[0].events).toContainEqual(reassigned);
            expect((await graph.getCounts()).events).toBe(baseline.events + 2);

            expect(await graph.deletePerson(first)).toBe(true);
            expect(await graph.getEventsForPerson(last)).toContainEqual(
                expect.objectContaining({ id: retained.id, personId: last }),
            );
            expect(await graph.deletePerson(last)).toBe(true);
            expect(await graph.getCounts()).toEqual(baseline);
        });
    }

    it('matches a tag-only search through the store and persons endpoint', async () => {
        const tag = 'zephyr-tag-only';
        const tagged = await graph.createPerson({
            canonicalName: 'Nora Quill', alternateNames: ['NQ'], bioSummary: 'Tagged person',
            occupations: [], tags: [tag], confidence: 0.7,
        });
        ids.push(tagged.id);
        expect(tagged.canonicalName.toLowerCase()).not.toContain(tag);
        expect(tagged.alternateNames?.some(name => name.toLowerCase().includes(tag))).toBe(false);

        const stored = await graph.getAllPersons({ search: tag });
        expect(stored.map(person => person.id)).toContain(tagged.id);

        const response = await app.inject(`/api/persons?search=${encodeURIComponent(tag)}`);
        expect(response.statusCode).toBe(200);
        const body = response.json<{ data: Person[]; total: number }>();
        expect(body.data.map(person => person.id)).toContain(tagged.id);
        expect(body.total).toBe(body.data.length);
    });

    it('returns just the center for a person with events but no person links', async () => {
        const response = await app.inject(`/api/persons/${isolated.id}/network?depth=3`);
        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({ center: isolated, neighbors: [], edges: [] });
    });

    it('visits a cycle once and keeps distinct parallel links in their stored direction', async () => {
        const link = (sourceId: string, targetId: string) => graph.createEdge({
            sourceId, targetId, edgeType: EdgeType.CITED, direction: EdgeDirection.DIRECTED, confidence: 1,
        });
        const parallel = await link(peer.id, center.id);
        const outgoing = await link(center.id, isolated.id);
        const closing = await link(isolated.id, peer.id);
        const network = await graph.getEgoNetwork(center.id, 3, [EdgeType.CITED]);
        expect(network.neighbors.map(p => p.id).sort()).toEqual([peer.id, isolated.id].sort());
        expect(network.edges).toHaveLength(4);
        for (const { id, sourceId, targetId } of [edge, parallel, outgoing, closing]) {
            expect(network.edges).toContainEqual(expect.objectContaining({ id, sourceId, targetId }));
        }
        const degrees = await graph.getDegreesMap();
        expect([degrees.get(center.id), degrees.get(peer.id), degrees.get(isolated.id)]).toEqual([3, 3, 2]);
        expect((await graph.getCounts()).edges).toBe(baseline.edges + 4);
    });

    it('traverses incoming and outgoing links with bounded depth and enum filters', async () => {
        const second = await graph.createEdge({
            sourceId: peer.id, targetId: isolated.id, edgeType: EdgeType.MENTORED,
            direction: EdgeDirection.DIRECTED, confidence: 1,
        });
        const url = `/api/persons/${center.id}/network`;
        expect((await app.inject(url)).json()).toMatchObject({
            center: { id: center.id }, neighbors: [{ id: peer.id }],
            edges: [{ id: edge.id, sourceId: peer.id, targetId: center.id }],
        });
        const two = await app.inject(`${url}?depth=2&edgeTypes=CITED,MENTORED`);
        expect(two.json().neighbors).toMatchObject([{ id: peer.id }, { id: isolated.id }]);
        expect(two.json().edges).toMatchObject([{ id: edge.id }, { id: second.id }]);
        expect((await app.inject(`${url}?depth=3&edgeTypes=CITED`)).json().neighbors).toMatchObject([{ id: peer.id }]);
        expect((await app.inject(`${url}?edgeTypes=CUSTOM`)).json()).toMatchObject({ neighbors: [], edges: [] });
    });

    it('rejects malformed or repeated filters and distinguishes a missing center', async () => {
        const url = '/api/persons/missing/network';
        for (const query of [
            'depth=', 'depth=0', 'depth=-1', 'depth=4', 'depth=1.5', 'depth=2days', 'depth=1&depth=2',
            'edgeTypes=', 'edgeTypes=CITED,', 'edgeTypes=CITED,UNKNOWN', 'edgeTypes=CITED&edgeTypes=MENTORED',
        ]) {
            const response = await app.inject(`${url}?${query}`);
            expect(response.statusCode, query).toBe(400);
            expect(response.json()).toEqual({ error: 'Invalid network filters' });
        }
        expect((await app.inject(url)).statusCode).toBe(404);
    });

    it('rejects immutable, unknown or invalid person fields without a partial write', async () => {
        const url = `/api/persons/${center.id}`;
        for (const payload of [
            { id: peer.id, bioSummary: 'Ignored' }, { id: null }, { misspelled: 'field' },
            { canonicalName: null }, { occupations: null }, { confidence: null }, { confidence: 2 }, [],
        ]) {
            const response = await app.inject({ method: 'PATCH', url, payload });
            expect(response.statusCode).toBe(400);
        }
        expect(await graph.getPersonById(center.id)).toMatchObject({ id: center.id, bioSummary: 'Old text' });
        const direct = { id: peer.id, birthDate: undefined, confidence: 0 };
        expect(await graph.updatePerson(center.id, direct)).toMatchObject({ id: center.id, birthDate: '1930', confidence: 0 });
    });

    it('accepts the nested fields from a seeded person GET in PATCH without the ID', async () => {
        const url = '/api/persons/bucky-fuller';
        const response = await app.inject(url);
        expect(response.statusCode).toBe(200);
        const { id, ...payload } = response.json<Person>();
        expect(id).toBe('bucky-fuller');
        expect({ id, ...payload }).toEqual(seedPersons.find(person => person.id === id));
        const patched = await app.inject({ method: 'PATCH', url, payload });
        expect(patched.statusCode).toBe(200);
        expect(patched.json()).toEqual(response.json());
        expect((await app.inject(url)).json()).toEqual(response.json());
    });

    it('clears optional person properties on readback and preserves absent fields', async () => {
        const url = `/api/persons/${center.id}`;
        expect((await app.inject(url)).json()).toMatchObject({
            deathDate: '1980', bioSummary: 'Old text', alternateNames: ['Alias'],
            provenance: [{ id: 'archive' }], customFields: { volumes: [1, 2] },
        });
        const payload = {
            deathDate: null, bioSummary: null, alternateNames: null,
            provenance: null, customFields: null, tags: ['revised'],
        };
        const response = await app.inject({ method: 'PATCH', url, payload });
        expect(response.statusCode).toBe(200);
        expect(response.json()).not.toHaveProperty('deathDate');
        const person = (await app.inject(url)).json();
        expect(person).toMatchObject({ id: center.id, birthDate: '1930', tags: ['revised'] });
        for (const key of ['deathDate', 'bioSummary', 'alternateNames', 'provenance', 'customFields']) {
            expect(person).not.toHaveProperty(key);
        }
    });

    it('clears edge properties on readback without changing identity, endpoints or type', async () => {
        const url = `/api/edges/${edge.id}`;
        expect((await app.inject(url)).json()).toMatchObject({
            description: 'First edition', evidence: [{ id: 'edition' }], tags: ['book'],
        });
        const payload = {
            id: 'different', sourceId: isolated.id, targetId: peer.id, edgeType: EdgeType.CUSTOM,
            description: null, evidence: null, tags: null, confidence: 0,
        };
        expect((await app.inject({ method: 'PATCH', url, payload })).statusCode).toBe(200);
        const current = (await app.inject(url)).json();
        expect(current).toMatchObject({
            id: edge.id, sourceId: peer.id, targetId: center.id,
            edgeType: EdgeType.CITED, startDate: '1950', confidence: 0,
        });
        expect(current).not.toHaveProperty('description');
        expect(current).not.toHaveProperty('evidence');
        expect(current).not.toHaveProperty('tags');
        const invalid = await app.inject({ method: 'PATCH', url, payload: { direction: null } });
        expect(invalid.statusCode).toBe(400);
    });
});
