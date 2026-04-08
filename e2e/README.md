# E2E Test Suite

Playwright-based end-to-end test suite for the WMS Order Integration and fulfillment pipeline. Tests span two systems — the Order Integration app (Spring Boot, localhost) and the WMS application (external, multi-host) — using separate browser contexts.

---

## Architecture

<!-- TODO: Add architecture diagram (Excalidraw or image) -->
<!-- Diagram should show: Playwright → Browser Context 1 (Order Integration) + Browser Context 2 (WMS) -->

```
Playwright Test Runner
    │
    ├── Browser Context 1: Order Integration (localhost:8080)
    │   ├── OrderFormPage         — CSV upload, manual entry, item picker
    │   └── OrderResultsPage      — Results table, DB status polling
    │
    └── Browser Context 2: WMS Application (external, per-environment)
        │   [Auth: Login → Apollo Token → Cookie Seeding]
        │
        ├── WmsLoginPage           — Authentication
        ├── WmsMenuPage            — Chosen.js app/menu selection
        ├── RunWorkPlanPage        — Wave creation (Run WorkPlan)
        └── PickingDashboardPage   — Wave release (Picking Dashboard)

Pipeline Flow:
  Order Creation → (JMS) → Waving → Picking → Packing → Shipping
       │                      │         │          │          │
    orderId              waveId    pickTaskId  packConfId  trackingNbr
```

---

## Project Structure

```
e2e/
├── tests/                                  # Test specs
│   ├── order-integration/                  # Order creation tests
│   │   ├── order-submission.spec.ts        # Form rendering, order types, submission
│   │   ├── csv-upload.spec.ts              # CSV file upload, multi-row
│   │   ├── htmx-connection.spec.ts         # DB connection badge, htmx swap
│   │   ├── item-picker.spec.ts             # Inventory picker (htmx-driven)
│   │   ├── db-status-refresh.spec.ts       # DB verification polling
│   │   └── pagination.spec.ts              # Client-side pagination
│   └── wms/                                # WMS module tests
│       └── waving/                         # Wave creation + release
├── pages/                                  # Page Object Models
│   ├── base.page.ts                        # Abstract base (goto, waitForPageLoad, screenshot)
│   ├── order-integration/
│   │   ├── order-form.page.ts              # CSV + manual entry form
│   │   └── order-results.page.ts           # Results table + DB polling
│   └── wms/                                # WMS pages (planned)
│       ├── wms-login.page.ts
│       ├── wms-menu.page.ts
│       └── waving/
│           ├── run-work-plan.page.ts
│           └── picking-dashboard.page.ts
├── fixtures/                               # Playwright fixtures (DI)
│   ├── index.ts                            # Merged fixture export
│   ├── environment.fixture.ts              # Environment config injection
│   ├── profile.fixture.ts                  # Order profile injection
│   ├── order.fixture.ts                    # Order submission helpers
│   └── wms-auth.fixture.ts                 # WMS auth + cookie seeding (planned)
├── assertions/                             # Custom assertion modules
│   ├── order-creation.assertions.ts        # Environment-aware order assertions
│   └── waving.assertions.ts               # Wave status assertions (planned)
├── config/
│   ├── environments.ts                     # Environment registry + capability flags
│   └── profiles/                           # Predefined order test data
│       ├── index.ts                        # Profile registry
│       ├── co-hawaii.json
│       ├── co-alaska.json
│       ├── haf-california.json
│       ├── cdp-texas.json
│       └── tru-oregon.json
├── utils/
│   ├── csv-builder.ts                      # CSV row/file generation
│   ├── wait-strategies.ts                  # pollUntil, waitForHtmxSwap, waitForTableRows
│   └── chosen-dropdown.ts                  # Chosen.js widget helper (planned)
├── playwright.config.ts
├── tsconfig.json                           # Path aliases (@pages/*, @fixtures/*, etc.)
├── package.json
└── README.md
```

---

## Prerequisites

- **Node.js 18+**
- **npm**
- **Playwright browsers** (installed automatically)
- **Order Integration app running** (for order-integration tests)

---

## Quick Start

### 1. Install dependencies

```bash
cd e2e
npm install
```

### 2. Install Playwright browsers (first time only)

```bash
npx playwright install
```

### 3. Start the Order Integration app

In a separate terminal:

```bash
cd ../order-integration
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

### 4. Run tests

```bash
npx playwright test
```

---

## Commands Reference

| Command | Description |
|---------|-------------|
| `npm install` | Install dependencies |
| `npx playwright install` | Install browser binaries |
| `npx playwright test` | Run all tests (headless) |
| `npx playwright test --headed` | Run with visible browser |
| `npx playwright test --debug` | Step-through debugger (Playwright Inspector) |
| `npx playwright test --ui` | Interactive UI mode |
| `npx playwright test --project order-integration` | Run only order-integration tests |
| `npx playwright test --project wms-waving` | Run only WMS waving tests |
| `npx playwright test --grep "CO order"` | Filter tests by title pattern |
| `npx playwright test tests/order-integration/csv-upload.spec.ts` | Run a specific spec file |
| `npx playwright show-report` | Open the HTML test report |
| `npm run typecheck` | TypeScript type check (no emit) |

---

## Environment Configuration

The test suite supports 14 environments with varying capabilities. Configuration is centralized in [config/environments.ts](config/environments.ts).

### Configured Environments

| Environment | hasWms | hasDb | hasJms | Notes |
|-------------|--------|-------|--------|-------|
| APP09_OCI | ✅ | ✅ | ✅ | Fully configured |
| APP10_OCI | ✅ | ✅ | ✅ | Fully configured |
| LOCAL | ❌ | ❌ | ❌ | Development only, no external dependencies |
| Others | ❌ | ✅ | ✅ | DB/EMS configured, WMS pending |

### Required Environment Variables

See [docs/ENVIRONMENT_VARIABLES.md](../docs/ENVIRONMENT_VARIABLES.md) for complete credential schema.

**Example .env setup:**
```bash
# WMS Credentials
WMS_APP10_OCI_USERNAME=your-username
WMS_APP10_OCI_PASSWORD=your-password

# Database Credentials
DB_APP10_OCI_PASSWORD=db-password

# EMS Credentials
EMS_APP10_OCI_USERNAME=ems-username
EMS_APP10_OCI_PASSWORD=ems-password
EMS_APP10_OCI_SSL_PASSWORD=ssl-password
```

### Validating Environment Configuration

Run the validation utility to check environment configuration:

```bash
# Validate specific environment
npx ts-node e2e/utils/validate-environment.ts APP10_OCI

# Validate all configured environments
npx ts-node e2e/utils/validate-environment.ts --all
```

### How Capability Flags Work

Tests adapt their behavior based on the target environment. Each environment declares **capability flags** that control which assertions run:

```typescript
interface EnvironmentCapabilities {
  hasDb: boolean;    // Oracle DB available → DB verification assertions
  hasJms: boolean;   // TIBCO EMS available → expect "Published" status
  hasWms: boolean;   // WMS application accessible → waving/picking/packing tests
}
```

### Selecting an Environment

```bash
# Default: LOCAL (H2, no JMS, no WMS)
npx playwright test

# Against INT (Oracle + JMS + WMS)
TEST_ENV=INT npx playwright test

# Against APP02 (Oracle + JMS, no WMS)
TEST_ENV=APP02 npx playwright test
```

### Full Environment Capability Matrix

| Environment | `hasDb` | `hasJms` | `hasWms` | Notes |
|-------------|---------|----------|----------|-------|
| `LOCAL` | false | false | false | H2 in-memory, random order IDs |
| `APP02–APP10` | true | true | false | Oracle + TIBCO EMS |
| `*_OCI` variants | true | true | varies | Oracle Cloud endpoints |
| `APP09_OCI` | true | true | true | Fully configured |
| `APP10_OCI` | true | true | true | Fully configured |
| `INT` | true | true | true | Full stack — includes WMS |
| `UAT` | true | true | false | User acceptance (WMS TBD) |
| `STRESS` / `STROCI` | true | true | false | Load testing |

### WMS Multi-Host Configuration

WMS tests span three separate hosts. These are configured per environment:

| Host | Purpose | Example |
|------|---------|---------|
| WMS Login | Authentication entry point | `http://lnoasxsapw0005:8080` |
| PROTEUS | Waving, Picking Dashboard | `http://lnoasxsprw0003:8080` |
| HandHeld | Mobile picking interface | `http://lnoasxstlw0001:8280` |

> Cross-origin authentication is handled by the cookie seeding utility (`cookieSeeding.ts`). See [WMS Authentication](../docs/knowledge/wms-authentication.md) for details.

### WMS Credentials

WMS credentials are read from environment variables (never hardcoded):

```bash
export WMS_USERNAME=your_username
export WMS_PASSWORD=your_password
TEST_ENV=INT npx playwright test --project wms-waving
```

---

## Test Profiles

Predefined order configurations for consistent, repeatable tests:

| Profile | Order Type | Route Attr | City | State | Items |
|---------|-----------|------------|------|-------|-------|
| `co-hawaii` | CO | 2RNH | Kailua | HI | 194145406640:1 |
| `co-alaska` | CO | 3RNH | FAIRBANKS | AK | 194145406640:1;194145406640:2 |
| `haf-california` | HAF | — | — | CA | — |
| `cdp-texas` | CDP | — | — | TX | — |
| `tru-oregon` | TRU | — | — | OR | — |

Usage in tests:

```typescript
test('submit CO order', async ({ submitOrderFromProfile }) => {
  const result = await submitOrderFromProfile('co-hawaii');
  expect(result.status).toMatch(/Published|Generated/);
});
```

---

## Projects

This test suite is organized into multiple Playwright projects:

### order-integration

Tests the Order Integration web application (Spring Boot).

- **Test Directory:** `./tests/order-integration`
- **Base URL:** `http://localhost:8080`
- **Timeout:** 30s (default)
- **Scope:** Order form, CSV upload, DB status, item picker, pagination

### wms-waving

Tests the WMS Waving module (external WMS application).

- **Test Directory:** `./tests/wms/waving`
- **Base URL:** None (uses absolute URLs for multi-host architecture)
- **Timeout:** 120s (cookie seeding + wave completion)
- **Scope:** WMS login, run work plan, wave status polling, picking dashboard

**WMS Requirements:**
- Environment must have `hasWms: true` capability
- Required env vars: `WMS_{ENV}_USERNAME`, `WMS_{ENV}_PASSWORD`
- Supported environments: APP09_OCI, APP10_OCI
- Tests cannot run against LOCAL (no WMS capability)

**Run WMS tests:**
```bash
# Set environment (APP09_OCI or APP10_OCI)
export TEST_ENV=APP10_OCI

# Run WMS waving tests
npx playwright test --project=wms-waving

# Run specific spec
npx playwright test tests/wms/waving/full-cycle.spec.ts
```

### Project Configuration Summary

| Project | Test Dir | Timeout | Base URL | Web Server |
|---------|----------|---------|----------|------------|
| `order-integration` | `./tests/order-integration` | 30s | `localhost:8080` | Auto-starts Spring Boot |
| `wms-waving` | `./tests/wms/waving` | 120s | None (absolute URLs) | None (external app) |
| `chromium` | `./tests` | 30s | `localhost:8080` | Auto-starts Spring Boot |

> WMS tests use a longer timeout (120s) because cookie seeding across multiple hosts can take 30-50s on corporate networks.

---

## Key Design Patterns

### Page Object Model (POM)

All page interactions are encapsulated in page objects. Tests never use raw locators.

```typescript
// Page object exposes high-level methods
class OrderFormPage extends BasePage {
  async fillManualOrder(data: ManualOrderInput): Promise<void> { ... }
  async submitManualOrderAndWait(): Promise<void> { ... }
}

// Tests use the methods
test('submit order', async ({ orderFormPage }) => {
  await orderFormPage.navigate();
  await orderFormPage.fillManualOrder({ ... });
  await orderFormPage.submitManualOrderAndWait();
});
```

### Composite Fixtures

Three fixture layers merge via `mergeTests()`:

```typescript
// fixtures/index.ts
export const test = mergeTests(environmentTest, profileTest, orderTest);

// Tests get all fixtures via destructuring
test('example', async ({ environmentConfig, defaultProfile, orderFormPage, submitOrder }) => {
  // All fixtures available
});
```

### Capability-Based Assertions

Assertions adapt based on environment capabilities:

```typescript
// Checks hasJms → expects "Published" vs "Generated"
// Checks hasDb → polls DB verification or skips
await assertOrderForEnvironment(resultsPage, environmentConfig.capabilities);
```

### Path Aliases

TypeScript path aliases keep imports clean:

```typescript
import { OrderFormPage } from '@pages/order-integration/order-form.page';
import { test } from '@fixtures/index';
import { pollUntil } from '@utils/wait-strategies';
import { assertOrderCreatedSuccessfully } from '@assertions/order-creation.assertions';
```

| Alias | Maps To |
|-------|---------|
| `@pages/*` | `./pages/*` |
| `@fixtures/*` | `./fixtures/*` |
| `@config/*` | `./config/*` |
| `@utils/*` | `./utils/*` |
| `@assertions/*` | `./assertions/*` |

---

## Fixture Composition Chain

Full pipeline tests compose fixtures — each module creates data for the next:

```
orderFixture(profile)
  → creates order, returns orderId + fulfillmentNbr
    → waveFixture(fulfillmentNbr)
      → waves order, returns waveId + workPlanNumber
        → pickFixture(waveId)              [planned]
          → picks order, returns pickTaskId
            → packFixture(pickTaskId)      [planned]
              → packs order, returns packConfirmationId
                → shipFixture(packConfId)  [planned]
                  → ships order, returns trackingNbr
```

---

## WMS Authentication Flow

WMS applications run on separate hosts. A cookie seeding step is required after login:

```
1. Login at WMS Login host (lnoasxsapw0005:8080)
2. Fetch Apollo token from /apolloMenu/token
3. Visit cookie/create URLs on each app host (PROTEUS, HandHeld, etc.)
4. Browser context now has valid session cookies for all hosts
5. Navigate to PROTEUS — authenticated
```

This is handled by `cookieSeeding.ts` in the project root and wired through the `wms-auth.fixture.ts`.

---

## Shared Utilities (Project Root)

Two shared TypeScript utilities live at the monorepo root:

| File | Purpose |
|------|---------|
| `cookieSeeding.ts` | Apollo token SSO — seeds auth cookies across WMS hosts |
| `Logger.ts` | Structured logging with spans and timing |

---

## Reporters

| Reporter | Output | Behavior |
|----------|--------|----------|
| `html` | `playwright-report/` | Generated after each run, `open: 'never'` |
| `list` | Terminal | Real-time test progress |

View the HTML report:

```bash
npx playwright show-report
```

---

## Troubleshooting

### Tests fail with "Connection refused"

The Order Integration app isn't running. Start it:

```bash
cd ../order-integration
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

Or let Playwright auto-start it (configured in `playwright.config.ts` → `webServer`).

### WMS tests skip with "hasWms is false"

Set the correct environment:

```bash
TEST_ENV=INT npx playwright test --project wms-waving
```

### WMS tests fail with auth errors

Ensure credentials are set and cookie seeding has network access:

```bash
export WMS_USERNAME=your_user
export WMS_PASSWORD=your_pass
TEST_ENV=INT npx playwright test --project wms-waving
```

### TypeScript errors

```bash
npm run typecheck
```

### Stale browser binaries

```bash
npx playwright install
```
