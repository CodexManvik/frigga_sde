# Product

<!-- impeccable:product-schema 1 -->

> Inferred from the brief and docs/SPEC.md; the owner said to decide rather than be interviewed. Items marked *(inferred)* are assumptions, not confirmed facts.

## Platform

web

## Stack

MongoDB, Express, React (Vite), Node. Required by the assignment. Graph view uses `@xyflow/react`.

## Users

- **Primary *(inferred)*: the on-call engineer (SRE / backend dev) during an incident.** A service is failing. They need to know, in seconds, what else breaks, who owns each affected service, and where the runbook is. Often a stressed, late-night, single-monitor situation.
- **Secondary *(inferred)*: the platform lead running a readiness review.** Weekly, calm, desk work: which tier-1 services lack a runbook, an on-call contact or a repo, and which production services still lean on deprecated ones.
- **Evaluators:** Frigga Cloud's hiring reviewers (a DevOps company) will judge the repository, a demo video and screenshots. They know this domain well.

## Product Purpose

ServiceMap is a catalog of an organisation's services that answers three questions: who owns this, what depends on what, and what breaks if this goes down. It also scores each service against readiness rules. Success means an on-call engineer gets from "payments is down" to "these 3 services are affected, here are their owners and runbooks" without asking anyone.

## Positioning

Ownership, dependencies and blast radius live in one place, and the blast radius is computed from typed, criticality-aware dependency edges. A non-critical dependency stops the spread. Cycles are refused at write time, with the exact loop shown, so the graph stays trustworthy.

## Operating Context

- Used beside incident tooling (alerts, chat, status pages) and code hosts. ServiceMap links out to repos and runbooks; it does not replace them.
- Dependencies are entered by hand (no traffic discovery). Single team, no authentication (demo scope).
- Demo data *(inferred)*: a fictional e-commerce platform of about 15 services (gateway, auth, checkout, payments, ledger, inventory, search, catalog, notifications and others), including one deprecated service and a few deliberate readiness failures.

## Capabilities and Constraints

- Services: slug, name, description, tier 1–3 (1 = most critical), owner team, on-call, repo URL, runbook URL, lifecycle (experimental / production / deprecated), tags.
- Dependencies: from → to, type (sync / async / datastore), critical flag. A duplicate edge returns 409; a cycle returns 409 with the cycle path.
- Blast radius: affected services with hop counts, depth limit 1–10, critical-only mode.
- Readiness: six rules (owner, tier-1 runbook, tier-1 on-call, repo, no deprecated dependencies for production, no critical tier-1→tier-3 dependency) with a score per service.
- Deleting a service that others depend on is refused with the list of dependents, unless forced.
- Errors from the API arrive as `{ error: { code, message, details[] } }` and must be shown as readable sentences, never raw JSON.

## Brand Commitments

None. This is an independent take-home: do not use Frigga's name, logo or product branding in the app.

## Evidence on Hand

Only the seeded demo data. No real customers, metrics or testimonials exist; do not invent any.

## Product Principles

1. **Answer first.** Every screen leads with the answer to its question (who is affected, who owns it, what is failing), not with chrome.
2. **Calm under stress.** The incident path is quiet, legible and fast. Colour is reserved for impact and failure.
3. **Show the proof.** Hop counts, the cycle path and failing rule names are shown explicitly, so the user can trust what the tool says.
4. **Refuse clearly.** When the API refuses something (cycle, duplicate, dependents), say what happened and what to do next.

## Accessibility & Inclusion

WCAG 2.2 AA. Status is never conveyed by colour alone (hop counts, labels and icons accompany red/amber). Keyboard access to the graph: nodes can be focused and selected. Reduced-motion is respected.
