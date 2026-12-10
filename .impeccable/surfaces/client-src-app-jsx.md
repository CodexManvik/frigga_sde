---
version: 1
slug: "client-src-app-jsx"
primary_target: "client/src/App.jsx"
related_targets: []
---

# ServiceMap client (all four pages)

Scope: the React client: Map (graph + blast radius, the home page), Services (catalog), Service detail, Readiness. Visitor mode: **Operate**. Code-led build (no image generation).

Audience and job: an on-call engineer mid-incident needs "what else breaks, who owns it, where is the runbook" in seconds; a platform lead runs calm weekly readiness reviews. Evaluators are DevOps hiring reviewers watching a 90-second demo.

Constraints: standard web controls only (buttons, tabs, inputs, selects, sortable tables, a slider, a toggle). WCAG 2.2 AA, colour never the only signal, keyboard-selectable graph nodes, reduced motion respected. No Frigga branding. API errors shown as sentences.

## Direction contract

THESIS: A failure is triaged, not just highlighted. Clicking a service tags every affected service like a casualty tag (immediate, delayed, minor) and lists them as a triage board of who to call. This refuses the category default: a grey dashboard with a red glow on the clicked node.

OWN-WORLD: Deep ink-slate ground for night use. A manila card-stock rail is the shell. Triage strips (immediate red, delayed amber, minor green, expectant black for deprecated) are the only saturated colour. Perforated tear lines and stamped condensed numerals mark tags. All neutrals come from one nine-step ink ramp.

STORY: The engineer sees the whole map, clicks the failing service, and immediately reads the affected set ranked by hops, each with owner, on-call and runbook. They narrow it with depth and critical-only and open a runbook. The lead switches to Readiness and fixes failing tier-1 services.

FIRST VIEWPORT: Left, a manila rail (220px) with Map / Services / Readiness and the product name. Top bar: search and "Add service". Centre, the dependency map fills the work area. Right, a 360px triage panel: an empty state inviting a click, then the triage list. Depth slider and critical-only toggle sit at the panel's head. The primary action is clicking a node.

FORM: Triage-tag world (emergency triage cards), candidate 3 of 7 on my ordered list; seed:bf187437ca3cdad9.

SIGNATURE INTERACTION: Selecting a node marks it with a black perforated "failed" tag. Affected nodes get a left tear-strip coloured by hops (1 = immediate red, 2 = delayed amber, 3+ = minor green) carrying the hop number in stamped condensed numerals. Unaffected nodes and edges fade to 30%, and affected edges thicken. One orchestrated ripple: strips tear in outward by hop, 80ms per hop. With reduced motion they appear instantly.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Raises from the dealt challengers (all declined)

- Raise from the darkroom exposure record (declined: reads as photography, not operations): every neutral snaps to one fixed nine-step ink ramp, with no ad-hoc greys.
- Raise from airport yellow wayfinding (declined: wayfinding grammar fights a working map): one message per line in every panel, and the triage panel sets the hop count at monumental scale (about 40px condensed numerals) so it reads at a glance.
- Raise from the pocket airline timetable (declined: its single-size rule and rake would hurt scanability): tables keep strict column rhythm with tabular numerals, and rank is carried mainly by weight and case rather than many sizes.
- Also declined: the boxed-software manual (wrong era and tone for incident work), the Crouwel grid specimen (a poster grammar, not a tool) and the character goods catalog (wrong audience).

## Build notes for the implementing agent

Tokens (CSS custom properties; the only colours allowed):
- Ink ramp: ink-950 #0F1A22, ink-900 #15232D, ink-800 #1C2E3A, ink-700 #274050, ink-600 #3A5566, ink-500 #557083, ink-400 #7A93A4, ink-300 #A9BCC8, ink-100 #E3EAEF.
- Manila (shell rail and tag stock): manila-300 #E8D7A6, manila-500 #CDB26E, manila-ink #3B2F14 (text on manila).
- Triage: immediate #D7263D, delayed #F2A541, minor #3FA46A, expectant #0B0F12 with a white #F5F7F8 label. Use them only for impact, failure and readiness state, never for decoration.
- Focus ring: 2px manila-300 with a 2px ink-950 offset.

Type:
- UI text: "Atkinson Hyperlegible" 400/700 (Google Fonts), base 15px/1.5.
- Tag numerals, hop counts and tier badges: "Barlow Condensed" 600, tabular numerals.
- Slugs and URLs only: "JetBrains Mono" 13px.
- Sentence case everywhere; no all-caps eyebrow labels.

Components:
- Tables: sortable headers and tabular numerals.
- Tier badge: a small tag shape with a punched hole, numerals 1/2/3.
- Readiness score: a bar of six segments, one per rule; failed rules are amber with their names listed.
- Toasts for API outcomes. The cycle error shows the path as `checkout → payments → ledger → checkout`, with a "Remove an edge in this loop" hint.
- Empty states say what to do: "Click a service on the map to see what it takes down with it."
- Graph: @xyflow/react with a left-to-right auto layout (dagre) and custom nodes showing name, tier tag and owner team. Nodes are keyboard-focusable, and Enter selects.
