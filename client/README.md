# ServiceMap client

React + Vite web client for ServiceMap. It draws the service catalog as a metro map: services are stations, dependencies are track, and a failure is a disruption that runs down the line to every station it reaches.

## Pages

| Route | Page |
|---|---|
| `/` | **Map.** The whole network, laid out left to right (consumers left, providers right). Click a station, or tab to it and press Enter, to see its blast radius in hop order. Escape clears the selection. |
| `/services` | **Services.** A sortable catalog with tier, team and text filters, and a "New service" form. |
| `/services/:slug` | **Service detail.** Strip map of dependents and dependencies, details and edit, add or remove dependencies, scorecard, delete. |
| `/readiness` | **Readiness.** Every scorecard, worst first, with a summary of tier-1 failures. |

## Run it

You need Node 20.19+ and a MongoDB the server can reach (default `mongodb://127.0.0.1:27017/servicemap`, set `MONGODB_URI` in `server/.env` to change it). Run everything from the repository root:

```sh
npm --prefix server install
npm --prefix server run seed     # replaces all services and dependencies with the 15-service demo
npm --prefix server start        # API on http://localhost:3000

npm --prefix client install
npm --prefix client run dev      # client on http://localhost:5173
```

Open http://localhost:5173. The Vite dev server proxies `/api` to `http://localhost:3000`, so the API needs no CORS setup.

Production build:

```sh
npm --prefix client run build    # output in client/dist
npm --prefix client run preview  # serves the build, with the same /api proxy
```

If the API is not running, the client says so in a message rather than failing silently.

## How it is put together

- `src/api.js`: the only code that calls the API. A non-2xx response throws an `ApiError` carrying the API's `code`, `message` and `details`; components show those as sentences, never raw JSON.
- `src/components/`: `Shell` (rail and top bar), `StationNode`, `RailEdge`, `Legend`, `DisruptionPanel`, `StripMap` (also draws a refused cycle as a loop), `ReadinessBar`, `Toasts`, `ServiceForm`, `ConfirmDelete`, plus `Dialog` and small shared `Glyphs`.
- `src/pages/`: one file per route.
- `src/styles/tokens.css`: the only colours, fonts and sizes the app uses, taken from the design brief (`.impeccable/surfaces/client-src-app-jsx.md`).
- Map layout uses `@dagrejs/dagre`; the map itself is `@xyflow/react`.

Accessibility: stations are keyboard-focusable, status never relies on colour alone (hop numbers, words and glyphs go with red, green and amber), and with `prefers-reduced-motion` the disruption sweep and skeleton pulse are switched off.

## Known limitations

- **Readiness rules are mirrored in the client.** `/api/scorecards` returns only the failed rules and counts, so `src/lib/rules.js` repeats which of the six rules apply to a service (by tier and lifecycle) to draw pass / fail / not-applicable segments. If a rule changes in `server/src/readiness/rules.js`, change it here too.
- **The edit form cannot clear a field.** It sends only changed fields, and leaves out empty optional ones because the API rejects an empty URL. You can add or change a runbook, on-call or repo link, but not remove one from the UI.
- **Fonts** (Overpass, JetBrains Mono) load from Google Fonts. Offline, the app falls back to system fonts.
- No automated client tests; the server has the test suite.
