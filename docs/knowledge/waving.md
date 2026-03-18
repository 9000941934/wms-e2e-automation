# Module: Waving

> **Source**: Playwright codegen recording of manual waving flow on PROTEUS.
> **Last updated**: 2026-03-17

Waving is a two-phase process:
1. **Run Wave** — creates a wave plan from shipment numbers
2. **Release Wave** — dispatches pick tasks to handheld devices via Picking Dashboard

---

## System

WMS Web Application (External) — PROTEUS module

| Environment | WMS Login URL | Proteus URL | Handheld URL |
|-------------|--------------|-------------|--------------|
| INT/UAT | `http://lnoasxsapw0005:8080/MSTWMWeb/login/auth` | `http://lnoasxsprw0003:8080/proteus/` | `http://lnoasxstlw0001:8280/HandHeld/mobile/idx` |

> WMS URLs are internal-only. Map environment → URL in `environments.ts` config.

---

## Screens & Locators

### 1. WMS Login (`/MSTWMWeb/login/auth`)

| Element | Locator |
|---------|---------|
| Username | `getByRole('textbox', { name: 'Username' })` |
| Password | `getByRole('textbox', { name: 'Password' })` |
| Submit | `getByRole('button', { name: 'Submit' })` |

### 2. Application & Menu Selection (Post-Login)

| Element | Locator | Notes |
|---------|---------|-------|
| App selector | `a:has-text("Select an application")` | Chosen.js dropdown |
| PROTEUS option | `#application_menu_chosen >> text=PROTEUS` | Inside chosen container |
| Menu selector | `a:has-text("Select a menu")` | Appears after app selection |
| Run WorkPlan | `#subMenuSelect_chosen >> text=Run WorkPlan` | Waving entry point |
| Picking Dashboard | `#subMenuSelect_chosen >> text=Picking Dashboard` | Wave release entry point |

> **Chosen.js note**: App and menu selectors are not standard `<select>` elements. They require a click-on-container → click-on-option pattern.

### 3. Run WorkPlan (`/proteus/runWorkPlan/list`)

| Element | Locator | Notes |
|---------|---------|-------|
| Wave type dropdown | `#filteredWaveType` | Options: `Singles`, others TBD |
| Wave description | `getByRole('textbox', { name: 'Enter Wave Description' })` | Use shipment number |
| Run by shipment radio | `#runByShipmentOption` | Check to enable shipment search |
| Shipment numbers input | `#shipmentNbrs` | Shipment number(s) to wave |
| Pick density checkbox | `#pickDensity` | Check before running wave |
| Run Wave button | `getByText('Run Wave', { exact: true })` | Triggers browser confirmation dialog |
| Confirmation dialog | Browser `dialog` event | Must dismiss/accept programmatically |
| Wave ID link | `getByRole('link', { name: '<waveId>' })` | e.g., `RW2603160036` — generated after run |
| Wave status cell | `getByRole('gridcell', { name: 'RUN WAVE' })` / `{ name: 'WAVE COMPLETED' }` | Status column in results grid |
| Work plan number | `#showWorkPlanNumber` or grid cell with numeric ID | e.g., `202407111816` — needed for Picking Dashboard |

### 4. Picking Dashboard (`/proteus/pickingDashboard/list`)

| Element | Locator | Notes |
|---------|---------|-------|
| Dashboard type dropdown | `#dashboardTypeId` | Must match wave type (e.g., `Singles`) |
| Search wave input | `#searchWave` | Format: `{workPlanNumber}001` |
| Search button | `getByRole('button', { name: 'Search' })` | |
| Wave radio button | `getByRole('radio')` | Select wave row before release |
| Release Wave button | `getByRole('button', { name: 'Release Wave' })` | |
| Confirm OK button | `getByRole('button', { name: 'Ok' })` | Confirmation dialog |
| Close button | `getByRole('button', { name: 'close' })` | Dismiss search results |
| Status cell | `getByRole('cell', { name: 'In Progress' })` | Post-release status |

---

## UI Flow

### Phase 1 — Run Wave (Run WorkPlan screen)

1. Login to WMS at `/MSTWMWeb/login/auth` (username, password, Submit)
2. Select application: `PROTEUS`
3. Select menu: `Run WorkPlan`
4. Select wave type: `Singles` from `#filteredWaveType`
5. Enter shipment number in "Wave Description" field (e.g., `F624368122`)
6. Check `#runByShipmentOption` radio
7. Enter same shipment number in `#shipmentNbrs`
8. Check `#pickDensity` checkbox
9. Register dialog handler **before** clicking: `page.once('dialog', ...)`
10. Click "Run Wave"
11. **Capture**: Wave ID (e.g., `RW2603160036`) from the generated link
12. **Wait/Poll**: Until wave status changes from `RUN WAVE` → `WAVE COMPLETED`
13. **Capture**: Work Plan Number (e.g., `202407111816`) from grid or `#showWorkPlanNumber`

### Phase 2 — Release Wave (Picking Dashboard)

14. Navigate menu: `Picking Dashboard`
15. Select dashboard type: `Singles` from `#dashboardTypeId`
16. Search: enter `{workPlanNumber}001` in `#searchWave`, click Search
17. Select the wave row via radio button
18. Click "Release Wave"
19. Confirm by clicking "Ok"
20. **Assert**: Status becomes `In Progress`

> After release, picking tasks are dispatched to handheld devices at `HandHeld/mobile/idx`.

---

## Status Transitions

```
Order in WMS ──► RUN WAVE ──► WAVE COMPLETED ──► In Progress (Released)
                   │                │                    │
             (wave created)  (wave planning done)  (tasks dispatched
                                                    to pickers)
```

| From | To | Trigger | Screen |
|------|----|---------|--------|
| Order exists in WMS | `RUN WAVE` | Click "Run Wave" | Run WorkPlan |
| `RUN WAVE` | `WAVE COMPLETED` | Async — system completes wave planning | Run WorkPlan (poll) |
| `WAVE COMPLETED` | `In Progress` | Click "Release Wave" | Picking Dashboard |

---

## Assertion Strategy

| Layer | What to Check | How |
|-------|--------------|-----|
| **L1: UI** | Wave ID link appears after "Run Wave" | Playwright locator on Run WorkPlan grid |
| **L1: UI** | Status = `WAVE COMPLETED` after async processing | Poll grid cell text |
| **L1: UI** | Status = `In Progress` after release | Picking Dashboard status cell |
| **L4: DB** | Wave record exists with correct status and shipment linkage | Oracle query (tables TBD) |

---

## Data Consumed

| Field | Source | Usage |
|-------|--------|-------|
| `orderId` | Order Creation | Identify the order in WMS |
| `fulfillmentNbr` | Order Creation | Shipment number — used as wave description and shipment search (e.g., `F624368122`) |
| `orderType` | Order Creation | Determines wave type routing (CO → `Singles` confirmed) |

## Data Produced

| Field | Example | Consumed By |
|-------|---------|-------------|
| `waveId` | `RW2603160036` | Picking — wave tracking |
| `workPlanNumber` | `202407111816` | Picking Dashboard — search and release |
| `waveSearchKey` | `{workPlanNumber}001` | Picking Dashboard — search input format |

---

## Order Type Variants

| Order Type | Wave Type | Confirmed |
|------------|-----------|-----------|
| CO | Singles | Yes (from recording) |
| HAF | TBD | |
| CDP | TBD | |
| TRU | TBD | |

---

## Edge Cases

- **Browser dialog**: Native confirmation dialog fires on "Run Wave" — must register `page.once('dialog', ...)` **before** the click
- **Popup windows**: Clicking wave ID grid cell can spawn popups — recording showed multiple `waitForEvent('popup')` calls
- **Async wave completion**: `RUN WAVE` → `WAVE COMPLETED` is not instant — requires a poll/wait strategy
- **Work plan number suffix**: Picking Dashboard search uses `{workPlanNumber}001` — multi-wave scenarios may increment to `002`, `003`, etc.
- **Chosen.js dropdowns**: Application and menu selectors are Chosen.js widgets, not native `<select>` — require click-container → click-option interaction

---

## Prerequisites

| Prerequisite | Required For | Status |
|-------------|-------------|--------|
| Order exists in WMS (via JMS) | Wave creation | Blocked (Inc 4) |
| WMS login credentials | Authentication | Available (test user observed) |
| PROTEUS application access | Run WorkPlan, Picking Dashboard | Available |
| Shipment number (`fulfillmentNbr`) | Wave description + shipment search | Available from Order Creation |
