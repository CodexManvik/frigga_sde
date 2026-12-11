# ServiceMap: specification

A service catalog for teams running microservices. It answers three questions:
1. **Who owns this service?** (owner team, on-call, tier, repo, runbook)
2. **What depends on what?** (typed dependency edges, drawn as a graph)
3. **What breaks if this goes down?** (blast radius: every service upstream of a failure, with hop distance)

It also scores each service against readiness rules (for example, "tier-1 must have a runbook").

Stack: **MongoDB, Express, React, Node** (MERN). JavaScript (ES modules), not TypeScript.

---

## Ground rules for every phase

- Keep the code small and explainable. No clever abstractions; the reviewer must be able to explain every line.
- **Layering is strict:** `routes → controllers → services → models`. Routes never import models. Controllers never contain business logic. Graph algorithms live in plain functions with no database access, so they can be unit-tested.
- Validate every request body and query with **Zod** before it reaches a controller.
- All errors go through one error middleware and use one JSON shape:
  ```json
  { "error": { "code": "VALIDATION_ERROR", "message": "Human readable", "details": [] } }
  ```
  Codes: `VALIDATION_ERROR` (400), `NOT_FOUND` (404), `CONFLICT` (409), `CYCLE_DETECTED` (409), `INTERNAL` (500). Never leak stack traces in responses.
- No LLM or AI features inside the app.
- Each phase ends with its tests passing (`npm test` in `server/`).

## Repository layout

```
frigga_sde/
  server/
    src/
      app.js               # builds the Express app (no listen), used by tests
      server.js            # connects to Mongo and listens
      config.js            # reads env: PORT, MONGODB_URI
      models/              # Mongoose schemas
      validation/          # Zod schemas
      middleware/          # validate(), errorHandler, notFound
      routes/
      controllers/
      services/            # business logic, talks to models
      graph/               # pure functions: cycle detection, blast radius
      readiness/           # pure functions: rules and scorecard
      errors.js            # AppError class with code + status
    scripts/seed.js        # ~15 services for the demo
    tests/                 # Jest + Supertest + mongodb-memory-server
    .env.example
  client/                  # Vite + React
  docs/
  README.md
```

## Data model (Mongoose)

**Service**
| Field | Type | Rules |
|---|---|---|
| slug | String | required, unique, lowercase, `^[a-z0-9]+(-[a-z0-9]+)*$`, 2–50 chars |
| name | String | required, 2–80 chars |
| description | String | optional, max 500 |
| tier | Number | required, 1, 2 or 3 (1 = most critical) |
| ownerTeam | String | required |
| onCall | String | optional (email or handle) |
| repoUrl | String | optional, must be a URL |
| runbookUrl | String | optional, must be a URL |
| lifecycle | String | `experimental`, `production` or `deprecated`; default `production` |
| tags | [String] | optional, max 10 |
| timestamps | | createdAt, updatedAt |

**Dependency**: an edge meaning "`from` calls / needs `to`".
| Field | Type | Rules |
|---|---|---|
| from | ObjectId → Service | required |
| to | ObjectId → Service | required, must differ from `from` |
| type | String | `sync`, `async` or `datastore` |
| critical | Boolean | default `true` (if `to` fails, `from` fails) |
| timestamps | | |

Unique compound index on `(from, to)`.

**Blast radius direction:** if `checkout → payments` (checkout depends on payments) and payments fails, then checkout is affected. So blast radius of X = every service that can reach X by following edges forward, i.e. walk edges **backwards** from X.

## API

Base path `/api`. Services are addressed by slug.

| Method | Path | Behaviour |
|---|---|---|
| GET | `/health` | `{ status: "ok" }` |
| GET | `/services` | list; optional `?tier=1&ownerTeam=x&q=text` |
| POST | `/services` | create; 400 on bad body, 409 on duplicate slug |
| GET | `/services/:slug` | one service plus `dependsOn` and `dependedOnBy` lists; 404 if missing |
| PATCH | `/services/:slug` | partial update; slug cannot change |
| DELETE | `/services/:slug` | 409 if other services depend on it, listing them; `?force=true` deletes it and all its edges |
| POST | `/dependencies` | body `{ from: slug, to: slug, type, critical }`; 404 if either service missing; 409 `CONFLICT` if the edge exists; 409 `CYCLE_DETECTED` if it would create a cycle, with `details.path` like `["checkout","payments","ledger","checkout"]` |
| DELETE | `/dependencies/:id` | 404 if missing |
| GET | `/services/:slug/blast-radius` | `?depth=` (1–10, default 10) and `?criticalOnly=true`; returns `[{ slug, name, tier, hops }]` sorted by hops then slug, excluding the service itself, no duplicates |
| GET | `/services/:slug/scorecard` | that service's rule results |
| GET | `/scorecards` | every service with its score, worst first |
| GET | `/graph` | `{ nodes: [...services], edges: [...{ id, from, to, type, critical }] }` using slugs |

## Graph logic (pure functions in `server/src/graph/`)

- `wouldCreateCycle(edges, from, to)` → `null` or the cycle path. Adding `from → to` creates a cycle exactly when `from` is already reachable from `to`. Use iterative DFS from `to`, tracking parents to rebuild the path.
- `blastRadius(edges, target, { maxDepth, criticalOnly })` → `[{ slug, hops }]`. BFS over reversed edges from `target`. A visited set prevents duplicates and infinite loops.
- Inputs are plain arrays of `{ from, to, critical }` slugs, so these functions never touch the database.

## Readiness rules (pure functions in `server/src/readiness/`)

Each rule: `{ id, description, appliesTo(service), check(service, context) → boolean }`.
1. `has-description`: description present (all tiers). (Was `has-owner`, dropped because ownerTeam is required, so it could never fail.)
2. `tier1-runbook`: tier 1 must have runbookUrl
3. `tier1-oncall`: tier 1 must have onCall
4. `has-repo`: repoUrl present (all tiers)
5. `no-deprecated-deps`: a production service must not depend on a deprecated service (context provides its dependencies)
6. `critical-dep-tier`: a tier-1 service should not have a critical dependency on a tier-3 service

Scorecard = `{ slug, passed, failed: [{ id, description }], score: passed / applicable }`.

## Client (React, Vite)

Pages:
1. **Catalog**: table of services (name, tier, owner, score), filters, "New service" form with field-level errors from the API.
2. **Service detail**: fields, edit form, depends-on / depended-on-by lists, add/remove dependency, scorecard with failing rules, Delete with a confirmation that shows the 409 dependents list.
3. **Graph**: interactive graph (`@xyflow/react`). Clicking a node highlights its blast radius in red, with hop counts; a depth slider; a "critical only" toggle.
4. **Readiness**: all scorecards, worst first.

API errors appear as readable messages (toast or inline), never as raw JSON. The cycle error shows the path.

## Tests (server)

Jest + Supertest against **mongodb-memory-server**. Each test file gets a fresh database.

Required:
- Unit: `wouldCreateCycle` (no cycle, direct cycle, long cycle with correct path, self-loop), `blastRadius` (chain, diamond with no duplicates, depth limit, criticalOnly), every readiness rule.
- API workflow 1: create service, bad body gives 400 with field details, duplicate slug gives 409.
- API workflow 2: add dependencies, a cyclic edge gives 409 `CYCLE_DETECTED` with the path, blast radius on the seed-shaped graph matches expected slugs and hops.
- API workflow 3: deleting a service with dependents gives 409, force delete removes its edges, adding a runbook flips the scorecard rule.
- Unknown route gives 404 in the standard error shape; a malformed ObjectId never gives 500.

## Phases

1. **Server skeleton:** package.json, config, app.js / server.js, errors, error middleware, validate middleware, health route, Jest set up with mongodb-memory-server, one passing test.
2. **Services:** model, Zod schemas, service layer, controller, routes, tests for workflow 1.
3. **Graph logic:** pure functions and their unit tests.
4. **Dependencies and blast radius:** model, endpoints (including cycle check and delete rules), `/graph`, workflow 2 and 3 tests.
5. **Readiness:** rules, scorecard endpoints, tests.
6. **Seed script:** 15 realistic services (gateway, auth, checkout, payments, ledger, notifications, search, catalog, inventory, …) with dependencies, including one deprecated service and a few rule failures, so the demo has something to show.
7. **Client:** the four pages above.
8. **Docs:** README (description, features, stack, architecture diagram, setup, run, screenshots, Code0 usage, known limitations).

## Known limitations (to state honestly in the README)

- No authentication; it's a single-team demo.
- Dependencies are entered by hand, not discovered from traffic or code.
- Blast radius assumes a critical dependency failing means the caller fails; real systems have retries and fallbacks.
