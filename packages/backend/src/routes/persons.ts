/**
 * @module routes/persons
 * @description REST API routes for person CRUD, events, and ego network queries.
 * All routes are prefixed with /api/persons.
 */

import type { FastifyInstance } from 'fastify';
import { UpdatePersonSchema } from 'shared';
import { NetworkOptionsSchema, PersonNotFoundError, store } from '../store.js';

const personPatch = UpdatePersonSchema.strict();

function parseYearBound(value: unknown): number | undefined | null {
    if (value === undefined) return undefined;
    if (typeof value !== 'string' || !/^[+-]?\d+$/.test(value.trim())) return null;
    const year = Number(value);
    return Number.isSafeInteger(year) ? year : null;
}

/**
 * Register person routes on the Fastify instance.
 * @param app - Fastify application instance.
 *
 * Routes:
 * - GET    /api/persons           — List all persons with optional search/domain/year filters
 * - GET    /api/persons/:id       — Get a single person by ID
 * - POST   /api/persons           — Create a new person
 * - PATCH  /api/persons/:id       — Partially update a person
 * - DELETE /api/persons/:id       — Delete a person
 * - GET    /api/persons/:id/events   — Get temporal events for a person
 * - POST   /api/persons/:id/events   — Create a new event for a person
 * - GET    /api/persons/:id/network  — Get ego network (BFS)
 */
export async function personRoutes(app: FastifyInstance): Promise<void> {
    /**
     * GET /api/persons
     * List all persons with optional filters.
     * @query search - Text search across name, tags, and domain.
     * @query domain - Filter by primary domain.
     * @query minYear - Filter by minimum birth year.
     * @query maxYear - Filter by maximum birth year.
     * @returns {data: Person[], total: number} | 400 invalid year filter
     */
    app.get('/api/persons', async (request, reply) => {
        const query = request.query as {
            search?: string; domain?: string; minYear?: unknown; maxYear?: unknown;
        };
        const minYear = parseYearBound(query.minYear);
        if (minYear === null) return reply.status(400).send({ error: 'minYear must be a single whole year' });
        const maxYear = parseYearBound(query.maxYear);
        if (maxYear === null) return reply.status(400).send({ error: 'maxYear must be a single whole year' });
        const persons = await store.getAllPersons({
            search: query.search,
            domain: query.domain,
            minYear,
            maxYear,
        });
        return { data: persons, total: persons.length };
    });

    /**
     * GET /api/persons/:id
     * Get a single person by their unique ID.
     * @returns Person | 404 error
     */
    app.get('/api/persons/:id', async (request, reply) => {
        const { id } = request.params as { id: string };
        const person = await store.getPersonById(id);
        if (!person) return reply.status(404).send({ error: 'Person not found' });
        return person;
    });

    /**
     * POST /api/persons
     * Create a new person entry with auto-generated ID.
     * @body CreatePerson data (canonicalName, occupations, confidence required)
     * @returns Created Person with 201 status
     */
    app.post('/api/persons', async (request, reply) => {
        const data = request.body as any;
        const person = await store.createPerson(data);
        return reply.status(201).send(person);
    });

    /**
     * PATCH /api/persons/:id
     * Partially update an existing person.
     * @body Mutable Person fields. Null removes an optional field.
     * @returns Updated Person | 400 invalid patch | 404 missing person
     */
    app.patch('/api/persons/:id', async (request, reply) => {
        const { id } = request.params as { id: string };
        const patch = personPatch.safeParse(request.body);
        if (!patch.success) return reply.status(400).send({ error: 'Invalid person update' });
        const updated = await store.updatePerson(id, patch.data);
        if (!updated) return reply.status(404).send({ error: 'Person not found' });
        return updated;
    });

    /**
     * DELETE /api/persons/:id
     * Remove a person from the graph.
     * @returns {success: true} | 404 error
     */
    app.delete('/api/persons/:id', async (request, reply) => {
        const { id } = request.params as { id: string };
        const success = await store.deletePerson(id);
        if (!success) return reply.status(404).send({ error: 'Person not found' });
        return { success: true };
    });

    /**
     * GET /api/persons/:id/events
     * List all temporal events for a specific person.
     * @returns {data: TemporalEvent[], total: number} | 404 error
     */
    app.get('/api/persons/:id/events', async (request, reply) => {
        const { id } = request.params as { id: string };
        const person = await store.getPersonById(id);
        if (!person) return reply.status(404).send({ error: 'Person not found' });
        const events = await store.getEventsForPerson(id);
        return { data: events, total: events.length };
    });

    /**
     * POST /api/persons/:id/events
     * Create a new temporal event for an existing person.
     * @body CreateEvent data (type, title, date required)
     * @returns Created TemporalEvent with 201 status
     */
    app.post('/api/persons/:id/events', async (request, reply) => {
        const { id } = request.params as { id: string };
        const person = await store.getPersonById(id);
        if (!person) return reply.status(404).send({ error: 'Person not found' });
        const data = request.body as any;
        const event = await store.createEvent({ ...data, personId: id });
        return reply.status(201).send(event);
    });

    /**
     * GET /api/persons/:id/network
     * Compute the ego network around a person using BFS traversal.
     * @query depth - Integer traversal depth from 1 through 3 (default 1).
     * @query edgeTypes - Comma-separated list of EdgeTypes to follow.
     * @returns NetworkResponse | 400 invalid filters | 404 missing person
     */
    app.get('/api/persons/:id/network', async (request, reply) => {
        const { id } = request.params as { id: string };
        const { depth = '1', edgeTypes } = request.query as { depth?: unknown; edgeTypes?: unknown };
        if (typeof depth !== 'string' || !/^\d+$/.test(depth) ||
            (edgeTypes !== undefined && typeof edgeTypes !== 'string')) {
            return reply.status(400).send({ error: 'Invalid network filters' });
        }
        const options = NetworkOptionsSchema.safeParse({
            depth: Number(depth),
            edgeTypes: edgeTypes?.split(','),
        });
        if (!options.success) return reply.status(400).send({ error: 'Invalid network filters' });
        try {
            return await store.getEgoNetwork(id, options.data.depth, options.data.edgeTypes);
        } catch (error) {
            if (error instanceof PersonNotFoundError) {
                return reply.status(404).send({ error: 'Person not found' });
            }
            request.log.error({ err: error }, 'Network query failed');
            return reply.status(500).send({ error: 'Network query failed' });
        }
    });
}
