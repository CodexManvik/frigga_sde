# Runbook: Checkout

> Demo runbook for the ServiceMap seed data. The service is fictional; the structure is what a real runbook should have.

**Owner team:** commerce  
**Dependencies:** payments, inventory, auth, legacy-coupons

## When this alert fires

Checkout conversion drops by 30% against the same hour last week, or checkout 5xx above 1%.

## First checks

1. In ServiceMap, open Checkout and check its four dependencies: payments, inventory, auth and legacy-coupons.
2. legacy-coupons is deprecated and a known weak point: check it first.

## Mitigation

- Turn on the coupons-bypass flag, so orders go through at full price instead of failing.
- If payments is the cause, follow the Payments API runbook. Checkout cannot work around it.

## Escalation

Page the owner team's on-call (listed on the service page in ServiceMap). If customers are affected for more than 15 minutes, open an incident channel.
