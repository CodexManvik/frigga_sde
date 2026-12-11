# Web storefront (`web-storefront`)

> Stand-in repository page for a fictional service in the ServiceMap demo data. A real catalog entry would link to the service's own repository.

Server-rendered shop front.

| | |
|---|---|
| Owner team | web |
| Tier | 1 |
| Lifecycle | production |
| On-call | Sam Ortiz |
| Runbook | [Runbook](../../runbooks/web-storefront.md) |

## Depends on

- Checkout (`checkout`, sync)
- Search (`search`, sync)
- Recommendations (`recommendations`, sync, non-critical)

## Depended on by

- Edge gateway (`gateway`)
