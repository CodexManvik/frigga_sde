# ServiceMap

**When a service goes down, ServiceMap shows what goes down with it, who owns each piece, and where the runbook is.**

It's a service catalog for teams that run microservices, drawn as a metro map. Services are stations and dependencies are track. Click a station to mark it disrupted, and the disruption runs down the line, hop by hop, to every service that depends on it.

![The disruption sweep: Payments API fails and the red line reaches checkout and orders, then the storefronts, then the gateway](docs/screenshots/disruption-sweep.gif)

Built with MongoDB, Express, React and Node (MERN) for the Frigga Cloud Labs SDE intern assignment.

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

The same category of tool is sold as Backstage, OpsLevel and Cortex. ServiceMap's angle is a blast radius that knows which links matter: mark a dependency non-critical and the failure stops spreading there.

## Features

- **Blast radius.** Breadth-first search over reversed edges gives each affected service its *shortest* hop distance. You can cap the depth (1–10) and follow only critical links.
- **Cycles can't be stored.** Adding a dependency that would close a loop is refused with `409 CYCLE_DETECTED`, and the UI draws the loop so you can see which edge to remove.
- **Safe delete.** A service that others depend on can't be deleted unless you force it, and the dialog lists who would break.
- **Readiness scorecards.** Six rules: has a description, has a repo, tier-1 services have a runbook and an on-call contact, production services don't depend on deprecated ones, and tier-1 services have no critical dependency on a tier-3 service. The Readiness page sorts services worst first.
- **Drag to connect.** Drag from a station's side dot onto another station to add a dependency. It goes through the same cycle check.
- **Accessible.** You can tab to any station and press Enter to select it, and Escape clears the selection. Under `prefers-reduced-motion`, the sweep shows its end state at once. Colour is never the only signal: affected stations also show their hop number.

| Map | Readiness | Service detail |
|---|---|---|
| ![Map](docs/screenshots/map.png) | ![Readiness](docs/screenshots/readiness.png) | ![Service detail](docs/screenshots/service-detail.png) |

## Run it

### Option A: Docker (one command)

```bash
docker compose up --build
```

Open <http://localhost:5173>. This starts MongoDB 7 and the API, loads the demo platform (15 services, 20 dependencies), and serves the client.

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
npm test                             # 59 server tests; they start their own in-memory MongoDB
npm run build                        # client production build
```

CI (`.github/workflows/ci.yml`) runs both on every push and pull request.

## Try this

1. **Map:** click **Payments API**. Checkout and Orders turn red (1 hop), then Mobile BFF and Web storefront (2), then the Edge gateway (3).
2. Tick **Critical dependencies only** and click **Catalog**. Recommendations drops out, because its link to Catalog is dotted (non-critical).
3. Drag the dot on **Ledger DB** onto **Checkout**. The dialog refuses it and draws the loop Ledger DB → Checkout → Payments API → Ledger DB.
4. **Readiness:** "3 of 8 tier-1 services fail at least one rule". Open **Orders**, add a runbook URL, and its rule turns green.

## Architecture

```
client/  React + Vite
  pages/        Map, Services, ServiceDetail, Readiness
  components/   StationNode, RailEdge (React Flow), DisruptionPanel, dialogs, forms
  api.js        one fetch wrapper; every error becomes an ApiError with code + details

server/  Express 5 + Mongoose 9 + Zod 4
  routes/ ─▶ validate (Zod) ─▶ controllers/ ─▶ services/ ─▶ models/
                                                  │
                                                  ├─▶ graph/      pure functions: cycle check, blast radius
                                                  └─▶ readiness/  pure functions: rules, scorecards
```

- **The layering is strict.** Routes never touch models, and controllers hold no business logic. The graph and readiness code is plain functions with no database access, so it's unit tested without Mongo.
- **Every request is validated before it reaches a controller**, with strict Zod schemas. Unknown fields and misspelt filters are rejected, not ignored.
- **One error shape**, from one error middleware, with no stack traces in responses:
  ```json
  { "error": { "code": "CYCLE_DETECTED", "message": "...", "details": [{ "path": "to", "cycle": ["ledger", "checkout", "payments", "ledger"] }] } }
  ```
  The codes are `VALIDATION_ERROR` 400, `NOT_FOUND` 404, `CONFLICT` 409, `CYCLE_DETECTED` 409 and `INTERNAL` 500.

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
| GET | `/api/health` | Health check |

The full spec, with every workflow and edge case, is in [docs/SPEC.md](docs/SPEC.md).

## Building it with Code0

**Code0 (CodeZero)** was the main implementation agent, with **Claude Code** alongside it for planning, the readiness and seed phases, and fixes. My job was to direct and verify. The work started from a written spec ([docs/SPEC.md](docs/SPEC.md)) split into phases, each with its own tests as the definition of done. For each phase I reviewed Code0's plan against the spec, approved it, ran it, and verified the result before the next phase started. The plans Code0 executed are committed in [`.code0/tasks/`](.code0/tasks).

| Phase | Built by | How it was verified |
|---|---|---|
| 1. Server skeleton | Code0 | Health and 404 tests; error shape checked by hand |
| 2. Services API | Code0 | Workflow tests, curl probes, `npm audit` |
| 3. Graph algorithms | Code0 | Unit tests, including the diamond, depth-limit and existing-cycle cases |
| 4. Dependency endpoints | Code0 | Workflow tests, plus curl for the 404, 409 and cycle cases |
| 5–6. Readiness rules, seed | Claude Code | Unit tests per rule; the seed test pins the payments blast radius |
| 7. React client | Code0 | Every page in the browser against the seeded API |

### Five Code0 activities

1. **Graph algorithms, Phase 3** ([0daa7df](https://github.com/CodexManvik/frigga_sde/commit/0daa7df)). Code0 wrote `wouldCreateCycle` and `blastRadius` as pure functions with unit tests on the first pass. The review focused on the two properties the product depends on. Blast radius must return the *shortest* hop count when two paths reach the same service (a diamond). The cycle error must return the actual loop, not just "cycle found". Both are pinned by tests. This was Code0's strongest output in the project.

2. **React client, Phase 7** ([02b4908](https://github.com/CodexManvik/frigga_sde/commit/02b4908)). Code0 built all four pages from the design brief and the build passed. Checking it in a browser found two real bugs. The map rendered **near-black** on a dark-mode machine, and the graph was **cropped** at both edges. The root cause: npm resolved `@xyflow/react` to v13, but the code used v12 APIs. In v13 `colorMode` became `forceColorMode`, the default follows the OS theme, and `fitView` padding is now in pixels. That was confirmed against the v13 changelog and fixed. Takeaway: a passing build doesn't verify a UI. Pin the major version, and look at it.

3. **Services API, Phase 2** ([ac1348a](https://github.com/CodexManvik/frigga_sde/commit/ac1348a)). The Mongoose 9 and Zod 4 upgrade was correct, and the tests and production audit passed. But the approved `npm install` ran in the repo root instead of `server/`, which left a stray `package.json` and `node_modules`. It was caught in review and removed. Approved commands should carry their working directory.

4. **Dependency endpoints, Phase 4** ([041d801](https://github.com/CodexManvik/frigga_sde/commit/041d801) to [54d3ab3](https://github.com/CodexManvik/frigga_sde/commit/54d3ab3)). The 409, force-delete and cycle behaviour was correct and re-checked with curl. Code0's automatic per-task commits were **off by one**: each commit held the previous task's files. The code was right but the history was misleading, so agent commits get a diff review rather than trust in the commit message.

5. **Plan, approve, run.** Every phase went through Code0's plan gate. Plans were checked against the spec before approval, which kept each phase's scope tight (for example, "no server changes" for the client phase). After Phase 7, Code0 left its dev server running and serving a stale build. That's a reminder to verify against a fresh run.

These went back to the Code0 team as product findings, with reproduction steps and suggested fixes.

## Known limitations

- **The cycle check is check-then-insert.** Concurrent adds are serialised inside one API process (there's a test that fires `a → b` and `b → a` together). Several API instances would need a MongoDB transaction on a replica set, or a lock document.
- **Force delete isn't atomic.** It deletes the edges, then the service. A crash in between leaves a service with no edges, which is harmless. The graph loader also ignores edges whose service is gone.
- **No authentication or authorization.** Anyone who can reach the API can edit the catalog.
- **The readiness rule list is mirrored in the client** (`client/src/lib/rules.js`) to draw the pass, fail and n/a segments. The fix is to have the scorecard API return every rule's status.
- **Dependencies are entered by hand**, so the map is only as fresh as its last edit. The natural next step is to infer edges from tracing data (OpenTelemetry) and flag drift between declared and observed dependencies.

## Repository map

```
client/              React app (see client/README.md)
server/              Express API, tests, seed script
docs/SPEC.md         the specification the phases were built from
docs/runbooks/       demo runbooks the seed links to
docs/demo-services/  stand-in repo pages for the fictional services
.code0/tasks/        Code0 plans, as executed
docker-compose.yml
```
