import { z } from 'zod';
import {
  createServiceSchema,
  patchServiceSchema,
  listQuerySchema,
  slugParamsSchema,
  deleteServiceQuerySchema,
} from './validation/service.schemas.js';
import {
  createDependencySchema,
  dependencyIdParamsSchema,
  blastRadiusQuerySchema,
} from './validation/dependency.schemas.js';
import { ingestTracesSchema, driftQuerySchema } from './validation/drift.schemas.js';

// The OpenAPI document is generated from the same Zod schemas that validate
// requests, so the docs cannot drift from what the API accepts. A test checks
// that every registered route is described here and that docs/openapi.json is
// current (regenerate it with `npm run openapi`).

const toSchema = (schema) => z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' });

function parameters(schema, where) {
  if (!schema) return [];
  const json = toSchema(schema);
  const required = new Set(json.required ?? []);
  return Object.entries(json.properties ?? {}).map(([name, prop]) => ({
    name,
    in: where,
    required: where === 'path' || required.has(name),
    schema: prop,
  }));
}

const errorRef = { $ref: '#/components/schemas/Error' };
const errorResponse = (description) => ({
  description,
  content: { 'application/json': { schema: errorRef } },
});
const json = (description) => ({ description, content: { 'application/json': {} } });

// One entry per route. Paths use Express syntax and are converted below.
export const ROUTES = [
  { method: 'get', path: '/health', summary: 'Health check', ok: json('API is up') },
  {
    method: 'get',
    path: '/services',
    summary: 'List services, optionally filtered',
    query: listQuerySchema,
    ok: json('Services, sorted by slug'),
  },
  {
    method: 'post',
    path: '/services',
    summary: 'Create a service',
    body: createServiceSchema,
    ok: json('The created service'),
    status: 201,
    errors: { 409: 'Slug already exists' },
  },
  {
    method: 'get',
    path: '/services/:slug',
    summary: 'A service with dependsOn and dependedOnBy',
    params: slugParamsSchema,
    ok: json('The service'),
    errors: { 404: 'No such service' },
  },
  {
    method: 'patch',
    path: '/services/:slug',
    summary: 'Update fields; null clears an optional field',
    params: slugParamsSchema,
    body: patchServiceSchema,
    ok: json('The updated service'),
    errors: { 404: 'No such service' },
  },
  {
    method: 'delete',
    path: '/services/:slug',
    summary: 'Delete a service; refused while others depend on it unless force=true',
    params: slugParamsSchema,
    query: deleteServiceQuerySchema,
    status: 204,
    ok: { description: 'Deleted' },
    errors: { 404: 'No such service', 409: 'Other services depend on it (details list them)' },
  },
  {
    method: 'get',
    path: '/services/:slug/blast-radius',
    summary: 'Every service that fails if this one fails, with hop distance',
    params: slugParamsSchema,
    query: blastRadiusQuerySchema,
    ok: json('[{ slug, name, tier, hops }] in hop order'),
    errors: { 404: 'No such service' },
  },
  {
    method: 'post',
    path: '/dependencies',
    summary: 'Add "from depends on to"; refused if it would create a cycle',
    body: createDependencySchema,
    ok: json('The created dependency'),
    status: 201,
    errors: { 404: 'Unknown service', 409: 'Already exists, or CYCLE_DETECTED with details[0].cycle' },
  },
  {
    method: 'delete',
    path: '/dependencies/:id',
    summary: 'Remove a dependency',
    params: dependencyIdParamsSchema,
    status: 204,
    ok: { description: 'Removed' },
    errors: { 404: 'No such dependency' },
  },
  { method: 'get', path: '/graph', summary: 'All nodes and edges, for the map', ok: json('{ nodes, edges }') },
  {
    method: 'get',
    path: '/services/:slug/scorecard',
    summary: 'Readiness scorecard: every rule with pass, fail or na',
    params: slugParamsSchema,
    ok: json('The scorecard'),
    errors: { 404: 'No such service' },
  },
  { method: 'get', path: '/scorecards', summary: 'Every scorecard, worst first', ok: json('Scorecards') },
  {
    method: 'post',
    path: '/traces',
    summary: 'Ingest spans (OpenTelemetry-shaped); cross-service parent/child pairs become observed calls',
    body: ingestTracesSchema,
    status: 202,
    ok: json('{ spans, calls: [{ from, to, calls }] }'),
  },
  {
    method: 'get',
    path: '/drift',
    summary: 'Declared map vs observed traffic: undeclared calls and quiet dependencies',
    query: driftQuerySchema,
    ok: json('{ windowDays, observing, undeclared, stale, confirmed }'),
  },
];

export const toOpenApiPath = (path) => `/api${path.replace(/:(\w+)/g, '{$1}')}`;

const WRITE_METHODS = new Set(['post', 'patch', 'delete']);

export function buildOpenApi() {
  const paths = {};
  for (const route of ROUTES) {
    const operation = {
      summary: route.summary,
      parameters: [...parameters(route.params, 'path'), ...parameters(route.query, 'query')],
      responses: {
        [route.status ?? 200]: route.ok,
        400: errorResponse('VALIDATION_ERROR: details[] lists each field problem'),
        ...Object.fromEntries(Object.entries(route.errors ?? {}).map(([code, text]) => [code, errorResponse(text)])),
      },
    };
    if (route.body) {
      operation.requestBody = { required: true, content: { 'application/json': { schema: toSchema(route.body) } } };
    }
    if (WRITE_METHODS.has(route.method)) {
      operation.security = [{}, { apiKey: [] }];
      operation.responses[401] = errorResponse('UNAUTHORIZED: API_KEY is set and x-api-key is missing or wrong');
      operation.responses[429] = errorResponse('RATE_LIMITED: too many changes from this client');
      operation.responses[503] = errorResponse('BUSY: another change to the graph held the lock too long');
    }
    if (operation.parameters.length === 0) delete operation.parameters;
    const path = toOpenApiPath(route.path);
    paths[path] = { ...paths[path], [route.method]: operation };
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'ServiceMap API',
      version: '1.0.0',
      description:
        'Service catalog, dependency graph, blast radius and readiness scorecards. ' +
        'An edge { from, to } means "from depends on to". Every error uses one shape.',
    },
    paths,
    components: {
      securitySchemes: {
        apiKey: { type: 'apiKey', in: 'header', name: 'x-api-key', description: 'Only when the server sets API_KEY' },
      },
      schemas: {
        Error: {
          type: 'object',
          required: ['error'],
          properties: {
            error: {
              type: 'object',
              required: ['code', 'message', 'details'],
              properties: {
                code: {
                  type: 'string',
                  enum: [
                    'VALIDATION_ERROR',
                    'UNAUTHORIZED',
                    'NOT_FOUND',
                    'CONFLICT',
                    'CYCLE_DETECTED',
                    'PAYLOAD_TOO_LARGE',
                    'RATE_LIMITED',
                    'INTERNAL',
                    'BUSY',
                  ],
                },
                message: { type: 'string' },
                details: { type: 'array', items: { type: 'object' } },
              },
            },
          },
        },
      },
    },
  };
}
