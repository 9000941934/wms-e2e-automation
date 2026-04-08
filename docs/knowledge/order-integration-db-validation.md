# Module: Order Integration Database Validation

> **Source**: User requirements — March 2026
> **Purpose**: Comprehensive database assertion strategy for order posting and integration validation
> **Last updated**: 2026-03-24

---

## Overview

**Purpose**: Automated order posting with end-to-end database validation across Oracle OSM/OMS tables

**Scope**: Order creation → Database persistence → Event processing → Shipment creation → WMS readiness

**Use Cases**:
- Pre-test data setup (post N orders on demand)
- Integration smoke testing (verify order → DB → WMS pipeline)
- Environment validation (ensure full stack operational)
- Regression testing (validate schema changes don't break integration)

---

## Order Integration Pipeline

```
┌───────────────────┐
│ Order Submission  │  ao.jar posts orders to Oracle DB + TIBCO EMS
│   (ao.jar CLI)    │
└─────────┬─────────┘
          │
          ▼
┌───────────────────┐
│  Oracle DB Insert │  Order persisted to order tables (order_hdr, order_dtl)
│  (order tables)   │
└─────────┬─────────┘
          │
          ▼
┌───────────────────┐
│  TIBCO EMS Publish│  JMS message triggers downstream processing
│  (JMS topic)      │
└─────────┬─────────┘
          │
          ▼
┌───────────────────┐
│ Event Processing  │  Order events logged to m_event_data
│ (m_event_data)    │  Status: 90/98/0 (success), 99 (failure)
└─────────┬─────────┘
          │
          ▼
┌───────────────────┐
│ Shipment Creation │  Shipment header and line items created
│ (shp_hdr, shp_li) │  Links reservation# to fulfillment#
└─────────┬─────────┘
          │
          ▼
┌───────────────────┐
│  WMS Availability │  Orders visible in WMS for waving/picking/packing/shipping
└───────────────────┘
```

### Pipeline Stages

| Stage | Timing | Tables Affected | What Happens | Validation Target |
|-------|--------|-----------------|--------------|-------------------|
| **1. Submission** | Synchronous | N/A | ao.jar submits order XML to Oracle + EMS | CLI output (success/error) |
| **2. Order Persistence** | Immediate (blocking) | `order_hdr`, `order_dtl` | Order header + line items inserted | Query by reservation# |
| **3. Event Processing** | Asynchronous (seconds) | `m_event_data` | Processing events logged with status codes | Poll for business_id + status |
| **4. Shipment Creation** | Asynchronous (seconds-minutes) | `shp_hdr`, `shp_li` | Shipment header + line items created | Query by res_nbr or fulfillment# |
| **5. WMS Handoff** | Asynchronous (minutes) | WMS internal tables | Order appears in WMS UI modules | WMS UI assertions (separate module) |

**Key Insight**: Stages 3-5 are asynchronous → **polling is required** for reliable assertions.

---

## Database Schema

All tables use schema: **`osmmbprdm`**

### Table 1: `osmmbprdm.m_event_data` (Event Tracking)

**Purpose**: Tracks order processing events with success/failure status codes

**Key Columns**:
- `business_id` (type TBD) — **Reservation number** from order
- `status` (type TBD) — **Processing status code**
  - `90` — Success state (semantics TBD) ❌
  - `98` — Success state (semantics TBD) ❌
  - `0` — Success state (semantics TBD) ❌
  - `99` — **Failure state** (confirmed)

❌ **Knowledge Gap**: Full schema unknown. Missing columns: event_id?, event_type?, timestamp?, error_message?, processing_stage?

**Query Patterns**:
```sql
-- Single reservation lookup
SELECT * FROM osmmbprdm.m_event_data WHERE business_id = '605625107';

-- Batch reservation lookup
SELECT * FROM osmmbprdm.m_event_data WHERE business_id IN ('605625107', '605625108', '605625109');

-- Success status filter
SELECT * FROM osmmbprdm.m_event_data 
WHERE business_id IN (...) 
AND status IN (90, 98, 0);

-- Failure detection
SELECT * FROM osmmbprdm.m_event_data 
WHERE business_id IN (...) 
AND status = 99;
```

**Assertion Strategy**:
| Assertion | Expected Result | Failure Condition |
|-----------|-----------------|-------------------|
| Event exists | Row(s) returned for reservation# | No rows found after polling timeout |
| Event status success | `status IN (90, 98, 0)` | `status = 99` (failure) |
| All orders processed | Row count = number of posted orders | Fewer rows than expected |

**Polling Requirements**: Event processing is asynchronous. Poll every 2-5 seconds for up to 60 seconds.

---

### Table 2: `osmmbprdm.shp_hdr` (Shipment Header)

**Purpose**: Contains shipment-level data linking reservation numbers to fulfillment numbers

**Key Columns**:
- `res_nbr` (type TBD) — **Reservation number** (links to order)
- `FULLFILLMENT_NBR` (type TBD) — **Fulfillment number** (e.g., "FO49876612")

❌ **Knowledge Gap**: Full schema unknown. Missing columns: shipment_status?, ship_date?, carrier?, ship_to_address?, warehouse_id?, created_timestamp?

**Query Patterns**:
```sql
-- By reservation number
SELECT * FROM osmmbprdm.shp_hdr WHERE res_nbr IN ('3008820443');

-- By fulfillment number
SELECT * FROM osmmbprdm.shp_hdr WHERE FULLFILLMENT_NBR IN ('FO49876612');

-- Batch reservation lookup
SELECT * FROM osmmbprdm.shp_hdr WHERE res_nbr IN ('3008820443', '3008820444', '3008820445');
```

**Assertion Strategy**:
| Assertion | Expected Result | Failure Condition |
|-----------|-----------------|-------------------|
| Shipment header exists | Row returned for reservation# | No row found |
| Fulfillment number present | `FULLFILLMENT_NBR` is not null | Null or empty value |
| Fulfillment number pattern | Matches order type prefix (F, FH, FD, FO) | Incorrect prefix |

**Fulfillment Number Prefixes** (from order-creation.md):
| Order Type | Prefix | Example |
|------------|--------|---------|
| CO | F | F605625107 |
| HAF | FH | FH12345678 |
| CDP | FD | FD12345678 |
| TRU | FO | FO49876612 |

❌ **Knowledge Gap**: Relationship between reservation# and fulfillment# unclear. Is it 1:1, 1:many (one order → multiple shipments), or many:1?

**Polling Requirements**: Shipment creation happens after event processing. Poll every 5 seconds for up to 120 seconds.

---

### Table 3: `osmmbprdm.shp_li` or `osmmbprdm.shp_dtl` (Shipment Line Items)

**Purpose**: Contains shipment line item details (items, quantities, UPCs)

**Key Columns**:
- `res_nbr` (type TBD) — **Reservation number**

❌ **Knowledge Gap**: Table name ambiguity — user sample query uses `shp_li` but also mentioned `shp_dtl`. Are these aliases or different tables? Which should be used?

❌ **Knowledge Gap**: Full schema unknown. Missing columns: line_number?, item_id?, upc?, quantity?, location?, pick_status?

**Query Patterns**:
```sql
-- By reservation number
SELECT * FROM osmmbprdm.shp_li WHERE res_nbr = '47362466';

-- Line item count
SELECT COUNT(*) FROM osmmbprdm.shp_li WHERE res_nbr = '47362466';
```

**Assertion Strategy**:
| Assertion | Expected Result | Failure Condition |
|-----------|-----------------|-------------------|
| Line items exist | Row count > 0 | No rows found |
| Line item count matches | Count = number of items in order | Count mismatch |
| Quantities match | Sum of quantities = order total quantity | Quantity mismatch |

❌ **Knowledge Gap**: How to validate specific items? Need columns for item_id/UPC matching.

---

### Table 4: Order Tables (Order Header and Detail)

**Purpose**: Core order data — header (order-level) and detail (line-item level)

❌ **Knowledge Gap**: Table names unconfirmed. User mentioned "orders table order_dtl table" but didn't provide exact names or schema. Assumptions:
- `osmmbprdm.order_hdr` (order header)
- `osmmbprdm.order_dtl` (order line items)

**Assumed Key Columns**:
- `order_hdr`:
  - `res_nbr` or `reservation_number` or `order_id`?
  - Order-level attributes (type, status, route, address, dates)
- `order_dtl`:
  - `res_nbr` or `order_id`?
  - Line item attributes (item_id, upc, quantity)

❌ **Knowledge Gap**: No sample queries provided. No schema documented. Cannot define assertion strategy without:
1. Confirmed table names
2. Primary key columns
3. Column list for order header
4. Column list for order details
5. Sample SELECT queries

**Placeholder Assertion Strategy** (pending schema):
| Assertion | Expected Result | Failure Condition |
|-----------|-----------------|-------------------|
| Order header exists | Row returned for reservation# | No row |
| Order details exist | Rows returned for reservation# | No rows |
| Detail count matches | Row count = item count from ao.jar | Mismatch |

---

## Test Data Handoffs

### Order Creation Output (from ao.jar)

After posting orders, ao.jar produces:
- **Reservation number(s)** — Primary identifier for all DB queries
- **Fulfillment number(s)** — Secondary identifier (format: {prefix}{reservation#})
- **Order type** — CO, HAF, CDP, TRU
- **Item count** — Number of line items per order
- **Status** — Success/failure indicator

**Example CLI Output** (inferred from order-creation.md):
```
Order posted successfully:
- Reservation Number: 605625107
- Fulfillment Number: F605625107
- Order Type: CO
- Items: 2
- Status: Published
```

### Database Validation Input

For validation, tests consume:
- **Reservation numbers** (array) — `['605625107', '605625108', ...]`
- **Expected item counts** (array) — `[2, 3, 1, ...]` (parallel to reservation numbers)
- **Order types** (array) — `['CO', 'HAF', 'CO', ...]` (for fulfillment# prefix validation)
- **Environment** — Determines DB connection config

### Validation Output

Tests produce structured results:
```typescript
interface OrderValidationResult {
  reservationNumber: string;
  eventStatus: 'success' | 'failure' | 'timeout' | 'not_found';
  eventStatusCode?: number; // 90, 98, 0, or 99
  shipmentExists: boolean;
  fulfillmentNumber?: string;
  lineItemCount?: number;
  lineItemCountMatch: boolean;
  orderHeaderExists?: boolean;
  orderDetailsExist?: boolean;
  overallStatus: 'pass' | 'fail';
  errors: string[];
}
```

---

## Polling and Timing Strategy

### Challenge

Order posting → database visibility is **not instantaneous**:
1. **ao.jar submission** → Oracle DB insert: **Immediate (blocking, <1s)**
2. **DB insert** → Event processing (m_event_data): **Asynchronous (1-30s typical)**
3. **Event processing** → Shipment creation (shp_hdr, shp_li): **Asynchronous (5-120s typical)**

❌ **Knowledge Gap**: Actual processing times unknown. "Typical" values are estimates. Need data from stakeholders.

### Polling Strategy

**DO NOT** query once and fail — pipeline stages are asynchronous.

**DO** poll with exponential backoff or fixed intervals:

```typescript
async function pollEventData(
  reservationNumbers: string[],
  maxWaitMs: number = 60000, // 60 seconds default
  pollIntervalMs: number = 2000 // Poll every 2 seconds
): Promise<EventValidationResult[]> {
  const startTime = Date.now();
  const pendingReservations = new Set(reservationNumbers);
  const results: Map<string, EventValidationResult> = new Map();

  while (pendingReservations.size > 0 && (Date.now() - startTime) < maxWaitMs) {
    const query = `
      SELECT business_id, status 
      FROM osmmbprdm.m_event_data 
      WHERE business_id IN (${Array.from(pendingReservations).map(r => `'${r}'`).join(',')})
    `;
    
    const rows = await executeQuery(query);
    
    for (const row of rows) {
      const resNum = row.business_id;
      const status = row.status;
      
      if (status === 90 || status === 98 || status === 0) {
        results.set(resNum, { status: 'success', statusCode: status });
        pendingReservations.delete(resNum);
      } else if (status === 99) {
        results.set(resNum, { status: 'failure', statusCode: 99 });
        pendingReservations.delete(resNum);
      }
      // Status not in success/failure set → keep polling
    }
    
    if (pendingReservations.size > 0) {
      await sleep(pollIntervalMs);
    }
  }
  
  // Mark remaining reservations as timeout
  for (const resNum of pendingReservations) {
    results.set(resNum, { status: 'timeout', statusCode: null });
  }
  
  return Array.from(results.entries()).map(([resNum, result]) => ({
    reservationNumber: resNum,
    ...result
  }));
}
```

### Recommended Timeouts

| Validation Stage | Timeout | Interval | Rationale |
|------------------|---------|----------|-----------|
| **m_event_data** | 60s | 2s | Event processing typically <30s |
| **shp_hdr** | 120s | 5s | Shipment creation after event processing |
| **shp_li** | 120s | 5s | Created with shp_hdr (same timing) |
| **order tables** | 5s | 1s | Immediate (ao.jar waits for DB commit) |

❌ **Knowledge Gap**: These are estimates. Need actual processing time data from production/test environments.

---

## Assertion Strategies

### Stage 1: Event Processing Validation

**Goal**: Verify all posted orders appear in `m_event_data` with success status

| Assertion | Query | Expected Result | Failure Condition | Action on Failure |
|-----------|-------|-----------------|-------------------|-------------------|
| Event exists | `SELECT * FROM m_event_data WHERE business_id IN (...)` | Row(s) returned | No rows after timeout | FAIL — order not processed |
| Event status success | `WHERE business_id IN (...) AND status IN (90, 98, 0)` | All reservations have success status | Any status = 99 | FAIL — event processing error |
| No unexpected statuses | `WHERE business_id IN (...) AND status NOT IN (90, 98, 0, 99)` | No rows returned | Rows with unknown status codes | WARN — unknown status code |

**Implementation Example**:
```typescript
async function assertEventProcessing(reservationNumbers: string[]): Promise<void> {
  const results = await pollEventData(reservationNumbers, 60000, 2000);
  
  for (const result of results) {
    expect(result.status, `Order ${result.reservationNumber} event processing`).not.toBe('timeout');
    expect(result.status, `Order ${result.reservationNumber} event status`).toBe('success');
    expect([90, 98, 0], `Order ${result.reservationNumber} status code`).toContain(result.statusCode);
  }
}
```

---

### Stage 2: Shipment Header Validation

**Goal**: Verify shipment header created for each order with correct fulfillment number

| Assertion | Query | Expected Result | Failure Condition | Action on Failure |
|-----------|-------|-----------------|-------------------|-------------------|
| Shipment exists | `SELECT * FROM shp_hdr WHERE res_nbr IN (...)` | Row per reservation | Missing row(s) | FAIL — shipment not created |
| Fulfillment number present | `WHERE res_nbr IN (...) AND FULLFILLMENT_NBR IS NOT NULL` | All rows have fulfillment# | Null fulfillment# | FAIL — incomplete shipment |
| Fulfillment prefix matches | `WHERE FULLFILLMENT_NBR LIKE 'F%'` (per order type) | Prefix matches order type | Wrong prefix | FAIL — routing error |

**Fulfillment Prefix Validation**:
```typescript
async function assertShipmentHeader(
  reservationNumbers: string[],
  orderTypes: string[]
): Promise<void> {
  const query = `
    SELECT res_nbr, FULLFILLMENT_NBR 
    FROM osmmbprdm.shp_hdr 
    WHERE res_nbr IN (${reservationNumbers.map(r => `'${r}'`).join(',')})
  `;
  
  const rows = await executeQuery(query);
  expect(rows.length).toBe(reservationNumbers.length);
  
  for (let i = 0; i < reservationNumbers.length; i++) {
    const resNum = reservationNumbers[i];
    const orderType = orderTypes[i];
    const row = rows.find(r => r.res_nbr === resNum);
    
    expect(row, `Shipment for ${resNum}`).toBeDefined();
    expect(row.FULLFILLMENT_NBR, `Fulfillment# for ${resNum}`).toBeTruthy();
    
    const expectedPrefix = getExpectedPrefix(orderType); // F, FH, FD, FO
    expect(row.FULLFILLMENT_NBR.startsWith(expectedPrefix), 
      `Fulfillment# prefix for ${resNum}`).toBe(true);
  }
}

function getExpectedPrefix(orderType: string): string {
  const prefixMap = { CO: 'F', HAF: 'FH', CDP: 'FD', TRU: 'FO' };
  return prefixMap[orderType] || 'F';
}
```

---

### Stage 3: Shipment Line Items Validation

**Goal**: Verify line item count and quantities match original order

| Assertion | Query | Expected Result | Failure Condition | Action on Failure |
|-----------|-------|-----------------|-------------------|-------------------|
| Line items exist | `SELECT * FROM shp_li WHERE res_nbr = '...'` | Row count > 0 | No rows | FAIL — line items not created |
| Line item count matches | `SELECT COUNT(*) FROM shp_li WHERE res_nbr = '...'` | Count = expected item count | Count mismatch | FAIL — item loss/duplication |
| Quantities match (if column available) | `SELECT SUM(quantity) FROM shp_li WHERE res_nbr = '...'` | Sum = order total quantity | Sum mismatch | FAIL — quantity error |

❌ **Knowledge Gap**: Cannot validate specific items (UPC, item_id) without knowing column names.

**Implementation Example**:
```typescript
async function assertLineItems(
  reservationNumbers: string[],
  expectedItemCounts: number[]
): Promise<void> {
  for (let i = 0; i < reservationNumbers.length; i++) {
    const resNum = reservationNumbers[i];
    const expectedCount = expectedItemCounts[i];
    
    const query = `SELECT COUNT(*) as cnt FROM osmmbprdm.shp_li WHERE res_nbr = '${resNum}'`;
    const result = await executeQuery(query);
    
    expect(result[0].cnt, `Line item count for ${resNum}`).toBe(expectedCount);
  }
}
```

---

### Stage 4: Order Tables Validation

**Goal**: Verify order persisted to order_hdr and order_dtl tables

❌ **Knowledge Gap**: Cannot define assertions without:
1. Confirmed table names
2. Schema (columns)
3. Sample queries

**Placeholder Strategy** (to be replaced when schema available):

| Assertion | Query | Expected Result | Failure Condition |
|-----------|-------|-----------------|-------------------|
| Order header exists | `SELECT * FROM order_hdr WHERE res_nbr = '...'` | Row returned | No row |
| Order details exist | `SELECT * FROM order_dtl WHERE res_nbr = '...'` | Rows returned | No rows |
| Detail count matches | `SELECT COUNT(*) FROM order_dtl WHERE res_nbr = '...'` | Count = item count | Mismatch |

---

## Multi-Order Testing Strategy

### Scenario: "Post 10 orders to APP10_OCI"

Two approaches for multi-order validation:

#### Approach 1: Batch Posting + Batch Validation (Recommended for speed)

```typescript
async function batchOrderTest(environment: string, count: number) {
  // Step 1: Post all orders (parallel or serial via ao.jar)
  const orders = await postOrders(environment, { count, type: 'CO' });
  const reservationNumbers = orders.map(o => o.reservationNumber);
  const itemCounts = orders.map(o => o.itemCount);
  const orderTypes = orders.map(o => o.orderType);
  
  // Step 2: Validate all in bulk
  await assertEventProcessing(reservationNumbers); // Polls until all success/failure
  await assertShipmentHeader(reservationNumbers, orderTypes);
  await assertLineItems(reservationNumbers, itemCounts);
  
  // Step 3: Report summary
  console.log(`✓ ${count}/${count} orders integrated successfully`);
}
```

**Pros**:
- Fast (single polling loop for all orders)
- Efficient DB queries (batch WHERE IN clauses)
- Clean summary reporting

**Cons**:
- On failure, harder to identify which specific order failed (requires filtering)

---

#### Approach 2: Individual Posting + Individual Validation (Recommended for debugging)

```typescript
async function individualOrderTest(environment: string, count: number) {
  const results = [];
  
  for (let i = 1; i <= count; i++) {
    // Step 1: Post single order
    const order = await postOrder(environment, { type: 'CO' });
    
    // Step 2: Validate immediately
    try {
      await assertEventProcessing([order.reservationNumber]);
      await assertShipmentHeader([order.reservationNumber], [order.orderType]);
      await assertLineItems([order.reservationNumber], [order.itemCount]);
      
      results.push({ order: i, status: 'pass', reservationNumber: order.reservationNumber });
      console.log(`✓ Order ${i}/${count} passed: ${order.reservationNumber}`);
    } catch (error) {
      results.push({ order: i, status: 'fail', reservationNumber: order.reservationNumber, error });
      console.error(`✗ Order ${i}/${count} failed: ${order.reservationNumber}`, error);
    }
  }
  
  // Step 3: Aggregate summary
  const passCount = results.filter(r => r.status === 'pass').length;
  console.log(`\nSummary: ${passCount}/${count} passed, ${count - passCount} failed`);
}
```

**Pros**:
- Granular error reporting (know exactly which order failed)
- Can continue on failure (fail-fast not required)
- Better for debugging specific order issues

**Cons**:
- Slower (N polling loops instead of 1)
- More DB queries (N separate queries vs. 1 batch query)

---

### Recommendation

- **Use Approach 1 (Batch)** for:
  - Smoke tests ("are 10 orders working?")
  - Load tests (post 100+ orders)
  - CI/CD pipelines (speed matters)

- **Use Approach 2 (Individual)** for:
  - Debugging integration issues
  - Environment validation (want detailed per-order report)
  - When failure rate is expected (e.g., testing error handling)

---

## Environment Configuration

### Database Connection Details

Each environment requires database connection config:

```typescript
interface OrderIntegrationDBConfig {
  host: string;           // e.g., "oracle-prod-01.macys.com"
  port: number;           // e.g., 1521
  service: string;        // e.g., "OSMPROD"
  schema: string;         // Always "osmmbprdm" (confirmed)
  username: string;       // e.g., "wms_readonly"
  password: string;       // Base64 or plain (use credentials.ts helper)
  tables: {
    eventData: string;      // "m_event_data"
    shipmentHeader: string; // "shp_hdr"
    shipmentLines: string;  // "shp_li" or "shp_dtl" (TBD)
    orderHeader?: string;   // "order_hdr" (TBD)
    orderDetail?: string;   // "order_dtl" (TBD)
  };
}
```

❌ **Knowledge Gap**: Database connection details (host, port, service, username, password) not documented for any environment. Need stakeholder input or access to environment config files.

### Integration with Existing Environment Configs

Existing `order-integration/*.json` files contain environment configs. Add `database` section:

```json
{
  "name": "APP10_OCI",
  "orderIntegrationUrl": "http://localhost:8080",
  "wmsUrl": "https://wms-app10.macys.com",
  "database": {
    "host": "oracle-app10.macys.com",
    "port": 1521,
    "service": "OSM10",
    "schema": "osmmbprdm",
    "username": "wms_test",
    "password": "base64encodedpassword"
  },
  "jms": {
    "host": "tibco-app10.macys.com",
    "port": 7222,
    "topic": "wms.orders.app10"
  }
}
```

---

## Error Scenarios and Diagnostics

### Scenario 1: Event Processing Failure (status = 99)

**Symptom**: `m_event_data` has `business_id` with `status = 99`

**Cause** (possible):
- Order validation failed (invalid data)
- Business rule violation (e.g., invalid route attribute)
- Downstream service unavailable

**Diagnosis**:
1. Query event details:
   ```sql
   SELECT * FROM osmmbprdm.m_event_data WHERE business_id = '...' AND status = 99;
   ```
2. ❌ **Knowledge Gap**: Does `m_event_data` have an `error_message` or `error_code` column? If so, use it for diagnostics.
3. Check ao.jar output logs for validation errors
4. Review order data against business rules

**Resolution**:
- Fix order data based on error details
- Repost order with corrected data
- If persistent, escalate to OMS team

---

### Scenario 2: Shipment Not Created

**Symptom**: `m_event_data` shows success (`status IN (90, 98, 0)`) but `shp_hdr` has no record

**Cause** (possible):
- Shipment creation logic failed after event processing
- Timeout (processing still in progress)
- Data mapping error

**Diagnosis**:
1. Verify event status is truly success
2. Check if shipment creation is still pending (increase polling timeout)
3. Check OMS/shipment service logs

**Resolution**:
- Increase polling timeout to 180s or 300s
- Investigate shipment creation service health

---

### Scenario 3: Line Item Mismatch

**Symptom**: `shp_li` has fewer/more items than order

**Cause** (possible):
- Line item transformation error
- Data loss during processing
- Duplicate line item insertion

**Diagnosis**:
1. Query line items and compare against expected count
2. ❌ **Knowledge Gap**: Query `order_dtl` table to verify source data accuracy

**Resolution**:
- Investigate line item mapping logic
- Log detailed report with actual vs. expected counts

---

### Scenario 4: Database Connection Timeout

**Symptom**: DB query fails with connection timeout

**Cause** (possible):
- Database server down
- Network issue (firewall, routing)
- Invalid credentials

**Diagnosis**:
1. Test connectivity: `telnet <db-host> <db-port>`
2. Test credentials with SQL client
3. Verify environment config

**Resolution**:
- Contact infra team if network issue
- Verify credentials with DBA

---

### Scenario 5: Polling Timeout (No Records Found)

**Symptom**: Polling loop exceeds `maxWaitMs` without finding records

**Cause** (possible):
- Processing delay (system overload)
- Order never reached processing stage
- Wrong reservation number

**Diagnosis**:
1. Verify reservation number is correct
2. Query all tables manually
3. Check system health

**Resolution**:
- Increase timeout
- Retry order posting

---

## Integration with Existing Automation

### Current Project Structure

From `wms-e2e-automation/`:
- **`order-integration/`** — Java tool (`ao.jar`) for order posting
- **`e2e/tests/order-integration/`** — UI-based order submission tests
- **`e2e/assertions/order-creation.assertions.ts`** — Order creation assertions

### New Components Needed

#### 1. Database Client Utility

**File**: `e2e/utils/db-client.ts`

**Purpose**: Oracle DB connection management

**Functions**:
```typescript
export async function connectToDB(environment: string): Promise<DBConnection>;
export async function executeQuery(connection: DBConnection, query: string): Promise<any[]>;
export async function closeConnection(connection: DBConnection): Promise<void>;
export async function pollQuery<T>(connection: DBConnection, query: string, condition: (rows: any[]) => boolean, options: { maxWaitMs: number; intervalMs: number }): Promise<T>;
```

---

#### 2. Database Validation Assertions

**File**: `e2e/assertions/order-integration-db.assertions.ts`

**Functions**:
```typescript
export async function assertEventProcessing(connection: DBConnection, reservationNumbers: string[], options?: { timeoutMs?: number }): Promise<EventValidationResult[]>;
export async function assertShipmentHeader(connection: DBConnection, reservationNumbers: string[], orderTypes: string[], options?: { timeoutMs?: number }): Promise<ShipmentValidationResult[]>;
export async function assertLineItems(connection: DBConnection, reservationNumbers: string[], expectedItemCounts: number[], options?: { timeoutMs?: number }): Promise<LineItemValidationResult[]>;
export async function assertFullIntegration(connection: DBConnection, orders: OrderSubmissionResult[]): Promise<IntegrationValidationReport>;
```

---

#### 3. Database Connection Fixture

**File**: `e2e/fixtures/db-connection.fixture.ts`

```typescript
import { test as base } from '@playwright/test';
import { connectToDB, closeConnection } from '../utils/db-client';

export const test = base.extend<{ dbConnection: DBConnection }>({
  dbConnection: async ({ environment }, use) => {
    const connection = await connectToDB(environment.name);
    await use(connection);
    await closeConnection(connection);
  }
});
```

---

### Test Flow Example

**File**: `e2e/tests/order-integration/batch-order-db-validation.spec.ts`

```typescript
import { test, expect } from '../../fixtures';
import { postOrders } from '../../utils/order-posting';
import { assertEventProcessing, assertShipmentHeader, assertLineItems } from '../../assertions/order-integration-db.assertions';

test.describe('Batch Order Database Validation', () => {
  test('Post 10 CO orders and validate full DB integration @smoke', async ({ environment, dbConnection }) => {
    // Step 1: Post 10 orders
    const orders = await postOrders(environment, { count: 10, type: 'CO', profile: 'co-alaska' });
    const reservationNumbers = orders.map(o => o.reservationNumber);
    const itemCounts = orders.map(o => o.itemCount);
    const orderTypes = orders.map(o => o.orderType);
    
    // Step 2: Validate event processing
    const eventResults = await assertEventProcessing(dbConnection, reservationNumbers, { timeoutMs: 60000 });
    for (const result of eventResults) {
      expect(result.status, `Event for ${result.reservationNumber}`).toBe('success');
    }
    
    // Step 3: Validate shipment creation
    const shipmentResults = await assertShipmentHeader(dbConnection, reservationNumbers, orderTypes, { timeoutMs: 120000 });
    for (const result of shipmentResults) {
      expect(result.exists, `Shipment for ${result.reservationNumber}`).toBe(true);
    }
    
    // Step 4: Validate line items
    const lineItemResults = await assertLineItems(dbConnection, reservationNumbers, itemCounts, { timeoutMs: 120000 });
    for (const result of lineItemResults) {
      expect(result.countMatch, `Line items for ${result.reservationNumber}`).toBe(true);
    }
    
    // Step 5: Report summary
    console.log(`✓ 10/10 orders integrated successfully`);
  });
});
```

---

## Knowledge Gaps Summary

All knowledge gaps flagged with ❌ throughout this document:

### Critical (Blocking Implementation)

1. **Order Table Schema** — Table names, columns, primary keys for `order_hdr` and `order_dtl`
2. **Database Connection Credentials** — Host, port, service, username, password for all environments
3. **Status Code Semantics** — What do status codes 90, 98, 0 mean?

### High Priority (Limits Validation Depth)

4. **Full Schema for `m_event_data`** — All columns (error_message, error_code, event_type, timestamp)
5. **Full Schema for `shp_hdr`** — All columns (shipment status, dates, carrier, address)
6. **Full Schema for `shp_li`/`shp_dtl`** — All columns (item_id, upc, quantity, location)
7. **Table Name Clarification** — Is it `shp_li` or `shp_dtl`?
8. **Reservation-to-Fulfillment Relationship** — 1:1, 1:many, or many:1?

### Medium Priority (Improves Robustness)

9. **Typical Processing Times** — Actual data on event/shipment processing duration
10. **Error Message Columns** — Where are error details stored when status = 99?
11. **Intermediate Tables** — Are there tables between `m_event_data` and `shp_hdr`?

---

## Stakeholder Questions

Before implementation:

1. **Confirm order table names**: Are they `osmmbprdm.order_hdr` and `osmmbprdm.order_dtl`?
2. **Provide full schema** for all 5 tables (m_event_data, shp_hdr, shp_li/shp_dtl, order_hdr, order_dtl)
3. **Clarify status code meanings**: What do values 90, 98, 0, 99 represent?
4. **Provide database credentials** for all environments
5. **Confirm typical processing times** from production data
6. **Clarify reservation-fulfillment relationship**: 1:1 or 1:many?

---

## Implementation Checklist

- [ ] Obtain full schemas for all 5 tables
- [ ] Get database credentials for all environments
- [ ] Clarify status code meanings
- [ ] Create `db-client.ts` utility
- [ ] Create `order-integration-db.assertions.ts`
- [ ] Create `db-connection.fixture.ts`
- [ ] Add database config to environment JSON files
- [ ] Write batch validation spec
- [ ] Write individual validation spec
- [ ] Test polling logic with real data
- [ ] Document actual processing times
- [ ] Create error scenario tests

---

## References

- [Order Creation Module](order-creation.md) — UI flows, ao.jar usage
- [Knowledge Base Index](index.md) — System landscape
- User requirements — March 24, 2026

---

**Document Status**: 🚧 **DRAFT — Pending Schema Documentation** 🚧

**Next Steps**:
1. Schedule meeting with OMS/DB team
2. Obtain schemas and credentials
3. Update this document with confirmed structures
4. Proceed with implementation

---
