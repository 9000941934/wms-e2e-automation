# CLAUDE.md — WMS E2E Automation

This monorepo contains the WMS end-to-end automation suite: order creation tooling, Playwright E2E tests, and supporting infrastructure.

## Repository Structure

```
wms-e2e-automation/
├── order-integration/   # Java CLI tool (ao.jar) — posts orders to Oracle DB + TIBCO EMS
│   ├── pom.xml
│   ├── src/
│   ├── lib/             # tibjms.jar dependency
│   ├── certs/           # SSL/TLS certs for EMS
│   └── generated/       # Output XML files per order
├── e2e/                 # Playwright E2E test suite
│   ├── tests/           # Spec files
│   ├── pages/           # Page Object Models
│   ├── fixtures/         # Test fixtures
│   ├── assertions/      # Custom assertion modules
│   ├── config/          # Environment/test config
│   └── utils/           # Shared helpers
├── docs/                # Project documentation & knowledge base
│   ├── knowledge/       # Domain knowledge for WMS modules
│   └── TODO.md          # Incremental delivery tracker
├── Logger.ts            # Shared logging utility
├── cookieSeeding.ts     # Cookie seeding helper for auth
└── CLAUDE.md            # This file
```

## Project Knowledge

Detailed domain knowledge lives in the Obsidian vault:
> obsidian://open?vault=second-brain&file=sessions%2Forder-integration-jar-analysis

Also see `docs/knowledge/` for WMS module-specific domain context (assertion strategies, status transitions, UI flows).

## Quick Start

### Order Integration (Java)

```bash
cd order-integration
java -jar ao.jar -e INT.json              # Post orders from ./in.csv to INT
java -jar ao.jar -e APP02.json orders.csv  # Custom CSV against APP02
```

See `order-integration/` internals in the old CLAUDE.md for full CLI options, architecture, and config format.

### E2E Tests (Playwright)

```bash
cd e2e
npm install
npx playwright test                        # Run all tests
npx playwright test --headed               # Headed mode
npx playwright test --debug                # Debug mode
```

## Environments

Available environment configs (JSON files in `order-integration/`):
`APP02`, `App02_OCI`, `APP04`, `APP06`, `APP08`, `APP09`, `App09_OCI`, `APP10`, `App10_OCI`, `INT`, `UAT`, `UAT_OCI`, `STRESS`, `STROCI`

## Order Types

| Type | Shipment Prefix | Template |
|------|----------------|----------|
| CO   | F              | CO.xml   |
| HAF  | FH             | HAF.xml  |
| CDP  | FD             | CDP.xml  |
| TRU  | FO             | TRU.xml  |

## Current Progress

See `docs/TODO.md` for the full incremental delivery tracker. Key status:
- Inc 1–6: Complete (core engine, web UI, DB, EMS, E2E suite)
- Inc 7: WMS Waving module automation — pending (13 units)
- Inc 8–11: Picking, Packing, Shipping, Full pipeline — planned
