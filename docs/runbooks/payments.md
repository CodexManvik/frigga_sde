# Runbook: Payments API

> Demo runbook for the ServiceMap seed data. The service is fictional; the structure is what a real runbook should have.

**Owner team:** payments  
**Dependencies:** ledger, fraud-check. Failing payments takes down checkout and orders, and through them web, mobile and the gateway (3 hops).

## When this alert fires

Payment success rate below 97%, or provider timeouts above 2%.

## First checks

1. Check the payment provider status page and our provider error codes.
2. Check the ledger write latency: payments waits on every ledger write.
3. Check fraud-check latency: it is called synchronously on every payment.

## Mitigation

- If the provider is degraded, switch UPI traffic to the secondary provider.
- If fraud-check is slow, raise its timeout to fail open for orders under the low-risk limit.

## Escalation

Page the owner team's on-call (listed on the service page in ServiceMap). If customers are affected for more than 15 minutes, open an incident channel.
