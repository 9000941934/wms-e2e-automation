# Module: Apollo Sanity Testing

> **Source**: MCP exploration and refined test case document (Apollo-Sanity_TestCases_Refined.md)
> **Last updated**: 2026-03-24
> **Purpose**: Pre-test sanity validation gate across Apollo, Proteus, Talos, and Atlas applications

---

## Module Overview

Apollo Sanity Testing is a **cross-application validation suite** that verifies critical infrastructure and navigation paths before running comprehensive E2E tests. Unlike module-specific tests (Waving, Picking, etc.), this is a **pre-flight check** that ensures:

- Authentication and session management work across all WMS applications
- Application navigation (Apollo → Proteus/Talos/Atlas) is functional
- Critical submenus load without errors
- Inquiry operations with advanced search are accessible
- Database-UI integration is operational
- Logout and access control mechanisms function correctly

**Critical distinction**: This is **not a functional test suite** for Apollo, Proteus, Talos, or Atlas features. It validates **accessibility and navigation only** — ensuring the testing environment is ready for deeper functional testing.

---

## System Architecture

### Application Landscape

```
┌─────────────────────────────────────────────────────────────────┐
│                           APOLLO                                 │
│                  (Application Selector Hub)                      │
│              http://lnoasxsapw0002:8080/MSTWMWeb                │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │   PROTEUS    │  │    TALOS     │  │    ATLAS     │          │
│  │  :8080       │  │   :8380      │  │    :TBD      │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
│         │                 │                  │                   │
│    (Waving/Picking)  (Inquiry/Orders)  (Configuration)         │
└─────────────────────────────────────────────────────────────────┘
```

| Application | Host (APP08_OCI) | Port | Context Root | Role |
|-------------|------------------|------|--------------|------|
| **Apollo** | lnoasxsapw0002 | 8080 | `/MSTWMWeb` | Authentication hub & application selector |
| **Proteus** | lnoasxsprw0002 | 8080 | `/proteus` | Waving, picking, replenishment operations |
| **Talos** | lnoasxstlw0010 | 8380 | `/GUI` | Package/shipment/tote inquiry, customer orders |
| **Atlas** | TBD | TBD | TBD | Configuration and maintenance menus |

> **Environment Note**: Test case document references APP08_OCI URLs. Pattern should be environment-configurable using `environments.ts`. Host names and ports may differ per environment.

### Session Management

Apollo uses a **token-based SSO mechanism** to establish cookies across multiple application hosts. See [wms-authentication.md](wms-authentication.md) for cookie seeding implementation details.

**Key Challenge**: Applications run on different hosts (`lnoasxsapw0002`, `lnoasxsprw0002`, `lnoasxstlw0010`). Cookies set during Apollo login are not automatically available to Proteus/Talos/Atlas.

**Solution**: Manual DevTools workaround documented in test cases requires opening console `/cookie/create` error URLs in new tabs. For automation, use programmatic cookie injection via `cookieSeeding.ts`.

---

## Prerequisites

### 1. Authentication

**Entry**: `http://{apolloHost}:{apolloPort}/MSTWMWeb/login/auth`

| Requirement | Details |
|-------------|---------|
| Valid credentials | User must have access to Apollo, Proteus, Talos, and Atlas |
| Network access | All application hosts must be reachable from test environment |
| Browser capability | DevTools access required for manual cookie creation workaround |

### 2. Session Cookie Establishment

**Manual Process** (Per Test Case Document):
1. Login to Apollo
2. Open Browser DevTools (F12) → Console tab
3. Observe XMLHttpRequest errors for URLs containing `/cookie/create`
4. Right-click each errored URL → "Open in new tab"
5. Close cookie creation tabs
6. Refresh Apollo page

**Automation Process** (Recommended):
```typescript
// After login
await seedCookiesForAllApps(page, '/apolloMenu/token', {
  logLevel: 'info',
  perUrlTimeoutMs: 15000,
  postGotoIdleMs: 3000,
  probeOriginsAfterSeeding: true,
  expectedCookieName: 'JSESSIONID'
});
```

### 3. Test Data Requirements

| Data Type | Source | Example | Usage |
|-----------|--------|---------|-------|
| Package ID | Talos system, status: Printed → Shipped | PKG123456 | Package Inquiry validation |
| Shipment ID | Talos system, status: Created → Shipped | SHIP789012 | Shipment Inquiry validation |
| Tote ID | Talos system, status: Created → Inducted | TOTE345678 | Tote Inquiry validation |
| Reservation ID | RETURN_TRANSACTION_STATUS table, status < 50 | RES123456 | Customer Order DB-UI validation |

### 4. Database Connectivity (For Customer Order Validation)

**Table**: `RETURN_TRANSACTION_STATUS`

**Query Pattern**:
```sql
SELECT * FROM RETURN_TRANSACTION_STATUS 
WHERE status < 50 
ORDER BY [timestamp_column] DESC 
LIMIT 1
```

**Required Fields**: Reservation number (or order identifier), status value

**Knowledge Gap**: Exact table schema, column names, and timestamp field name not documented. Need clarification from stakeholders.

---

## UI Flows

### Flow 1: Authentication & Session Establishment

**Entry**: `http://{apolloHost}:{apolloPort}/MSTWMWeb/login/auth`

**Steps**:
1. Navigate to login page
2. Enter username in "Username" field
3. Enter password in "Password" field
4. Click "Submit" button
5. **Assert**: Redirect to `http://{apolloHost}:{apolloPort}/MSTWMWeb/`
6. **Assert**: Welcome message displays "WELCOME: [Username]"
7. **Manual/Automated**: Establish session cookies (see Prerequisites section 2)
8. **Assert**: No critical console errors after cookie establishment

**Exit**: Apollo home page with active session across all applications

**Data Consumed**: User credentials

**Data Produced**: Session cookies for Apollo, Proteus, Talos, Atlas hosts

---

### Flow 2: Multi-Application Navigation

**Entry**: Apollo home page with active session

**Navigation Model**: Dropdown-based selection (NOT hover menus)

#### Navigate to Proteus

1. Click "Select an application" dropdown
2. **Assert**: Dropdown displays 9 applications: WAVELESS, PROTEUS, Storage Optimization, GEN_CONFIG, RTV, WPS, ATLAS, ARES, TALOS
3. Select "PROTEUS" from dropdown
4. **Assert**: Application dropdown updates to show "PROTEUS" as selected
5. Click "Select a menu" dropdown
6. **Assert**: Menu dropdown displays Proteus submenu options
7. **Assert**: Proteus application area loads without critical console errors

#### Navigate to Talos

1. Navigate back to Apollo home: `http://{apolloHost}:{apolloPort}/MSTWMWeb/`
2. Click "Select an application" dropdown
3. Select "TALOS" from dropdown
4. **Assert**: Application dropdown shows "TALOS" as selected
5. Click "Select a menu" dropdown
6. **Assert**: Menu dropdown displays Talos submenu options
7. **Assert**: Talos application area loads without critical console errors

#### Navigate to Atlas

1. Navigate back to Apollo home
2. Click "Select an application" dropdown
3. Select "ATLAS" from dropdown
4. **Assert**: Application dropdown shows "ATLAS" as selected
5. Click "Select a menu" dropdown
6. **Assert**: Menu dropdown displays Atlas configuration/maintenance menus
7. **Assert**: Atlas menu options are visible

**Data Handoff**: Application selection state maintained in dropdown UI

---

### Flow 3: Proteus Submenu Validation

**Entry**: Apollo home with PROTEUS selected

**Required Submenus** (6 total):
1. Picking Dashboard
2. Run Wave
3. Run WorkPlan
4. Proteus Administration
5. Work Plan Console - Automation
6. Run Replenishment

**Steps for Each Submenu**:
1. Click "Select a menu" dropdown
2. Select submenu from dropdown
3. **Assert**: Submenu page loads with expected URL pattern
4. **Assert**: Page displays appropriate heading/interface elements
5. **Assert**: No critical console errors
6. Navigate back to Apollo home (click home icon or navigate to `/MSTWMWeb/`)

**Validated URL Patterns**:
- Picking Dashboard: `http://{proteusHost}:{proteusPort}/proteus/pickingDashboard/list`
- Others: TBD (not explicitly documented in test cases)

**Validation Scope**: Landing page load only. Deeper functionality (form submission, data manipulation) is NOT in scope for sanity testing.

---

### Flow 3.5: Atlas Manifest Package Search

**Entry**: Apollo home with ATLAS selected

**URL**: `http://{atlasHost}:{atlasPort}/AtlasGUI/manifestPackage` (inferred)

**Database Query** (Pre-Flight):
```sql
SELECT package_nbr 
FROM m_package 
WHERE status = 20  -- Packed status
FETCH FIRST 1 ROWS ONLY
```

**Steps**:
1. Select "ATLAS" from "Select an application" dropdown
2. Select "Manifest Package" from "Select a menu" dropdown
3. **Assert**: Manifest Package page loads
4. Execute DB query to get a valid packed package
5. Enter package number from DB in package search field (`name="packageNbr"`)
6. **Auto-Population**: Once the package number is entered/scanned, data will auto-populate. **No need to press Enter or click Search button**.
7. **Assert**: Package data section loads with content (wait for auto-population to complete)
8. **Assert**: Package details are visible (non-empty content)
9. **Assert**: No critical console errors

**UI Elements** (Manifest Package Screen):

| Element | Locator Strategy | Type | Notes |
|---------|-----------------|------|-------|
| Package search field | `name="packageNbr"` or `getByLabel(/package/i)` | Input | Primary search field; triggers auto-population on input/blur |
| Search button | `getByRole('button', { name: /search/i })` | Button | **NOT USED** - data auto-populates on package number entry |
| Package data section | `.package-details` or `[class*="detail"]` | Container | Appears after auto-population completes |
| Page heading | `getByRole('heading', { name: /manifest.*package/i })` | Heading | Page title |

**Implementation Notes (Auto-Population)**:

✅ **CORRECTED PER USER FEEDBACK (2026-04-07):**

The documentation is CORRECT: **No Enter key press is needed**. Data auto-populates when the package number is entered.

**Environment Details:**
- Apollo: `http://lnoasxsapw0005:8080/MSTWMWeb` (APP10_OCI)
- Atlas: `http://lnoasxsalw0002:8580/AtlasGUI` (APP10_OCI)
- Database: `WMSTS10FDB`, user `MSTGYPRD`

**Technical Flow:**
1. Initial page: `/MSTManifest/index`
2. Package field: `id="packageNbr"` ✅ CONFIRMED via MCP
3. User action: Scan/type package number
4. Auto-trigger: Field blur or input events trigger AJAX data fetch
5. Data population: Fields populate in-place (no page navigation)

**Correct Implementation:**
```typescript
// Type package number character-by-character (triggers input events)
await packageField.type(packageId, { delay: 50 });
// Blur field to trigger auto-population
await packageField.blur();
// Wait for network idle (AJAX call)
await page.waitForLoadState('networkidle', { timeout: 15000 });
// Wait for DOM updates
await page.waitForTimeout(2000);
```

**Key Principle**: Do NOT press Enter or click Search button. The field has JavaScript event handlers (onInput, onBlur, or onChange) that automatically fetch and populate data.

---

### Flow 4: Talos Package Inquiry with Advanced Search

**Entry**: Apollo home with TALOS selected

**URL**: `http://{talosHost}:{talosPort}/GUI/WMPackage/index?mainMenuValue=TALOS&subMenu=Package%20Inquiry&menuText=TALOS`

**Database Query** (Pre-Flight):
```sql
SELECT PACKAGE_NBR 
FROM M_PACKAGE 
WHERE status >= 20 AND status <= 90  -- Packed or higher (PRINTED=20, SHIPPED=90)
ORDER BY DBMS_RANDOM.VALUE  -- Random package selection
FETCH FIRST 1 ROWS ONLY
```

**Implementation**: Queries database for random valid package. Falls back to static package `10000000000059000085` if DB connection fails.

**Steps**:
1. Select "TALOS" from "Select an application" dropdown
2. Select "Package Inquiry" from "Select a menu" dropdown
3. **Assert**: Package Inquiry screen loads with heading " Search Screen" (note: leading space)
4. **Optional**: Adjust "From Status" and "To Status" dropdowns to set status range filter
5. Enter package number from DB in "Enter Package" field
6. Click "Search" button
7. **Assert**: Results grid displays with at least one row
8. **Assert**: Results grid contains the searched package number
9. **Assert**: Package row shows correct status, shipment, and other details
10. **Assert**: Pagination shows "Page 1 of X, View 1-Y of Z"

**UI Elements** (Package Inquiry Search Screen):

| Element | Locator Strategy | Type | Notes |
|---------|-----------------|------|-------|
| Page heading | `getByRole('heading', { name: / Search Screen/ })` | Heading | Note: leading space in text |
| Enter Package | `getByRole('textbox', { name: 'Enter Package' })` | Input | Primary search field |
| Enter Work Plan | `getByRole('textbox', { name: 'Enter Work Plan' })` | Input | Optional search field |
| Enter Shipment | `getByRole('textbox', { name: 'Enter Shipment' })` | Input | Optional search field |
| Enter Location | `getByRole('textbox', { name: 'Enter Location' })` | Input | Optional search field |
| Enter Chute | `getByRole('textbox', { name: 'Enter Chute' })` | Input | Optional search field |
| Enter Tote Number | `getByRole('textbox', { name: 'Enter Tote Number' })` | Input | Optional search field |
| Enter Reference Tote Number | `getByRole('textbox', { name: 'Enter Reference Tote Number' })` | Input | Optional search field |
| Enter Reservation Number | `getByRole('textbox', { name: 'Enter Reservation Number' })` | Input | Optional search field |
| Enter Pick Label | `getByRole('textbox', { name: 'Enter Pick Label' })` | Input | Optional search field |
| Ship Via | `getByLabel('Ship Via')` | Combobox | 82 shipping options (FEDEX, UPS, USPS variants) |
| From Status | `getByLabel('From Status')` | Combobox | Default: "Printed", Options: Not Printed through Soft Purge (12 total) |
| To Status | `getByLabel('To Status')` | Combobox | Default: "Packed", Options: Not Printed through Soft Purge (12 total) |
| Clear button | `getByRole('button', { name: 'Clear' })` | Button | Resets all search fields |
| Search button | `getByRole('button', { name: 'Search' })` | Button | Executes search query |
| Display Columns button | `getByRole('button', { name: /Display Columns/i })` | Button | Opens column visibility dialog |

**Results Grid Columns** (15 total):

1. Checkbox (select row)
2. Package (clickable link to detail page)
3. Status
4. Total Quantity
5. Work Plan
6. Work Plan Status
7. Work Type
8. Packing Station
9. Cubby Location
10. Shipment (clickable link to shipment detail page)
11. Ship Via
12. Location
13. Tracking Number
14. Chute
15. Tote
16. Reference Tote

**Bottom Action Buttons** (8 total):
- View Header
- View Details
- Cancel
- View Invoice
- Print Invoice
- View Shipment Label
- Print Shipment Label
- View WorkLog

**Pagination Controls**:
- Page number textbox (editable)
- First/Previous/Next/Last navigation buttons
- Results per page dropdown (20/50/100)
- "View X - Y of Z" results counter

**Implementation Notes**:

✅ **CONFIRMED VIA MCP (2026-04-07):**

1. **Search Behavior**: Click "Search" button triggers query, page reloads showing results
2. **Status Range Filter**: Defaults to "Printed" → "Packed", adjustable to any range
3. **Results Grid**: Displays immediately below search form (no new page navigation)
4. **Package Links**: Package number and Shipment are clickable links to detail pages
5. **Empty Tote Field**: Tote column may be empty (shows clickable link with empty href)

**Environment Details:**
- Apollo: `http://lnoasxsapw0005:8080/MSTWMWeb` (APP10_OCI)
- Talos: `http://lnoasxstlw0001:8380/GUI` (APP10_OCI)
- Database: `WMSTS10FDB`, user `MSTGYPRD`

**Technical Flow:**
1. Initial page: `/GUI/WMPackage/index?mainMenuValue=TALOS&subMenu=Package%20Inquiry&menuText=TALOS`
2. User fills search criteria
3. Click Search → POST request → page reloads
4. Results URL: `/GUI/WMPackage/index` (query params removed)
5. Results grid populates in same page structure

**Correct Implementation:**
```typescript
// Navigate to Package Inquiry
await apolloAuth.homePage.selectApplication('TALOS');
await apolloAuth.homePage.selectMenu('Package Inquiry');

// Wait for page load
await page.waitForLoadState('networkidle');
await expect(page.getByRole('heading', { name: / Search Screen/ })).toBeVisible();

// Optional: Set status range
await page.getByLabel('To Status').selectOption('Shipped');

// Enter package number
await page.getByRole('textbox', { name: 'Enter Package' }).fill(packageNumber);

// Execute search
await page.getByRole('button', { name: 'Search' }).click();
await page.waitForLoadState('networkidle');

// Verify results grid
const resultsGrid = page.locator('grid').first();
await expect(resultsGrid).toBeVisible();

// Verify specific package appears
const packageCell = resultsGrid.getByRole('gridcell', { name: packageNumber, exact: true });
await expect(packageCell).toBeVisible();
```

**Validation Scope**: Search form submission and results grid verification. Detail page navigation (clicking package/shipment links) is NOT in scope for sanity testing.

**Original assumption below for reference:**

The package search field has event handlers that trigger automatic data loading when a package number is entered. To properly trigger this behavior in automated tests:

1. **Use `type()` instead of `fill()`**: Character-by-character typing triggers 'input' events
2. **Trigger blur event**: `await field.blur()` ensures any onBlur handlers fire
3. **Wait for network idle**: Auto-population typically makes AJAX calls
4. **Wait for DOM updates**: Additional short delay for content rendering
5. **Do NOT click search button**: This interferes with or duplicates the auto-population

**Example Implementation**:
```typescript
await packageSearchField.clear();
await packageSearchField.type(packageId, { delay: 100 });
await packageSearchField.blur();
await page.waitForLoadState('networkidle', { timeout: 10000 });
await page.waitForTimeout(1000); // DOM update delay
```

**Data Consumed**: 
- Package number from `m_package` table (status = 20)

**Data Produced**: 
- Package details displayed in UI

**Validation Focus**: 
- DB-driven test data (not hardcoded)
- Auto-population behavior verification (not manual search)
- Clear failure messages when package data doesn't auto-load

**Assertion Strategy**:

| Assertion | Method | Expected Result | Failure Message |
|-----------|--------|-----------------|-----------------|
| Package query returns data | DB query result count > 0 | At least 1 package with status 20 | "No packed packages found in database (status=20)" |
| Package data auto-populates | Wait for package data section to appear + verify content | Content length > 0 within 10-15s timeout | "Package data did not auto-populate for package: {packageNbr}" |
| No critical console errors | Console error filter | No new errors | "Console errors detected during Atlas navigation" |

**Common Issues & Diagnostics**:

| Issue | Possible Causes | Diagnostic Steps |
|-------|----------------|------------------|
| Package number not appearing in field | Field locator incorrect, field disabled, timing issue | Verify field is visible, check field value after type(), take screenshot |
| Data does not auto-populate | Input/blur events not firing, AJAX call failed, package not found | Check network tab for AJAX calls, verify package exists in DB with status=20, increase timeout |
| Clicking search button interferes | Auto-population and manual search conflict | Remove search button click from implementation |

**Knowledge Gaps**:
- Exact DOM structure of package details section
- Field labels and values displayed
- Loading indicators or progress states during auto-population
- Specific event handlers (onInput, onBlur, onChange) that trigger auto-population

---

### Flow 4: Talos Package Inquiry with Advanced Search

**Entry**: Apollo home with TALOS selected

**URL**: `http://{talosHost}:{talosPort}/GUI/WMPackage/index`

**Steps**:
1. Select "Package Inquiry" from "Select a menu" dropdown
2. **Assert**: Page displays "Search Screen" heading
3. **Assert**: Search fields visible: "Enter Package", "Enter Work Plan", "Enter Shipment", etc.
4. **Assert**: "Advanced Search Criteria" section visible
5. Locate "From Status" dropdown
6. **Assert**: Default value = "Printed"
7. Click "To Status" dropdown
8. **Assert**: Dropdown displays status options: Not Printed, Printed, Incomplete, Sorted, In Packing, Packed, Weighed, Manifested, Loaded on truck, Shipped, Cancelled, Soft Purge
9. **Note**: Default "To Status" = "Packed" (must change to "Shipped" for AC6a requirement)
10. Select "Shipped" from "To Status" dropdown
11. Click "Search" button
12. **Assert**: Results grid populates with packages
13. **Assert**: Grid columns: Package, Status, Total Quantity, Work Plan, Work Plan Status, Work Type, Packing Station, Cubby Location, Shipment, Ship Via, Location, Tracking Number, Chute, Tote, Reference Tote
14. **Assert**: All result rows show Status between "Printed" and "Shipped"

**Package ID Lookup**:
15. Enter valid package ID in "Enter Package" field
16. Click "Search" or press Enter
17. **Assert**: Results grid displays row with exact package ID
18. **Assert**: Package status is within "Printed" to "Shipped" range
19. **Assert**: No unhandled console errors (pre-existing cookie errors acceptable)

**Data Consumed**: Package ID with status in valid range

**Data Produced**: Package inquiry results (grid data)

**Known Issue**: Advanced search default mismatch — "To Status" defaults to "Packed" instead of "Shipped" per AC6a. Requires manual adjustment.

---

### Flow 5: Talos Shipment Inquiry with Advanced Search

**Entry**: Apollo home with TALOS selected

**URL**: `http://{talosHost}:{talosPort}/GUI/WMShipment/index?mainMenuValue=TALOS&subMenu=Shipment%20Inquiry&menuText=TALOS`

**Database Query** (Pre-Flight):
```sql
SELECT SHIPMENT_NUMBER 
FROM M_SHIPMENT 
WHERE STATUS IN ('CREATED', 'WAVED', 'PICKED')
ORDER BY CREATE_DATE DESC
FETCH FIRST 1 ROWS ONLY
```

**Implementation**: Queries database for recent shipment. Falls back to static shipment `FO40152707` if DB connection fails.

**Steps**:
1. Select "TALOS" from "Select an application" dropdown
2. Select "Shipment Inquiry" from "Select a menu" dropdown
3. **Assert**: Shipment Inquiry screen loads with heading " Search Screen" (note: leading space)
4. **Optional**: Adjust "From Status" and "To Status" dropdowns to set status range filter
5. Enter shipment number from DB in "Enter Shipment" field
6. Click "Search" button
7. **Assert**: Results grid displays with at least one row
8. **Assert**: Results grid contains the searched shipment number
9. **Assert**: Shipment row shows correct status and details
10. **Assert**: Pagination shows "Page 1 of X, View 1-Y of Z"

**UI Elements** (Shipment Inquiry Search Screen):

| Element | Locator Strategy | Type | Notes |
|---------|-----------------|------|-------|
| Page heading | `getByRole('heading', { name: / Search Screen/ })` | Heading | Note: leading space in text |
| Enter Shipment | `getByRole('textbox', { name: 'Enter Shipment' })` | Input | Primary search field |
| Enter Work Plan | `getByRole('textbox', { name: 'Enter Work Plan' })` | Input | Optional search field |
| From Status | `getByLabel('From Status')` | Combobox | Default: "Created" |
| To Status | `getByLabel('To Status')` | Combobox | Default: "Shipped" |
| Clear button | `getByRole('button', { name: 'Clear' })` | Button | Resets all search fields |
| Search button | `getByRole('button', { name: 'Search' })` | Button | Executes search query |

**Results Grid Columns** (Expected based on M_SHIPMENT structure):

1. Checkbox (select row)
2. Shipment (clickable link to detail page)
3. Status
4. Work Plan
5. Work Plan Status
6. Customer Order Number
7. Ship Via
8. Total Packages
9. Total Quantity
10. Reservation Number

**Implementation Pattern**:
```typescript
// Navigate to Shipment Inquiry
await apolloAuth.homePage.selectApplication('TALOS');
await apolloAuth.homePage.selectMenu('Shipment Inquiry');

// Wait for page load
await page.waitForLoadState('networkidle');
await expect(page.getByRole('heading', { name: / Search Screen/ })).toBeVisible();

// Optional: Set status range
await page.getByLabel('From Status').selectOption('Created');
await page.getByLabel('To Status').selectOption('Shipped');

// Enter shipment number
await page.getByRole('textbox', { name: 'Enter Shipment' }).fill(shipmentNumber);

// Execute search
await page.getByRole('button', { name: 'Search' }).click();
await page.waitForLoadState('networkidle');

// Verify results
const resultsGrid = page.locator('grid').first();
await expect(resultsGrid).toBeVisible();

// Verify specific shipment appears
const shipmentLink = page.getByRole('link', { name: shipmentNumber, exact: true });
await expect(shipmentLink).toBeVisible();
```

**Validation Scope**: Search form submission and results grid verification. Detail page navigation is NOT in scope for sanity testing.

**⚠️ KNOWLEDGE GAP**: Exact results grid column names need MCP exploration confirmation.

---

### Flow 6: Talos Tote Inquiry with Advanced Search

**Entry**: Apollo home with TALOS selected

**URL**: `http://{talosHost}:{talosPort}/GUI/WMTote/index?mainMenuValue=TALOS&subMenu=Tote%20Inquiry&menuText=TALOS`

**Database Query** (Pre-Flight):
```sql
SELECT TOTE_NUMBER 
FROM M_TOTE 
WHERE STATUS IN ('CREATED', 'INDUCTED', 'CLOSED')
ORDER BY CREATE_DATE DESC
FETCH FIRST 1 ROWS ONLY
```

**Implementation**: Queries database for recent tote. Falls back to static tote `50000000500000606934` if DB connection fails.

**Steps**:
1. Select "TALOS" from "Select an application" dropdown
2. Select "Tote Inquiry" from "Select a menu" dropdown
3. **Assert**: Tote Inquiry screen loads with heading " Search Screen" (note: leading space)
4. **Optional**: Adjust "From Status" and "To Status" dropdowns to set status range filter
5. Enter tote number from DB in "Enter Tote Number" field
6. Click "Search" button
7. **Assert**: Results grid displays with at least one row
8. **Assert**: Results grid contains the searched tote number
9. **Assert**: Tote row shows correct status and details
10. **Assert**: Pagination shows "Page 1 of X, View 1-Y of Z"

**UI Elements** (Tote Inquiry Search Screen):

| Element | Locator Strategy | Type | Notes |
|---------|-----------------|------|-------|
| Page heading | `getByRole('heading', { name: / Search Screen/ })` | Heading | Note: leading space in text |
| Enter Tote Number | `getByRole('textbox', { name: 'Enter Tote Number' })` | Input | Primary search field |
| Enter Reference Tote Number | `getByRole('textbox', { name: 'Enter Reference Tote Number' })` | Input | Optional search field |
| Enter Work Plan | `getByRole('textbox', { name: 'Enter Work Plan' })` | Input | Optional search field |
| From Status | `getByLabel('From Status')` | Combobox | Default: "Created" |
| To Status | `getByLabel('To Status')` | Combobox | Default: "Inducted" |
| Clear button | `getByRole('button', { name: 'Clear' })` | Button | Resets all search fields |
| Search button | `getByRole('button', { name: 'Search' })` | Button | Executes search query |

**Results Grid Columns** (Expected based on M_TOTE structure):

1. Checkbox (select row)
2. Tote Number (clickable link to detail page)
3. Status
4. Reference Tote Number
5. Work Plan
6. Work Plan Status
7. Total Packages
8. Total Quantity
9. Location
10. Chute

**Implementation Pattern**:
```typescript
// Navigate to Tote Inquiry
await apolloAuth.homePage.selectApplication('TALOS');
await apolloAuth.homePage.selectMenu('Tote Inquiry');

// Wait for page load
await page.waitForLoadState('networkidle');
await expect(page.getByRole('heading', { name: / Search Screen/ })).toBeVisible();

// Optional: Set status range
await page.getByLabel('From Status').selectOption('Created');
await page.getByLabel('To Status').selectOption('Inducted');

// Enter tote number
await page.getByRole('textbox', { name: 'Enter Tote Number' }).fill(toteNumber);

// Execute search
await page.getByRole('button', { name: 'Search' }).click();
await page.waitForLoadState('networkidle');

// Verify results
const resultsGrid = page.locator('grid').first();
await expect(resultsGrid).toBeVisible();

// Verify specific tote appears
const toteLink = page.getByRole('link', { name: toteNumber, exact: true });
await expect(toteLink).toBeVisible();
```

**Validation Scope**: Search form submission and results grid verification. Detail page navigation is NOT in scope for sanity testing.

**⚠️ KNOWLEDGE GAP**: 
- Exact results grid column names need MCP exploration confirmation
- Tote status values ("Created", "Inducted", "Closed") need verification
- Whether status dropdown uses text labels or numeric codes

---

### Flow 7: Talos Customer Order with DB Validation

**Entry**: Apollo home with TALOS selected + Database connectivity

**URL Pattern**: `http://{talosHost}:{talosPort}/GUI/CustomerOrder/index` (inferred)

**Pre-Flight Database Query**:
```sql
SELECT * FROM RETURN_TRANSACTION_STATUS 
WHERE status < 50 
ORDER BY [timestamp_column] DESC 
LIMIT 1
```

**Steps**:
1. Execute DB query (automated step via SQL client)
2. Extract reservation number and status from query result
3. Select "Customer Order" from "Select a menu" dropdown in Talos
4. **Assert**: Page displays search fields for order/reservation lookup
5. Enter reservation number from DB query
6. Click "Search" or press Enter
7. **Assert**: Order details page loads with reservation/order information
8. **Assert**: UI reflects pre-shipped or in-progress state (status < 50 semantics)
9. **Cross-reference**: Key order attributes match DB record
10. **Assert**: No unhandled console errors

**Data Consumed**: Reservation ID from database, DB record for cross-validation

**Data Produced**: Customer order UI display data

**Validation Focus**: DB-UI consistency — ensuring what appears in UI matches source-of-truth database

**Knowledge Gaps**:
- RETURN_TRANSACTION_STATUS table schema
- Timestamp column name
- Semantic meaning of status < 50
- UI field mappings to DB columns

---

### Flow 8: Logout and Access Control

**Entry**: Any authenticated page in Apollo/Proteus/Talos/Atlas

**Steps**:
1. Click "LOGOUT" link in navigation header
2. **Assert**: User redirected to login page
3. **Assert**: URL = `http://{apolloHost}:{apolloPort}/MSTWMWeb/login/auth`
4. **Assert**: Page displays "Network Sign In" heading
5. Attempt to navigate back to Apollo home without logging in
6. **Assert**: Access denied — user remains on login page

**Data Consumed**: Active session

**Data Produced**: Session termination

---

### Flow 9: Error Recovery - Cookie Creation Failure

**Entry**: Apollo home without cookie establishment

**Steps**:
1. Navigate to Apollo home (authenticated but cookies not created)
2. **Assert**: Console errors visible for `/cookie/create` endpoints
3. Attempt to navigate to Proteus submenu
4. **Assert**: Submenu fails to load or functionality is limited
5. Open Browser DevTools (F12) → Console tab
6. Right-click first `/cookie/create` error URL → "Open in new tab"
7. Repeat for all remaining `/cookie/create` error URLs
8. Close all cookie creation tabs
9. Refresh page (F5)
10. Navigate to Proteus → select submenu
11. **Assert**: Submenu loads successfully
12. **Assert**: No new `/cookie/create` errors

**Validation Focus**: Error detection, manual recovery procedure, post-recovery functionality restoration

**Automation Note**: For automation, use programmatic cookie injection as documented in [wms-authentication.md](wms-authentication.md).

---

## Screens & Locators

### 1. WMS Login Page

| Element | Locator Strategy | Type |
|---------|-----------------|------|
| Page heading | `getByText('Network Sign In')` | Text |
| Username field | `getByLabel('Username')` or `getByRole('textbox', { name: /username/i })` | Input |
| Password field | `getByLabel('Password')` or `getByRole('textbox', { name: /password/i })` | Input |
| Submit button | `getByRole('button', { name: /submit/i })` | Button |

### 2. Apollo Home (Post-Login)

| Element | Locator Strategy | Type | Notes |
|---------|-----------------|------|-------|
| Welcome message | `getByText(/WELCOME:/i)` | Text | Contains username |
| Application selector | `page.locator('a:has-text("Select an application")')` | Chosen.js dropdown | Click container first |
| Application option | `page.locator('#application_menu_chosen >> text=PROTEUS')` | Dropdown item | Replace PROTEUS with target app |
| Menu selector | `page.locator('a:has-text("Select a menu")')` | Chosen.js dropdown | Appears after app selection |
| Logout link | `getByRole('link', { name: /logout/i })` | Link | Navigation header |

**Application Names** (9 total):
- WAVELESS
- PROTEUS
- Storage Optimization
- GEN_CONFIG
- RTV
- WPS
- ATLAS
- ARES
- TALOS

### 3. Proteus Submenu Selector

| Element | Locator Strategy | Type |
|---------|-----------------|------|
| Picking Dashboard | `page.locator('#subMenuSelect_chosen >> text=Picking Dashboard')` | Dropdown item |
| Run Wave | `page.locator('#subMenuSelect_chosen >> text=Run Wave')` | Dropdown item |
| Run WorkPlan | `page.locator('#subMenuSelect_chosen >> text=Run WorkPlan')` | Dropdown item |
| Proteus Administration | `page.locator('#subMenuSelect_chosen >> text=Proteus Administration')` | Dropdown item |
| Work Plan Console - Automation | `page.locator('#subMenuSelect_chosen >> text=Work Plan Console - Automation')` | Dropdown item |
| Run Replenishment | `page.locator('#subMenuSelect_chosen >> text=Run Replenishment')` | Dropdown item |

### 4. Talos Package Inquiry

| Element | Locator Strategy | Type | Notes |
|---------|-----------------|------|-------|
| Page heading | `getByText(/Search Screen/i)` | Text | |
| Enter Package field | `getByLabel(/Enter Package/i)` or `getByPlaceholder(/Enter Package/i)` | Input | Primary search |
| From Status dropdown | Locate within "Advanced Search Criteria" section | Dropdown | Default: "Printed" |
| To Status dropdown | Locate within "Advanced Search Criteria" section | Dropdown | Default: "Packed" |
| Search button | `getByRole('button', { name: /search/i })` | Button | |
| Results grid | Query by role or test ID | Grid | Contains 15 columns |

**Status Options** (12 total):
Not Printed, Printed, Incomplete, Sorted, In Packing, Packed, Weighed, Manifested, Loaded on truck, Shipped, Cancelled, Soft Purge

### 5. Talos Shipment/Tote Inquiry

Similar structure to Package Inquiry with:
- **Shipment**: "Enter Shipment" field, status range: Created → Shipped
- **Tote**: "Enter Tote Number" field, status range: Created → Inducted

### 6. Console (DevTools)

| Element | Detection Method | Type |
|---------|-----------------|------|
| Console tab | Browser DevTools (F12) | Panel |
| `/cookie/create` errors | Console log entries with XMLHttpRequest failures | Error entries |

**Error Detection Pattern**:
```typescript
const consoleErrors: string[] = [];
page.on('console', msg => {
  if (msg.type() === 'error') {
    consoleErrors.push(msg.text());
  }
});
const cookieErrors = consoleErrors.filter(err => err.includes('/cookie/create'));
```

---

## Assertion Strategies

### Authentication & Session

| Assertion | Method | Source |
|-----------|--------|--------|
| Login success | URL contains `/MSTWMWeb/` (not `/login/auth`) | `page.url()` |
| Welcome message | Text match: "WELCOME: [Username]" | `page.textContent()` |
| Console `/cookie/create` errors present (before seeding) | Console log contains XMLHttpRequest failures | Console listener |
| Console `/cookie/create` errors absent (after seeding) | No new errors after cookie establishment | Console listener |
| Session cookies established | Browser context has cookies for all app hosts | `context.cookies()` |

### Application Navigation

| Assertion | Method | Source |
|-----------|--------|--------|
| Application dropdown shows 9 apps | Dropdown options count = 9, contains expected names | `locator.count()`, `textContent()` |
| Application selection updates | Dropdown displays selected app name | Dropdown value |
| Menu dropdown appears | "Select a menu" dropdown is visible | `isVisible()` |
| No critical console errors | Filter console errors (exclude acceptable cookie errors) | Console listener |

### Proteus Submenu Accessibility

| Assertion | Method | Source |
|-----------|--------|--------|
| All 6 submenus present | Menu dropdown contains all 6 required items | Dropdown options |
| Submenu page loads | URL matches expected pattern for submenu | `page.url()` |
| Page heading visible | Expected heading text is displayed | `textContent()` |
| No critical console errors | Console errors checked post-navigation | Console listener |

### Talos Inquiry Operations

| Assertion | Method | Source |
|-----------|--------|--------|
| Page loads with correct URL | URL matches expected pattern | `page.url()` |
| Search fields present | Required input fields are visible | `isVisible()` |
| Advanced Search section visible | Section/container is present | `isVisible()` |
| Default dropdown values correct | From/To Status dropdowns show expected defaults | Dropdown values |
| Search executes | Results grid has rows after search | `locator.count() > 0` |
| Results filtered by status range | All grid rows have status within specified range | Grid cell value validation |
| Specific ID lookup | Grid contains row with entered ID | Grid cell value match |

### Customer Order with DB Validation

| Assertion | Method | Source |
|-----------|--------|--------|
| DB query returns data | Query result has rows | SQL result set |
| Reservation ID extracted | Non-null ID value from query | SQL column value |
| Status < 50 | Status column value in 0-49 range | SQL column value |
| Order details load in UI | Order page/section appears | Page content |
| UI reflects correct state | Status indicators match DB state semantics | UI status display |
| DB-UI consistency | Key fields match between DB and UI | Cross-reference validation |

### Logout & Access Control

| Assertion | Method | Source |
|-----------|--------|--------|
| Logout redirects to login | URL = login page after logout | `page.url()` |
| Login page displays | "Network Sign In" heading visible | `textContent()` |
| Protected pages inaccessible | Navigation to protected page redirects to login | Redirect behavior |

---

## Test Data Strategy

### Static Data

| Data Type | Value | Usage |
|-----------|-------|-------|
| Username | Valid WMS user | Authentication |
| Password | Valid password | Authentication |
| Application names | PROTEUS, TALOS, ATLAS | Navigation |
| Proteus submenus | 6 menu items | Accessibility validation |

### Dynamic Data (Environment-Dependent)

| Data Type | Status Range | Source | Usage |
|-----------|--------------|--------|-------|
| Package ID | Printed → Shipped | Talos system or test data API | Package Inquiry |
| Shipment ID | Created → Shipped | Talos system or test data API | Shipment Inquiry |
| Tote ID | Created → Inducted | Talos system or test data API | Tote Inquiry |
| Reservation ID | status < 50 | RETURN_TRANSACTION_STATUS table | Customer Order validation |

**Recommended Approach for Sanity Tests**:

Use **live data query** before test execution to validate real system state:

```typescript
async function getValidPackageId(
  fromStatus: string, 
  toStatus: string
): Promise<string> {
  // Query Talos DB or API for package with status in range
  // Return first valid package ID
}
```

This ensures sanity tests verify actual system state, not isolated test data.

---

## Environment Configuration

### URL Pattern Structure

```typescript
interface ApolloSanityEnvironment {
  name: string;
  apollo: {
    host: string;
    port: number;
    baseUrl: string;         // http://{host}:{port}/MSTWMWeb
    loginUrl: string;        // {baseUrl}/login/auth
    homeUrl: string;         // {baseUrl}/
    tokenPath: string;       // /apolloMenu/token (for cookie seeding)
  };
  proteus: {
    host: string;
    port: number;
    baseUrl: string;         // http://{host}:{port}/proteus
  };
  talos: {
    host: string;
    port: number;
    baseUrl: string;         // http://{host}:{port}/GUI
  };
  atlas: {
    host: string;
    port: number;
    baseUrl: string;
  };
  database?: {
    host: string;
    port: number;
    service: string;
    username: string;
    password: string;
  };
}
```

### Example: APP08_OCI Configuration

```typescript
const APP08_OCI: ApolloSanityEnvironment = {
  name: 'APP08_OCI',
  apollo: {
    host: 'lnoasxsapw0002',
    port: 8080,
    baseUrl: 'http://lnoasxsapw0002:8080/MSTWMWeb',
    loginUrl: 'http://lnoasxsapw0002:8080/MSTWMWeb/login/auth',
    homeUrl: 'http://lnoasxsapw0002:8080/MSTWMWeb/',
    tokenPath: '/apolloMenu/token'
  },
  proteus: {
    host: 'lnoasxsprw0002',
    port: 8080,
    baseUrl: 'http://lnoasxsprw0002:8080/proteus'
  },
  talos: {
    host: 'lnoasxstlw0010',
    port: 8380,
    baseUrl: 'http://lnoasxstlw0010:8380/GUI'
  },
  atlas: {
    host: 'TBD',
    port: 0,
    baseUrl: 'TBD'
  }
};
```

**Knowledge Gap**: URLs and host/port combinations for other environments (INT, UAT, APP02, etc.) not documented. Only APP08_OCI details available from test case document.

---

## Known Issues & Workarounds

### 1. Cookie Creation Requires Manual DevTools Intervention

**Issue**: After login, console shows XMLHttpRequest errors for `/cookie/create` URLs. Applications (Proteus/Talos/Atlas) may not be fully accessible without manual cookie creation.

**Root Cause**: CORS-related session token propagation issue across different application hosts.

**Manual Workaround**:
1. Open DevTools (F12) → Console
2. Right-click each `/cookie/create` error URL
3. Select "Open in new tab"
4. Close tabs after cookies are created
5. Refresh Apollo page

**Automation Workaround**:
Use `cookieSeeding.ts` utility to programmatically inject cookies:

```typescript
await seedCookiesForAllApps(page, '/apolloMenu/token', {
  logLevel: 'info',
  perUrlTimeoutMs: 15000,
  postGotoIdleMs: 3000,
  probeOriginsAfterSeeding: true,
  expectedCookieName: 'JSESSIONID'
});
```

### 2. Package Inquiry Default "To Status" Mismatch

**Issue**: Package Inquiry page defaults to "To Status: Packed", but AC6a requires "To Status: Shipped".

**Workaround**: Explicitly set "To Status" to "Shipped" in test automation:

```typescript
await page.locator('[name="toStatus"]').selectOption('Shipped');
```

### 3. Navigation Model is Dropdown-Based, Not Hover

**Issue**: Test case language ("clicking on menu items") may imply hover menus, but actual UI uses Chosen.js dropdown selectors.

**Workaround**: Use dropdown interaction pattern:

```typescript
// Click container to open dropdown
await page.locator('a:has-text("Select an application")').click();
// Click option
await page.locator('#application_menu_chosen >> text=PROTEUS').click();
```

### 4. Acceptable vs. Critical Console Errors

**Issue**: Console will always show `/cookie/create` XMLHttpRequest errors even after cookies are established (old errors remain in log).

**Workaround**: Filter console errors by timestamp or only flag **new** errors after cookie seeding:

```typescript
const errorsBefore = consoleErrors.length;
await seedCookies(page);
const errorsAfter = consoleErrors.length;
const newErrors = errorsAfter - errorsBefore;
expect(newErrors).toBe(0); // No NEW errors
```

---

## Knowledge Gaps & Open Questions

### Database Integration

❌ **RETURN_TRANSACTION_STATUS table schema**: Column names, data types, primary key
❌ **Timestamp column name**: Used for `ORDER BY [timestamp_column] DESC`
❌ **Semantic meaning of status < 50**: What does this represent in business terms? (pre-shipped, in-progress, pending?)
❌ **UI field mappings**: Which Customer Order UI fields correspond to which DB columns?
❌ **Database connection details**: Host, port, service name, credentials for each environment

### URL Patterns

❌ **Proteus submenu URLs**: Only Picking Dashboard URL confirmed. Need URLs for Run Wave, Run WorkPlan, Proteus Administration, Work Plan Console - Automation, Run Replenishment
❌ **Talos inquiry URLs**: Shipment Inquiry, Tote Inquiry, Customer Order URLs inferred but not confirmed
❌ **Atlas submenu URLs**: No URLs documented for any Atlas menu items
❌ **Multi-environment URLs**: Only APP08_OCI URLs documented. Need patterns for INT, UAT, APP02, APP04, APP06, APP09, APP10, STRESS

### UI Elements

❌ **Exact locator IDs/names**: Many locators are inferred patterns. Need confirmation of actual HTML attributes for:
  - Advanced Search dropdown IDs/names (From Status, To Status)
  - Search field IDs (Enter Package, Enter Shipment, Enter Tote Number)
  - Results grid structure and column names
  - Customer Order search field label
❌ **Tote status values**: "Created" and "Inducted" are requirements but not observed in MCP exploration. Need confirmation of actual status values used in Tote Inquiry system.
❌ **Shipment status values**: "Created" and "Shipped" are requirements but not explicitly confirmed.
❌ **Atlas submenu options**: Which configuration/maintenance menus exist? What are their labels?

### Test Scope

❌ **Submenu validation depth**: Is landing page load sufficient, or should sanity tests verify deeper functionality (e.g., form submission, data operations)?
❌ **Cookie creation requirement**: Is DevTools manual process a temporary workaround or permanent requirement? Can it be automated via API or programmatic injection?
❌ **Test data management**: Should automation create its own test data, use existing production-like data, or consume test data from a centralized service?
❌ **Atlas-specific requirements**: User story mentions navigating to Atlas but doesn't specify which submenus to validate. What is the scope for Atlas testing?

### Automation Considerations

❌ **Cookie injection implementation**: Does `cookieSeeding.ts` support multi-host cookie establishment for Apollo/Proteus/Talos/Atlas? If not, what modifications are needed?
❌ **Serial vs. parallel execution**: Can sanity tests run in parallel, or must they be serial due to session/cookie dependencies?
❌ **Database access permissions**: Will test automation have direct DB read access, or must it use APIs/services?
❌ **Test data cleanup**: After sanity tests, should test data be cleaned up, or is it safe to leave inquiry results in place?

---

## Automation Implementation Notes

### Test Organization

**Recommended Structure**:

```
e2e/tests/apollo-sanity/
├── auth-and-session.spec.ts       # TC-001: Login, cookie seeding, logout
├── multi-app-navigation.spec.ts   # TC-001: Apollo → Proteus/Talos/Atlas
├── proteus-submenus.spec.ts       # TC-002: 6 Proteus submenu accessibility
├── talos-package-inquiry.spec.ts  # TC-003: Package Inquiry with advanced search
├── talos-shipment-inquiry.spec.ts # TC-004: Shipment Inquiry
├── talos-tote-inquiry.spec.ts     # TC-005: Tote Inquiry
├── talos-customer-order.spec.ts   # TC-006: Customer Order with DB validation
└── error-recovery.spec.ts         # TC-007: Cookie creation failure handling
```

### Page Object Model

**Recommended Page Objects**:

```
e2e/pages/apollo/
├── apollo-login.page.ts
├── apollo-home.page.ts
├── apollo-app-selector.page.ts
└── apollo-menu-selector.page.ts

e2e/pages/proteus/
├── proteus-picking-dashboard.page.ts
└── (other proteus submenu pages as needed)

e2e/pages/talos/
├── talos-package-inquiry.page.ts
├── talos-shipment-inquiry.page.ts
├── talos-tote-inquiry.page.ts
└── talos-customer-order.page.ts
```

### Fixtures

**Recommended Fixtures**:

```typescript
// e2e/fixtures/apollo-auth.fixture.ts
export const apolloAuthFixture = base.extend({
  authenticatedPage: async ({ page, environment }, use) => {
    await loginToApollo(page, environment);
    await seedCookiesForAllApps(page, '/apolloMenu/token');
    await use(page);
    await logoutFromApollo(page);
  }
});

// e2e/fixtures/apollo-test-data.fixture.ts
export const apolloTestDataFixture = base.extend({
  testData: async ({ environment }, use) => {
    const packageId = await getValidPackageId('Printed', 'Shipped');
    const shipmentId = await getValidShipmentId('Created', 'Shipped');
    const toteId = await getValidToteId('Created', 'Inducted');
    const reservationId = await getValidReservationId();
    await use({ packageId, shipmentId, toteId, reservationId });
  }
});
```

### Execution Recommendations

**Serial Execution**: Recommended for Apollo sanity tests due to session/cookie dependencies and cross-application state.

**Timeout**: 120s per test (following WMS Waving pattern)

**Retry Strategy**: No retries for sanity tests (if sanity fails, environment is not ready for E2E)

**Test Tagging**:

```typescript
test.describe('Apollo Sanity - Authentication', { tag: '@apollo-sanity @smoke @auth' }, () => {
  // ...
});
```

This allows selective execution:
```bash
npx playwright test --grep @apollo-sanity        # Run all Apollo sanity tests
npx playwright test --grep "@apollo-sanity.*@smoke" # Run smoke-level sanity only
```

---

## Success Criteria

Apollo Sanity suite PASSES when:

✅ User can authenticate successfully across all environments  
✅ Session cookies are established programmatically (or manually via DevTools)  
✅ All 3 applications (Proteus, Talos, Atlas) are accessible from Apollo  
✅ All 6 Proteus submenus load without critical errors  
✅ Talos Package Inquiry performs searches with advanced filters and returns valid results  
✅ Talos Shipment Inquiry performs searches with status range filters  
✅ Talos Tote Inquiry performs searches with status range filters  
✅ Talos Customer Order displays DB-consistent reservation data  
✅ Logout terminates session and enforces access control  
✅ Error recovery (cookie creation failure) can be performed and functionality restored  

Apollo Sanity suite FAILS when:

❌ Authentication fails or welcome message does not appear  
❌ Cookie creation cannot be completed (manually or programmatically)  
❌ Any of the 3 applications (Proteus, Talos, Atlas) is inaccessible  
❌ Any of the 6 Proteus submenus fails to load  
❌ Talos inquiry operations (Package/Shipment/Tote) return no results or incorrect results  
❌ Customer Order UI data does not match database records  
❌ Logout does not terminate session or protected pages remain accessible  
❌ Critical console errors occur during navigation (excluding acceptable `/cookie/create` errors)  

---

## Cross-Module Dependencies

- **wms-authentication.md**: Cookie seeding implementation for multi-host session establishment
- **waving.md**: References Proteus application and INT/UAT environment URLs
- **order-creation.md**: May share credential management patterns

---

## Stakeholder Clarifications Needed

Before implementation begins, seek clarification on:

1. **Cookie Creation Process**: Is DevTools manual process permanent, or can it be automated via API/programmatic injection?
2. **Database Access**: What are the connection details, credentials, and access permissions for RETURN_TRANSACTION_STATUS table in each environment?
3. **Test Data Management**: Should automation create test data, query live data, or consume from a test data service?
4. **Atlas Requirements**: Which Atlas submenus are in scope for sanity validation?
5. **Submenu Validation Depth**: Is landing page load sufficient, or should sanity tests verify form submission/data operations?
6. **Multi-Environment URLs**: Provide Apollo/Proteus/Talos/Atlas URLs for INT, UAT, APP02, APP04, APP06, APP09, APP10, STRESS environments
7. **Tote/Shipment Status Values**: Confirm actual status value names for Tote Inquiry (Created, Inducted) and Shipment Inquiry (Created, Shipped)
8. **RETURN_TRANSACTION_STATUS Schema**: Provide table schema, column names, and semantic meaning of status < 50

---

**Document Version**: 1.0  
**Created**: 2026-03-24  
**Status**: Knowledge gaps identified — awaiting stakeholder clarifications  
**Next Steps**: Review with stakeholders → Fill knowledge gaps → Proceed to WMS Test Planner for test plan generation
