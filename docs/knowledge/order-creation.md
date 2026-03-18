# Module: Order Creation

> **Source**: Increment 6 — Full E2E Playwright Suite (19 units delivered)
> **Last updated**: 2026-03-18 (Inc 5d, 5e, XML removal applied)

---

## System

Order Integration App (Spring Boot) — `http://localhost:8080`

---

## Screens & Locators

### 1. Order Form (`/`)

**CSV Upload Section** (`<details open>`):

- Environment dropdown: `#csv-env`
  - On change: fires DB connection test via htmx → `#csv-connection-status`
  - Progress bar: `#csv-connection-progress` (htmx indicator)
  - Connection status: `[data-testid="csv-db-connection-status"]`
- File input: `#csv-file` (accepts `.csv`)
- Submit button: `[data-testid="submit-csv"]`
- Submission progress: `.submission-progress` (hidden until submit, contains `[data-testid="submission-progress"]` and `[data-testid="submission-message"]`)

**Manual Order Entry Section** (collapsible `<details>`):

- Environment dropdown: `#manual-env`
  - On change: fires **two** parallel htmx requests:
    1. Item picker lookup → `#item-picker-container` (via `hx-get="/items/lookup"`)
    2. DB connection test → `#manual-connection-status` (via hidden trigger div with `hx-trigger="change from:#manual-env"`)
  - Progress bar: `#manual-connection-progress` (htmx indicator)
  - Connection status: `[data-testid="manual-db-connection-status"]`
- Order type dropdown: `#manual-order-type` (CO, HAF, CDP, TRU)
- Route attribute: `#manual-route-attr`
- Street: `#manual-street` (optional)
- City: `#manual-city`
- State: `#manual-state`
- Zip code: `#manual-zip`
- Ship date: `#manual-ship-date` (optional)
- Arrival date: `#manual-arrival-date` (optional)
- UPC:Qty: `#manual-upc-qty` (format: `upc:qty;upc:qty`)
- Item picker: `#item-picker-container` (populated by htmx after env selection)
- Submit button: `[data-testid="submit-manual"]`
- Submission progress: `.submission-progress` (hidden until submit)

### 2. Order Results (after submission)

- Results table: `[data-testid="results-table"]`
- Columns: # | Order ID | Fulfillment # | Type | Items | Status | DB Verified | Actions
- Per row (`[data-testid="result-row"]`):
  - Order ID: `[data-testid="order-id"]`
  - Status indicators (mutually exclusive):
    - Published: `[data-testid="status-published"]`
    - Generated: `[data-testid="status-generated"]`
    - Error: `[data-testid="status-error"]` (text content = error message)
  - DB Verified cell: `#db-status-{orderId}` (uses fragment `fragments/db-status :: dbStatusBadge`)
    - Verified: `[data-testid="db-verified"]`
    - Not Verified: `[data-testid="db-not-verified"]`
    - N/A (default when `dbVerified` is null)
  - Refresh DB status button: `[data-testid="refresh-db-status"]` (htmx GET, only shown for published orders)
- Client-side pagination (10 rows/page, JS-based):
  - Controls: `[data-testid="pagination-controls"]`
  - Page indicator: `[data-testid="page-indicator"]` (text: "Page X of Y")
  - Prev/Next buttons
  - Hidden when ≤10 rows

### 3. Thymeleaf Fragments

- **`fragments/connection-status.html`**: `connectionStatus` — success/failure marks after DB connection test
- **`fragments/db-status.html`**: `dbStatusBadge` — three-state badge (N/A, Verified, Not Verified)

### Removed Screens

- ~~Order History (`/orders/history`)~~ — removed in Inc 5e
- ~~View XML link (`[data-testid="view-xml"]`)~~ — removed; XML no longer written to disk

---

## API Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/orders/submit-csv` | Submit CSV file, returns order-status page |
| POST | `/orders/submit-manual` | Submit manual order, returns order-status page |
| GET | `/api/environments` | List available environment names |
| GET | `/api/environments/test-connection?environment=X` | Test DB connectivity, returns connection-status fragment |
| GET | `/api/orders/{orderId}/db-status?environment=X&fulfillmentNbr=Y` | On-demand DB verification, returns db-status fragment |

**Removed endpoints**:
- ~~`GET /api/orders/{orderId}/xml`~~ — XML no longer persisted to disk or served via API
- ~~`GET /orders/history`~~ — Order History page removed

---

## UI Flow

**Manual single order**:

1. Navigate to `/`
2. Open Manual Order Entry `<details>` section
3. Select environment from `#manual-env`
4. Observe: connection test fires (progress bar → success/failure mark)
5. Observe: item picker loads in `#item-picker-container`
6. Select order type from `#manual-order-type`
7. Fill: route attribute, city, state, zip, upcQty
8. Click `[data-testid="submit-manual"]`
9. Observe: button disables, shows "Processing...", progress bar appears
10. Verify results page: `[data-testid="results-table"]` visible
11. Capture orderId from `[data-testid="order-id"]`
12. Optionally: click `[data-testid="refresh-db-status"]` to verify DB presence

**CSV batch upload**:

1. Navigate to `/`
2. Select environment from `#csv-env`
3. Observe: connection test fires (progress bar → success/failure mark)
4. Upload CSV file via `#csv-file`
5. Click `[data-testid="submit-csv"]`
6. Observe: button disables, shows "Processing...", progress bar appears
7. Verify results page with N order rows
8. If >10 rows: verify pagination controls visible, navigate pages

---

## Order Types & Variants

| Type | Shipment Prefix | Template | ID Length | Priority                 |
| ---- | --------------- | -------- | --------- | ------------------------ |
| CO   | F               | CO.xml   | 9 digits  | Primary — automate first |
| HAF  | FH              | HAF.xml  | 8 digits  | Secondary                |
| CDP  | FD              | CDP.xml  | 8 digits  | Secondary                |
| TRU  | FO              | TRU.xml  | 8 digits  | Secondary                |

---

## Assertion Strategy

Assertions are layered — each layer is independently verifiable:

| Layer              | What to Check                                                    | How                                    | Available         |
| ------------------ | ---------------------------------------------------------------- | -------------------------------------- | ----------------- |
| **L1: UI**         | Results table visible, orderId non-empty, status badge present   | Playwright locators                    | Now               |
| **L2: Connection** | DB connection test returns success mark on env selection         | htmx fragment swap                     | Now (Inc 5d)      |
| **L3: DB Status**  | Per-row refresh returns "Verified" badge                         | htmx refresh button                    | Now (Inc 5d)      |
| **L4: DB**         | Order ID exists in Oracle with correct attributes                | JDBC query via fixture                 | After Increment 3 |
| **L5: JMS**        | Message published to correct TIBCO EMS topic with correct headers| TBD                                    | After Increment 4 |

**Removed layers**:
- ~~L2 (File) — `./generated/<orderId>.xml`~~ — XML no longer written to disk
- ~~L3 (API) — `GET /api/orders/{orderId}/xml`~~ — endpoint removed

**Key assertion details**:

- **L1 (UI)**: Status badges are mutually exclusive — check `status-published`, `status-generated`, or `status-error`
- **L2 (Connection)**: Fragment returns to `[data-testid="*-db-connection-status"]` div
- **L3 (DB Status)**: Refresh button fires htmx GET, replaces `#db-status-{orderId}` content
- **L4 (DB)**: TBD — schema and table names to be documented after Increment 3
- **L5 (JMS)**: TBD — message format and header verification after Increment 4

---

## Data Handoff (to downstream modules)

| Produces         | Consumed By                                    | Notes                                        |
| ---------------- | ---------------------------------------------- | -------------------------------------------- |
| `orderId`        | Waving — search/identify the order             | Thread ID for entire pipeline                |
| `fulfillmentNbr` | Waving — order grouping                        | `{prefix}{orderId}`                          |
| `orderType`      | Waving — routing logic may differ per type     | CO, HAF, CDP, TRU                            |
| `environment`    | All downstream — determines WMS URL, DB, EMS   | Cascades from Order Integration selection    |

---

## Architecture (Inc 5d/5e changes)

### DB Connection Pooling
- `DbConnectionManager` (`@Component`) — manages HikariCP pools keyed by environment name
- `ConcurrentHashMap<String, HikariDataSource>` pool cache
- Pool config: maxPoolSize=3, minIdle=1, connectionTimeout=5000, readOnly=true
- `@PreDestroy closeAll()` — closes all pools on app shutdown
- `WmsOrderRepository` uses `DataSource` (borrows connections via `try-with-resources`)

### XML File Writing Removed
- No longer writes to `./generated/<orderId>.xml`
- No `generatedDir` property or `@Value` injection
- XML generated in-memory for JMS publish only, then discarded
- `OrderResult` record no longer has `xmlPath` field

### Post-Submission Verification
- Removed: 3-retry × 2s blocking DB verification loop after JMS publish
- Added: on-demand `[data-testid="refresh-db-status"]` button per row (htmx)
- `dbVerified` is always `null` on initial results page load

### Order History Removed
- `/orders/history` endpoint and template deleted
- Nav link removed from all pages
- Related page objects and specs deleted

### Client-Side Pagination
- Results page paginates at 10 rows per page (JavaScript, no server round-trip)
- Controls: `[data-testid="pagination-controls"]` with Prev/Next buttons
- Hidden when ≤10 rows

### CDN & htmx Fixes
- CDN: uses `cdn.jsdelivr.net` (corporate network blocks `unpkg.com`)
- htmx: `#manual-env` uses hidden trigger div pattern for dual parallel requests

---

## Prerequisites

| Prerequisite                     | Required For                       | Status                |
| -------------------------------- | ---------------------------------- | --------------------- |
| Spring Boot app running on :8080 | All tests                          | Available             |
| Environment JSON config present  | Environment selection              | Available             |
| HikariCP connection pooling      | DB connection tests, item picker   | Available (Inc 5d)    |
| Oracle DB connectivity           | L4 assertions + real order IDs     | Increment 3 (pending) |
| TIBCO EMS + SSL certs            | L5 assertions + WMS handoff        | Increment 4 (pending) |

---

## Edge Cases

- Empty/missing CSV fields default to: `orderType=CO`, `quantity=2`
- Multi-item orders use semicolon separator: `upc1:qty1;upc2:qty2`
- Trailing commas and colons in CSV rows are stripped
- Lines with ≤2 characters are skipped (blank line tolerance)
- Duplicate `routeAttr` values → single order with merged items
- Route attribute is a 4-character code parsed into: deliveryType, fdIndicator, POBox flag, other
- CDN: uses `cdn.jsdelivr.net` — `unpkg.com` is blocked in corporate network
- htmx: `#manual-env` uses hidden trigger div pattern to avoid dual-parameter bug (Bug 4 from FIXES_SUMMARY.md)
