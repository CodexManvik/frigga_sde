# Runbook: Edge gateway

> Demo runbook for the ServiceMap seed data. The service is fictional; the structure is what a real runbook should have.

**Owner team:** platform  
**Dependencies:** web-storefront, mobile-bff, auth

## When this alert fires

5xx rate at the edge above 2% for 5 minutes, or p95 latency above 800 ms.

## First checks

1. Check whether the errors come from one upstream: the gateway access log groups 5xx by route.
2. If one upstream is failing, the problem is downstream. Open that service in ServiceMap and follow its runbook.
3. If every route fails, check the TLS certificate expiry and the last config deploy.

## Mitigation

- Roll back the last gateway config deploy.
- If one route is overloading the gateway, turn on rate limiting for that route.

## Escalation

Page the owner team's on-call (listed on the service page in ServiceMap). If customers are affected for more than 15 minutes, open an incident channel.
