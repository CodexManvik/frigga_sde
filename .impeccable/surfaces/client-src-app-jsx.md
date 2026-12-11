---
version: 1
slug: "client-src-app-jsx"
primary_target: "client/src/App.jsx"
related_targets: []
---

# ServiceMap client (all four pages)

Scope: the React client: Map (graph + blast radius, the home page), Services (catalog), Service detail, Readiness. Visitor mode: **Operate**. Code-led build (no image generation).

Audience and job: an on-call engineer mid-incident needs "what else breaks, who owns it, where is the runbook" in seconds; a platform lead runs calm weekly readiness reviews. Evaluators are DevOps hiring reviewers watching a 90-second demo.

Constraints: standard web controls only (buttons, tabs, inputs, selects, sortable tables, a slider, a checkbox). WCAG 2.2 AA, colour never the only signal, keyboard-selectable graph nodes, reduced motion respected. No Frigga branding. API errors shown as sentences.

## Direction contract

THESIS: The service graph is a metro map. Services are stations, dependencies are track, and a failure is a disruption that runs along the line to every station it reaches. This refuses the category default: boxes on a dotted canvas with a red outline on the clicked node.

OWN-WORLD: A near-white ground (#F7F8FA) and a dark navy shell rail (#1B2430). Each owner team is a line colour, used on station rings and catalog chips. Track is drawn orthogonal with rounded joins. Disruption red (#E5243B) is the only alarm colour and appears only on disrupted track and stations. Type is Overpass, a road-signage face.

STORY: The engineer sees the whole network, clicks the failing station and watches the disruption run down the line. The panel reads like a station list of affected stops in hop order, each with owner, on-call and runbook. They narrow it with depth and critical-only. The lead uses Readiness to find tier-1 stations missing a runbook or on-call contact.

FIRST VIEWPORT: Left, a 72px navy icon rail (Map / Services / Readiness) with the roundel mark. Top bar: product name, a pill search box and an "Add service" pill button. Centre, the network map fills the work area. Right, a 360px disruption panel: an empty state ("Click a station to see what it takes down"), then a vertical red line with the stops. Depth slider and critical-only checkbox sit under the panel title. The primary action is clicking a station.

FORM: Metro / transit network diagram, the owner's choice from four previews (A triage, B wayfinding, C transit, D standard). Rolled seed for this round: seed:bf187437ca3cdad9; the user chose a grounded card over the assigned one.

SIGNATURE INTERACTION: Selecting a station turns it into a navy dot inside a red ring, labelled "Disrupted". Affected stations become filled red discs carrying their hop number. Affected track turns red and thicker (6px to 8px). Everything else greys to 40%. Non-critical track is dotted, which visibly shows where the disruption stops. One orchestrated sweep: the red runs outward hop by hop (stroke-dashoffset, 120ms per hop). With reduced motion it appears instantly. Tier-1 services are drawn as interchange stations (a double ring), which makes criticality readable at a glance.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Build notes for the implementing agent

Colour tokens (CSS custom properties; the only colours allowed):
- Neutrals: ground #F7F8FA, surface #FFFFFF, line-200 #DDE1E6, line-300 #C4CAD2, muted #5C6670, ink #1B2430, rail-hover #2C3846.
- Disruption red #E5243B (alarm only). Link blue #0077C8. Readiness pass green #1E8E3E, warn amber #E08A00.
- Team line colours, assigned by a stable hash of the team name, from this palette: #6B4FA0, #0077C8, #00A19A, #8A9A5B, #E5007D, #A0522D, #F08A00, #5C6670, #2E7D32.

Type:
- Overpass (Google Fonts) 400/600/800 for all UI, base 15px/1.45.
- Hop numbers inside red discs use 800 weight.
- JetBrains Mono 13px only for slugs and URLs.
- Sentence case everywhere; no all-caps labels.

Map (@xyflow/react):
- Dagre left-to-right layout, with consumers on the left and providers on the right.
- Custom station node: a ring in the team colour, a name in 800 weight and the team name below it.
- Smoothstep edges at 6px. Grey (#D5DAE0) normally, red at 8px when affected. Non-critical edges are dotted.
- Nodes are focusable; Enter or Space selects a station and Escape clears it.
- A legend chip at the bottom left explains: interchange = tier 1, dotted = non-critical, red disc = affected (number = hops).

Pages:
- **Services:** a sortable table with a team line chip, a tier shown as station glyph (interchange for tier 1), lifecycle, readiness score and a filter bar.
- **Service detail:** a horizontal strip map. Dependents are stops on the left, this service is the centre station, and dependencies are stops on the right. Below it sit the owner, on-call, repo and runbook, plus the readiness checklist.
- **Readiness:** each service gets a row of six segments, one per rule, green for pass and amber for fail. Failed rule names are listed in words. A summary row at the top shows how many tier-1 services fail.

Errors and states:
- A cycle error is drawn as a loop of stations: `checkout → payments → ledger → checkout`, with the hint "Remove one dependency in this loop".
- Deleting a service that has dependents shows them as a list of stops, with a "Delete anyway" option.
- Toasts report API outcomes. Loading uses skeleton stations, not spinners.
