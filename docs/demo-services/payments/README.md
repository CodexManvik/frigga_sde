# Payments API (`payments`)

> Stand-in repository page for a fictional service in the ServiceMap demo data. A real catalog entry would link to the service's own repository.

Card and UPI payments through the payment provider.

| | |
|---|---|
| Owner team | payments |
| Tier | 1 |
| Lifecycle | production |
| On-call | Kabir Shah |
| Runbook | [Runbook](../../runbooks/payments.md) |

## Depends on

- Ledger DB (`ledger`, datastore)
- Fraud check (`fraud-check`, sync)

## Depended on by

- Checkout (`checkout`)
- Orders (`orders`)
