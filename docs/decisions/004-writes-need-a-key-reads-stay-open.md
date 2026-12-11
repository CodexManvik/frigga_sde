# 004. Changes can require a key; reads stay open

**Status:** accepted

## Context

The catalog is read most during incidents, by whoever is on call, so reads shouldn't need a login. Changes to the map change every blast radius, so they should be controlled. A full user system was out of scope.

## Decision

When `API_KEY` is set, `POST`, `PATCH` and `DELETE` need a matching `x-api-key` header, compared in constant time. Reads are never gated. The browser never sees the key: the client's dev and preview server proxies `/api` and adds the header on the server side, so the key isn't compiled into the JavaScript bundle. Changes are also rate-limited per client IP (`WRITE_RATE_LIMIT`, 120 a minute by default). Every response carries `helmet` security headers and an `X-Request-Id` that matches the server log line.

## Consequences

- One shared key gives no per-person identity. The next steps are SSO (OIDC) for people, scoped tokens for automation such as trace ingestion, and an audit log of who changed what.
- The key is off by default, so the demo works without setup.
- **The proxy writes on behalf of every UI user.** The key keeps scripts and direct callers out; it does not stop someone who can open the UI. Exposing the UI beyond a trusted network needs real sign-in first.
- The rate limit runs before the key check, so wrong-key guesses are limited too. The API trusts `X-Forwarded-For` only from private-network hops (`TRUST_PROXY`), which is how it sees the real client behind the proxy. A caller on that private network could still set the header itself.
