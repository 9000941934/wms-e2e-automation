# TODO — Order Integration Automation Suite

## Status Overview

| Inc | Description | Status |
|-----|-------------|--------|
| 0 | Decompile ao.jar | COMPLETE |
| 1 | Core engine (all 4 order types) | COMPLETE |
| 2 | Web UI + Playwright skeleton | COMPLETE |
| 2.5 | E2E architecture + knowledge.md + agents | COMPLETE |
| 3 | Oracle DB integration | COMPLETE |
| 4 | TIBCO EMS JMS publish (SSL, 2s delay) | COMPLETE |
| 5 + 5b | Functional parity fixes + JPA removal | COMPLETE — 75 tests |
| 5c | DB verification status + WMS item picker | COMPLETE — 86 tests |
| 5d | UX improvements: pooling, progress, refresh | **8/10 done** |
| 5e | Remove Order History + Add pagination | TODO |
| 5f | Local dev environment (H2 + JMS disabled) | COMPLETE |
| 5g | UI bug fixes + E2E gap coverage | COMPLETE — 40 tests |
| 6 | Full E2E Playwright suite (POM, profiles, fixtures) | COMPLETE |
| 7 | WMS Waving module automation (CO + Singles) | PENDING (13 units) |
| 8 | WMS Picking module automation | PLANNED |
| 9 | WMS Packing module automation | PLANNED |
| 10 | WMS Shipping module automation | PLANNED |
| 11 | Full pipeline E2E tests (cross-system) | PLANNED |

---

## Active: Inc 5d — UX Improvements (2 remaining)

| # | Unit | Status |
|---|------|--------|
| 9 | Order submission progress bar (htmx streaming or SSE) | in-progress |
| 10 | Update existing tests for refactored service/repo signatures | pending |

Units 1–8 complete (HikariCP pooling, connection test endpoint, DB feedback, refresh button, removed Thread.sleep polling).

---

## Next: Inc 5e — Remove Order History + Add Pagination

Remove the `/orders/history` page. Add client-side pagination (10 rows/page) to the results table. *(Already implemented in 5g for results page — verify no duplication.)*

---

## Next: Inc 7 — WMS Waving Module (CO + Singles)

**Goal:** Automate WMS waving: Login → Menu → Run WorkPlan → Picking Dashboard (search + release).
**Scope:** CO single-item orders only. Requires live WMS (App10_OCI).

| # | Unit | Depends On | Status |
|---|------|------------|--------|
| 1 | Update env config with WMS URLs | — | pending |
| 2 | DB validation config plumbing | — | pending |
| 3 | Playwright config: WMS projects | — | pending |
| 4 | Chosen.js dropdown helper | — | pending |
| 5 | WmsLoginPage POM | — | pending |
| 6 | WmsMenuPage POM | #4 | pending |
| 7 | RunWorkPlanPage POM | #4 | pending |
| 8 | Wave status poller | — | pending |
| 9 | PickingDashboardPage POM | — | pending |
| 10 | WMS auth fixture | #1, #5 | pending |
| 11 | WMS assertions module | #7, #9 | pending |
| 12 | Wave orchestration fixture | #6, #7, #9, #10 | pending |
| 13 | Waving full cycle spec | #11, #12 | pending |

---

## Inc 5g — Bug Fixes Applied (2026-03-18)

| # | Bug | File | Fix |
|---|-----|------|-----|
| 1 | `htmx:afterSwap` checked wrong element ID — item picker never loaded | `order-form.html` | Changed guard to `manual-connection-status` |
| 2 | Thymeleaf deprecated fragment syntax | `order-status.html` | `th:replace="~{...}"` |
| 3 | Refresh button hidden for Generated orders | `order-status.html` | Removed `&& result.published()` |
| 4 | Refresh button HTMX attrs not rendering | `order-status.html` | `th:hx-get` / `th:hx-target` |
| 5 | JMS globally disabled for all envs | `application.yml` | Default `true`, LOCAL overrides `false` |

**New E2E tests:** `htmx-connection.spec.ts` (3), `db-status-refresh.spec.ts` (3), `pagination.spec.ts` (4)
**POM fix:** `fillManualOrder()` detects item picker visibility — uses checkboxes when picker loaded, falls back to text input.

---

## Closed / Won't Fix

| ID | Description | Reason |
|----|-------------|--------|
| B-001 | db-not-verified in LOCAL | Expected — random IDs never match H2 seed data |

---

## UI Gaps (from analyzer, lower priority)

- GAP-5: Progress bar disappears on form submit (full-page POST)
- GAP-6: Item picker fragment missing `data-testid`
- GAP-11: `OrderItem.parse()` defaults qty to 2 not 1
- GAP-15: No loading indicator on DB refresh button
- GAP-20: Missing `data-testid` on manual form inputs, pagination buttons
