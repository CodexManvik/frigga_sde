# Checkout (`checkout`)

> Stand-in repository page for a fictional service in the ServiceMap demo data. A real catalog entry would link to the service's own repository.

Cart to order: prices, coupons and payment.

| | |
|---|---|
| Owner team | commerce |
| Tier | 1 |
| Lifecycle | production |
| On-call | Riya Menon |
| Runbook | [Runbook](../../runbooks/checkout.md) |

## Depends on

- Payments API (`payments`, sync)
- Inventory (`inventory`, sync)
- Auth (`auth`, sync)
- Legacy coupons (`legacy-coupons`, sync)

## Depended on by

- Web storefront (`web-storefront`)
- Mobile BFF (`mobile-bff`)
