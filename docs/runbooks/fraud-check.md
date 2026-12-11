# Runbook: Fraud check

> Demo runbook for the ServiceMap seed data. The service is fictional; the structure is what a real runbook should have.

**Owner team:** risk  
**Dependencies:** none. Note: this service has no on-call contact yet, which ServiceMap flags on the Readiness page.

## When this alert fires

Scoring latency p95 above 300 ms, or error rate above 1%.

## First checks

1. Check the model server queue depth.
2. Check whether a new model version went out today.

## Mitigation

- Roll back to the previous model version.
- Fail open for low-risk payments (payments has a flag for this).

## Escalation

Page the owner team's on-call (listed on the service page in ServiceMap). If customers are affected for more than 15 minutes, open an incident channel.
