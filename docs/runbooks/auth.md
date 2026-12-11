# Runbook: Auth

> Demo runbook for the ServiceMap seed data. The service is fictional; the structure is what a real runbook should have.

**Owner team:** identity  
**Dependencies:** none (leaf service)

## When this alert fires

Login success rate below 95%, or token validation errors climbing.

## First checks

1. Check the signing key rotation log: an expired key fails every token at once.
2. Check the session store connection count.

## Mitigation

- Restore the previous signing key if a rotation just happened.
- Scale auth horizontally. It is stateless apart from the session store.

## Escalation

Page the owner team's on-call (listed on the service page in ServiceMap). If customers are affected for more than 15 minutes, open an incident channel.
