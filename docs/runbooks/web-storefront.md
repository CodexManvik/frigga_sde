# Runbook: Web storefront

> Demo runbook for the ServiceMap seed data. The service is fictional; the structure is what a real runbook should have.

**Owner team:** web  
**Dependencies:** checkout, search, recommendations (non-critical)

## When this alert fires

Storefront error rate above 1%, or home page p95 above 1.5 s.

## First checks

1. Check whether checkout or search is failing underneath: both are critical dependencies.
2. Check the last frontend deploy and the CDN cache hit rate.

## Mitigation

- Roll back the last deploy.
- If search is down, the storefront can serve category pages from cache. Turn on the search-fallback flag.

## Escalation

Page the owner team's on-call (listed on the service page in ServiceMap). If customers are affected for more than 15 minutes, open an incident channel.
