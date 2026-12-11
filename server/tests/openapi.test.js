import { readFileSync } from 'node:fs';
import request from 'supertest';
import app from '../src/app.js';
import apiRouter from '../src/routes/index.js';
import { buildOpenApi, toOpenApiPath } from '../src/openapi.js';

// Every method + path the Express routers actually register.
function registeredRoutes(router) {
  const routes = [];
  for (const layer of router.stack) {
    if (layer.route) {
      for (const method of Object.keys(layer.route.methods)) routes.push(`${method} ${layer.route.path}`);
    } else if (layer.handle?.stack) {
      routes.push(...registeredRoutes(layer.handle));
    }
  }
  return routes;
}

describe('OpenAPI document', () => {
  const spec = buildOpenApi();

  it('describes every registered route, and nothing that does not exist', () => {
    const documented = Object.entries(spec.paths).flatMap(([path, ops]) =>
      Object.keys(ops).map((method) => `${method} ${path}`),
    );
    const registered = registeredRoutes(apiRouter)
      .filter((r) => r !== 'get /openapi.json')
      .map((r) => {
        const [method, path] = r.split(' ');
        return `${method} ${toOpenApiPath(path)}`;
      });
    expect(documented.sort()).toEqual(registered.sort());
  });

  it('matches the committed docs/openapi.json (run npm run openapi after schema changes)', () => {
    const committed = JSON.parse(readFileSync(new URL('../../docs/openapi.json', import.meta.url), 'utf8'));
    expect(committed).toEqual(spec);
  });

  it('is served at /api/openapi.json', async () => {
    const res = await request(app).get('/api/openapi.json').expect(200);
    expect(res.body.openapi).toBe('3.1.0');
  });
});
