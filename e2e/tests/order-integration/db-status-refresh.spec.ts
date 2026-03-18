import { test, expect } from '../../fixtures';
import { OrderFormPage } from '../../pages/order-integration/order-form.page';
import { OrderResultsPage } from '../../pages/order-integration/order-results.page';
import type { ManualOrderInput } from '../../pages/order-integration/order-form.page';

/**
 * db-status-refresh.spec.ts
 *
 * Verifies the DB-verified status column and the HTMX refresh button on the
 * results page.
 *
 * In LOCAL the embedded H2 seed data contains only three known order IDs
 * (F100000001, FH10000001, FD10000001). All other orders are assigned random
 * 9-digit IDs, so the DB status check will always return "not-verified".
 * This is the documented, expected terminal state for LOCAL.
 */

const LOCAL_MANUAL_ORDER: ManualOrderInput = {
  environment: 'LOCAL',
  orderType: 'CO',
  routeAttribute: '1AAA',
  city: 'Kailua',
  state: 'HI',
  zipCode: '96734',
  upcQty: '1941454066401:1',
};

test.describe('DB status — initial state', () => {
  test('DB status is N/A on initial results page', async ({ page }) => {
    const formPage = new OrderFormPage(page);
    const resultsPage = new OrderResultsPage(page);

    await formPage.navigate();
    await formPage.fillManualOrder(LOCAL_MANUAL_ORDER);
    await formPage.submitManualOrderAndWait();

    const orderId = await resultsPage.getOrderId(0);
    expect(orderId).toBeTruthy();

    // The db-status cell shows N/A immediately after submission — the badge
    // data-testid is "db-na" per the db-status.html fragment
    await expect(
      page.locator(`#db-status-${orderId} [data-testid="db-na"]`)
    ).toBeVisible();
  });

  test('refresh button is visible on successful result rows', async ({ page }) => {
    const formPage = new OrderFormPage(page);
    const resultsPage = new OrderResultsPage(page);

    await formPage.navigate();
    await formPage.fillManualOrder(LOCAL_MANUAL_ORDER);
    await formPage.submitManualOrderAndWait();

    const orderId = await resultsPage.getOrderId(0);
    expect(orderId).toBeTruthy();

    // The template renders the refresh button only when result.error() == null
    await expect(resultsPage.refreshDbStatusBtn(orderId)).toBeVisible();
  });
});

test.describe('DB status — refresh resolves to not-verified in LOCAL', () => {
  test('refresh DB status resolves to not-verified in LOCAL', async ({ page }) => {
    const formPage = new OrderFormPage(page);
    const resultsPage = new OrderResultsPage(page);

    await formPage.navigate();
    await formPage.fillManualOrder(LOCAL_MANUAL_ORDER);
    await formPage.submitManualOrderAndWait();

    const orderId = await resultsPage.getOrderId(0);
    expect(orderId).toBeTruthy();

    // Click refresh and wait for the /api/orders/{id}/db-status response.
    // LOCAL uses a random order ID that is not in H2 seed data, so the
    // endpoint returns dbVerified=false → the fragment renders "db-not-verified".
    await resultsPage.waitForDbStatusRefresh(orderId);

    await expect(
      page.locator(`#db-status-${orderId} [data-testid="db-not-verified"]`)
    ).toBeVisible();

    // Confirm the N/A badge is gone — the cell was replaced by htmx swap
    await expect(
      page.locator(`#db-status-${orderId} [data-testid="db-na"]`)
    ).toBeHidden();
  });
});
