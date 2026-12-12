# ServiceMap

[![CI](https://github.com/CodexManvik/servicemap/actions/workflows/ci.yml/badge.svg)](https://github.com/CodexManvik/servicemap/actions/workflows/ci.yml)

**When a service goes down, ServiceMap shows what goes down with it, who owns each piece, and where the runbook is.**

It's a service catalog for teams that run microservices, drawn as a metro map. Services are stations and dependencies are track. Click a station to mark it disrupted, and the disruption runs down the line, hop by hop, to every service that depends on it.

![The disruption sweep: Payments API fails and the red line reaches checkout and orders, then the storefronts, then the gateway](docs/screenshots/disruption-sweep.gif)

Built with MongoDB, Express, React and Node (MERN) for the Frigga Cloud Labs SDE intern assignment.

## At a glance

| Requirement | Where it is met |
|---|---|
| MERN application | MongoDB + Mongoose 9, Express 5, React 19 + Vite, Node 20.19+ ([server/](server), [client/](client)) |
| Runs from the README | `docker compose up --build`, or four npm commands ([Run it](#run-it)) |
| Code0 activities, and what was independently verified | [Five Code0 activities](#five-code0-activities), each with its commit, what was wrong, and how it was checked |
| Tested | 88 server tests (93% line coverage) and 7 client tests; lint, tests and a `docker compose` smoke test run in [CI](.github/workflows/ci.yml) on every push |
| Correct under concurrency | Graph writes take a lease in MongoDB, so two API instances can't store a cycle ([ADR 001](docs/decisions/001-graph-writes-take-a-lease.md), [test](server/tests/graphLock.test.js)) |
| Documented API | OpenAPI 3.1 generated from the validation schemas ([docs/openapi.json](docs/openapi.json), served at `/api/openapi.json`); a test fails if a route is undocumented |
| Design decisions | [docs/decisions/](docs/decisions) (4 ADRs), [docs/SPEC.md](docs/SPEC.md) |

---

## Why this exists

At 2 a.m. the payments service starts failing. The on-call engineer needs to know three things: what else is about to break, who owns it, and what to do. That knowledge usually lives in a few senior engineers' heads.

ServiceMap writes it down and computes the answer:

| Question | Where ServiceMap answers it |
|---|---|
| What breaks if X goes down? | **Map:** blast radius, ranked by hops, with a depth limit and a "critical dependencies only" filter |
| Who owns it, and who's on call? | **Disruption panel and service page:** owner team, on-call, runbook and repo for every affected service |
| What depends on what? | **Map and service page:** typed dependencies (sync, async, datastore), each critical or not |
| Which critical services aren't ready for an incident? | **Readiness:** six rules scored per service, worst first |
| Is the map still true? | **Readiness → Map against traffic:** observed calls the map is missing, and declared dependencies with no traffic |

The same category of tool is sold as Backstage, OpsLevel and Cortex. ServiceMap's angle is a blast radius that knows which links matter: mark a dependency non-critical and the failure stops spreading there.

## Features

- **Blast radius.** Breadth-first search over reversed edges gives each affected service its *shortest* hop distance. You can cap the depth (1–10) and follow only critical links.
- **Cycles can't be stored.** Adding a dependency that would close a loop is refused with `409 CYCLE_DETECTED`, and the UI draws the loop so you can see which edge to remove.
- **Safe delete.** A service that others depend on can't be deleted unless you force it, and the dialog lists who would break.
- **Readiness scorecards.** Six rules: has a description, has a repo, tier-1 services have a runbook and an on-call contact, production services don't depend on deprecated ones, and tier-1 services have no critical dependency on a tier-3 service. The Readiness page sorts services worst first.
- **Drift detection.** Send spans (OpenTelemetry-shaped) to `POST /api/traces`. ServiceMap compares the calls it sees with the map, and lists the calls the map is missing (which a blast radius would miss) and the dependencies nobody calls any more. One click puts a missing call on the map, through the usual cycle check. See [ADR 003](docs/decisions/003-drift-from-traces.md).
- **Drag to connect.** Drag from a station's side dot onto another station to add a dependency. It goes through the same cycle check.
- **Safe to run shared.** Graph writes take a lease across instances. An optional write key is added by the client's proxy, so it never reaches the browser; it gates direct API access, while anyone who can open the UI can still make changes (see [ADR 004](docs/decisions/004-writes-need-a-key-reads-stay-open.md)). Changes are rate-limited per client address, including attempts with a wrong key, responses carry security headers, request ids tie errors to log lines, and the server shuts down gracefully and sweeps orphaned edges at startup.
- **Accessible.** You can tab to any station and press Enter to select it, and Escape clears the selection. Under `prefers-reduced-motion`, the sweep shows its end state at once. Colour is never the only signal: affected stations also show their hop number.

| Map | Readiness | Service detail |
|---|---|---|
| ![Map](docs/screenshots/map.png) | ![Readiness](docs/screenshots/readiness.png) | ![Service detail](docs/screenshots/service-detail.png) |

![Map against traffic: two calls the map is missing, one dependency with no traffic](docs/screenshots/drift.png)

## Run it

### Option A: Docker (one command)

```bash
docker compose up --build
```

Open <http://localhost:5173>. This starts MongoDB 7 and the API, loads the demo platform (15 services, 20 dependencies and sample traffic) on first start only, keeps the data in a volume across restarts, and serves the client. To require a key for changes, run `API_KEY=some-secret docker compose up --build`.

### Option B: local

You need **Node 20.19+** (Mongoose 9 and Vite 8 require it) and **MongoDB 7+** running on `127.0.0.1:27017`.

```bash
npm run setup                        # installs root, server and client dependencies
cp server/.env.example server/.env   # optional; the defaults work for a local MongoDB
npm run seed                         # loads the demo platform (replaces existing data)
npm run dev                          # API on :3000, client on :5173
```

Open <http://localhost:5173>. To start the demo over at any time, run `npm run seed` again.

### Tests

```bash
npm test                             # 88 server tests (in-memory MongoDB) + 7 client tests (Vitest)
npm run lint                         # ESLint, server and client
npm run build                        # client production build
```

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs lint, the tests with coverage, and the build on every push and pull request.

## Try this

1. **Map:** click **Payments API**. Checkout and Orders turn red (1 hop), then Mobile BFF and Web storefront (2), then the Edge gateway (3).
2. Tick **Critical dependencies only** and click **Catalog**. Recommendations drops out, because its link to Catalog is dotted (non-critical).
3. Drag the dot on **Ledger DB** onto **Checkout**. The dialog refuses it and draws the loop Ledger DB → Checkout → Payments API → Ledger DB.
4. **Readiness:** "3 of 8 tier-1 services fail at least one rule". Open **Orders**, add a runbook URL, and its rule turns green.
5. **Readiness → Map against traffic:** Orders calls Inventory in production, but the map doesn't have it. Click **Add to map**, then go back to the map and disrupt **Inventory**. Orders is now in its blast radius.

## Architecture

```
client/  React + Vite
  pages/        Map, Services, ServiceDetail, Readiness
  components/   StationNode, RailEdge (React Flow), DisruptionPanel, dialogs, forms
  api.js        one fetch wrapper; every error becomes an ApiError with code + details

server/  Express 5 + Mongoose 9 + Zod 4
  helmet ─▶ request id ─▶ write key ─▶ rate limit ─▶ routes/
  routes/ ─▶ validate (Zod) ─▶ controllers/ ─▶ services/ ─▶ models/
                                                  │
                                                  ├─▶ graphLock   lease shared by all instances
                                                  ├─▶ graph/      pure: cycle check, blast radius
                                                  ├─▶ readiness/  pure: rules, scorecards
                                                  └─▶ drift/      pure: spans → calls, map vs traffic
```

- **The layering is strict.** Routes never touch models, and controllers hold no business logic. The graph, readiness and drift code is plain functions with no database access, so it's unit tested without Mongo.
- **Every request is validated before it reaches a controller**, with strict Zod schemas. Unknown fields and misspelt filters are rejected, not ignored.
- **One error shape**, from one error middleware, with no stack traces in responses:
  ```json
  { "error": { "code": "CYCLE_DETECTED", "message": "...", "details": [{ "path": "to", "cycle": ["ledger", "checkout", "payments", "ledger"] }] } }
  ```
  The codes are `VALIDATION_ERROR` 400, `UNAUTHORIZED` 401, `NOT_FOUND` 404, `CONFLICT` 409, `CYCLE_DETECTED` 409, `PAYLOAD_TOO_LARGE` 413, `RATE_LIMITED` 429, `INTERNAL` 500 and `BUSY` 503.

### The two graph algorithms

An edge `A → B` means "A depends on B".

- **Blast radius of X.** If X fails, everything that depends on X fails, and so does everything that depends on *those*. So the search walks edges **backwards**, from X to the services that point at it. It's breadth-first, so the first time a service is reached is its shortest hop count. In a diamond (gateway → web → checkout and gateway → mobile → checkout), the gateway is correctly 2 hops from checkout, not 3. A visited set means a service is never listed twice.
- **Cycle check for a new edge `from → to`.** Adding it creates a cycle only if `from` is already reachable from `to`. A depth-first search from `to` either finds `from`, and the path it took plus the new edge is the loop shown to the user, or it proves the edge is safe.

### API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/services?tier=&ownerTeam=&q=` | List and filter services |
| POST | `/api/services` | Create a service |
| GET | `/api/services/:slug` | A service plus `dependsOn` and `dependedOnBy` |
| PATCH | `/api/services/:slug` | Update fields; `null` clears an optional field |
| DELETE | `/api/services/:slug?force=true` | Delete; `409` if others depend on it, unless forced |
| GET | `/api/services/:slug/blast-radius?depth=&criticalOnly=` | Affected services with hop counts |
| POST | `/api/dependencies` | Add `{ from, to, type, critical }`, with a cycle check |
| DELETE | `/api/dependencies/:id` | Remove a dependency |
| GET | `/api/graph` | All nodes and edges, for the map |
| GET | `/api/services/:slug/scorecard`, `/api/scorecards` | Readiness scores |
| POST | `/api/traces` | Ingest spans; cross-service parent/child pairs become observed calls |
| GET | `/api/drift?windowDays=` | Map against traffic: undeclared calls, dependencies with no traffic |
| GET | `/api/health`, `/api/openapi.json` | Health check, and this API described as OpenAPI 3.1 |

The machine-readable version is [docs/openapi.json](docs/openapi.json). It's generated from the same Zod schemas that validate requests, so it can't drift. The full spec, with every workflow and edge case, is in [docs/SPEC.md](docs/SPEC.md).

## Building it with Code0

**Code0 (CodeZero)** was the main implementation agent for the seven-phase build (phases 1–4 and 7). **Claude Code** built phases 5–6 and all the later work: the graph-write lease, drift detection, OpenAPI generation, security hardening, lint and CI. My job was to direct and verify. The work started from a written spec ([docs/SPEC.md](docs/SPEC.md)) split into phases, each with its own tests as the definition of done. For each phase I reviewed Code0's plan against the spec, approved it, ran it, and verified the result before the next phase started. The plans Code0 executed are committed in [`.code0/tasks/`](.code0/tasks).

| Phase | Built by | How it was verified |
|---|---|---|
| 1. Server skeleton | Code0 | Health and 404 tests; error shape checked by hand |
| 2. Services API | Code0 | Workflow tests, curl probes, `npm audit` |
| 3. Graph algorithms | Code0 | Unit tests, including the diamond, depth-limit and existing-cycle cases |
| 4. Dependency endpoints | Code0 | Workflow tests, plus curl for the 404, 409 and cycle cases |
| 5–6. Readiness rules, seed | Claude Code | Unit tests per rule; the seed test pins the payments blast radius |
| 7. React client | Code0 | Every page in the browser against the seeded API |

### Five Code0 activities

1. **Graph algorithms, Phase 3** ([6eb5af3](https://github.com/CodexManvik/servicemap/commit/6eb5af3)). Code0 wrote `wouldCreateCycle` and `blastRadius` as pure functions with unit tests on the first pass. The review focused on the two properties the product depends on. Blast radius must return the *shortest* hop count when two paths reach the same service (a diamond). The cycle error must return the actual loop, not just "cycle found". Both are pinned by tests. This was Code0's strongest output in the project.

2. **React client, Phase 7** ([6cad14a](https://github.com/CodexManvik/servicemap/commit/6cad14a)). Code0 built all four pages from the design brief and the build passed. Checking it in a browser found two real bugs. The map rendered **near-black** on a dark-mode machine, and the graph was **cropped** at both edges. The root cause: npm resolved `@xyflow/react` to v13, but the code used v12 APIs. In v13 `colorMode` became `forceColorMode`, the default follows the OS theme, and `fitView` padding is now in pixels. That was confirmed against the v13 changelog and fixed. Takeaway: a passing build doesn't verify a UI. Pin the major version, and look at it.

3. **Services API, Phase 2** ([72e652f](https://github.com/CodexManvik/servicemap/commit/72e652f)). The Mongoose 9 and Zod 4 upgrade was correct, and the tests and production audit passed. But the approved `npm install` ran in the repo root instead of `server/`, which left a stray `package.json` and `node_modules`. It was caught in review and removed. Approved commands should carry their working directory.

4. **Dependency endpoints, Phase 4** ([30df163](https://github.com/CodexManvik/servicemap/commit/30df163) to [feb9258](https://github.com/CodexManvik/servicemap/commit/feb9258)). The 409, force-delete and cycle behaviour was correct and re-checked with curl. Code0's automatic per-task commits were **off by one**: each commit already held the next task's files. The code was right but the history was misleading, so agent commits get a diff review rather than trust in the commit message.

5. **Plan, approve, run.** Every phase went through Code0's plan gate. Plans were checked against the spec before approval, which kept each phase's scope tight (for example, "no server changes" for the client phase). After Phase 7, Code0 left its dev server running and serving a stale build. That's a reminder to verify against a fresh run.

These went back to the Code0 team as product findings, with reproduction steps and suggested fixes.

## Limits, and what was done about them

| Limit | What's in place now | What would come next |
|---|---|---|
| Graph writes are check-then-act | A MongoDB lease serialises dependency adds and service deletes across every API instance (removing a single edge can't create a cycle, so it skips the lease), works on standalone MongoDB, recovers from a crashed holder, renews itself while a slow write runs (and fails with 503 `LEASE_LOST` rather than succeed on a lost lease), and is tested with the in-process queue bypassed ([ADR 001](docs/decisions/001-graph-writes-take-a-lease.md)) | On a replica set, transactions with write-conflict retry, which also removes the small window after a lost lease |
| Force delete is two writes | It holds the lease, deletes edges before the service (so a crash leaves a retryable delete, never edges to nowhere), and an orphan sweep runs at startup | One transaction on a replica set |
| One shared key, no user identity | Writes can require `x-api-key`, added server-side by the client proxy; reads stay open; changes are rate-limited ([ADR 004](docs/decisions/004-writes-need-a-key-reads-stay-open.md)) | SSO for people, scoped tokens for automation, an audit log |
| The map is entered by hand | Drift detection against trace data, with one-click fixes ([ADR 003](docs/decisions/003-drift-from-traces.md)); and [callmap](https://github.com/CodexManvik/callmap), a companion tool that finds the edges in a repo's code and deployment config and pushes them into this catalog through the API (16 of 16 on Online Boutique, on the repo it was tuned on; its first run on an unseen repo found 1 of 7) | Pair spans across batches by `traceId`, and ingest straight from an OpenTelemetry collector |
| Readiness rules were mirrored in the client | Removed: the scorecard API returns every rule's status, so rules live only on the server | — |

## Repository map

```
client/              React app (see client/README.md)
server/              Express API, tests, seed script
docs/SPEC.md         the specification the phases were built from
docs/decisions/      architecture decision records
docs/openapi.json    generated API description (npm --prefix server run openapi)
docs/runbooks/       demo runbooks the seed links to
docs/demo-services/  stand-in repo pages for the fictional services
.code0/tasks/        Code0 plans, as executed
docker-compose.yml
```
