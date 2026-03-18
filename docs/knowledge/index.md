# WMS Automation Knowledge Base

> **Purpose**: Single source of truth for all WMS Playwright test automation agents.
> Every assertion strategy, UI flow, status transition, and data handoff is documented here.
> Agents must not infer undocumented behavior — flag gaps with `TBD`.

---

## System Landscape

```
┌─────────────────────────────┐         ┌────────────────────────────────────┐
│  Order Integration App      │         │  WMS Web Application (External)    │
│  (Spring Boot — :8080)      │         │                                    │
│                             │  JMS    │  ┌─────────┐   ┌─────────┐        │
│  CSV/Form → XML → Oracle ──┼────────►│  │ Waving  │──►│ Picking │        │
│                             │  TIBCO  │  └─────────┘   └────┬────┘        │
│                             │  EMS    │                      │             │
│                             │         │  ┌─────────┐   ┌────▼────┐        │
│                             │         │  │Shipping │◄──│ Packing │        │
│                             │         │  └─────────┘   └─────────┘        │
└─────────────────────────────┘         └────────────────────────────────────┘
```

- **Order Integration**: Spring Boot app we control — creates orders, generates XML, publishes to JMS
- **WMS Application**: External web app — processes orders through Waving → Picking → Packing → Shipping
- **Integration point**: JMS message on TIBCO EMS topic triggers WMS to pick up orders
- **Playwright tests span both systems** using separate browser contexts

---

## Pipeline Flow

```
Order Creation → (JMS) → Waving → Picking → Packing → Shipping
     │                      │         │          │          │
  orderId              waveId    pickTaskId  packConfId  trackingNbr
```

Each module consumes data from the previous and produces data for the next.
`orderId` is the thread that ties everything together — queryable at every step.

---

## Module Index

| Module | File | Status |
|--------|------|--------|
| Order Creation | [order-creation.md](order-creation.md) | Documented |
| Waving | [waving.md](waving.md) | Documented |
| Picking | [picking.md](picking.md) | TBD |
| Packing | [packing.md](packing.md) | TBD |
| Shipping | [shipping.md](shipping.md) | TBD |

---

## Test Profiles

Predefined order configurations that control routing to specific fulfillment locations and WMS flows.

| Profile | routeAttr | orderType | city | state | zip | Items |
|---------|-----------|-----------|------|-------|-----|-------|
| 3RNH-HI | 3RNH | CO | Kailua | HI | 96734 | 194145406640:1 |
| 3RNH-AK | 3RNH | CO | FAIRBANKS | AK | 99701 | 194145406640:1;194145406640:2 |

> **Routing matters**: Specific `routeAttr` + `zipCode` combos route orders to specific fulfillment centers and WMS flows. These are not arbitrary test values.

### Creation Modes

- **Single order**: Manual form entry — for targeted pipeline tests
- **Batch orders**: CSV upload with multiple rows — for multi-order or load scenarios

---

## Multi-Environment Configuration

Tests must run against any of 14 environments. Environment config carries both system URLs:

| Environment | Order Integration | WMS App | Oracle DB | TIBCO EMS |
|-------------|------------------|---------|-----------|-----------|
| INT | localhost:8080 | TBD | Yes | TBD |
| UAT | localhost:8080 | TBD | Yes | TBD |
| APP02 | localhost:8080 | TBD | Yes | TBD |
| ... | ... | ... | ... | ... |

**Available environments**: `APP02`, `App02_OCI`, `APP04`, `APP06`, `APP08`, `APP09`, `App09_OCI`, `APP10`, `App10_OCI`, `INT`, `UAT`, `UAT_OCI`, `STRESS`, `STROCI`

### Capability Flags

Not all environments support all assertion layers. Tests adapt based on:

```
{
  "hasDb": true/false,    // Oracle DB available for assertions
  "hasJms": true/false,   // TIBCO EMS available for JMS verification
  "hasWms": true/false    // WMS app accessible for downstream testing
}
```

---

## E2E Test Architecture

### Two-System Browser Contexts

```
Playwright Test Runner
    │
    ├── Browser Context 1: Order Integration (localhost:8080)
    │   └── Pages: OrderForm, OrderResults
    │
    └── Browser Context 2: WMS Application (external URL per env)
        ├── Pages: Waving (search, detail, release)
        ├── Pages: Picking (task list, confirm)
        ├── Pages: Packing (pack station, label)
        └── Pages: Shipping (shipment, carrier)
```

### Fixture Composition Pattern

Full pipeline tests compose fixtures — each creates test data for the next module:

```
orderFixture(profile)
  → creates order, returns orderId
    → waveFixture(orderId)
      → waves order, returns waveId
        → pickFixture(waveId)
          → picks order, returns pickTaskId
            → packFixture(pickTaskId)
              → packs order, returns packConfirmationId
                → shipFixture(packConfirmationId)
                  → ships order, returns trackingNbr
```

### Project Structure

```
e2e/
├── config/
│   ├── environments.ts              # ENV → { orderIntegrationUrl, wmsUrl, capabilities }
│   └── profiles/                    # Predefined order configurations (JSON)
├── pages/
│   ├── base.page.ts                 # Common helpers
│   ├── order-integration/           # Order Integration App pages
│   │   ├── order-form.page.ts
│   │   └── order-results.page.ts
│   └── wms/                         # WMS App pages
│       ├── wms-base.page.ts
│       ├── waving/
│       ├── picking/
│       ├── packing/
│       └── shipping/
├── fixtures/
│   ├── environment.fixture.ts
│   ├── order.fixture.ts
│   ├── profile.fixture.ts
│   └── wms-auth.fixture.ts          # (future)
├── assertions/
│   ├── order-creation.assertions.ts
│   └── ...per module (future)
├── tests/
│   ├── order-integration/           # Order creation tests (standalone)
│   ├── pipeline/                    # Full E2E pipeline tests (future)
│   └── wms/                         # WMS module tests (future)
└── utils/
    ├── csv-builder.ts
    └── wait-strategies.ts
```
