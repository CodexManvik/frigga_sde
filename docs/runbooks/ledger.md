# Runbook: Ledger DB

> Demo runbook for the ServiceMap seed data. The service is fictional; the structure is what a real runbook should have.

**Owner team:** payments  
**Dependencies:** none (datastore)

## When this alert fires

Replication lag above 30 s, or write latency p95 above 200 ms.

## First checks

1. Check the primary for long-running transactions and lock waits.
2. Check the disk usage on the primary.

## Mitigation

- Kill long-running reporting queries on the primary.
- Fail over to the replica only with the payments on-call present: it pauses payments for about 60 s.

## Escalation

Page the owner team's on-call (listed on the service page in ServiceMap). If customers are affected for more than 15 minutes, open an incident channel.
