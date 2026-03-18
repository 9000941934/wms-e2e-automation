import { test, expect } from '../../fixtures';

/**
 * htmx-connection.spec.ts
 *
 * Verifies the HTMX-driven connection flow: selecting an environment triggers
 * a test-connection request, the badge is rendered with the correct
 * data-connected attribute, and (for the manual section) the item picker table
 * loads when the connection succeeds.
 *
 * All tests run against LOCAL — the embedded H2 DB is always reachable, so
 * data-connected="true" is the expected outcome in this environment.
 */

test.describe('HTMX connection flow — CSV section', () => {
  test('connected badge appears after environment selection', async ({
    orderFormPage,
    page,
  }) => {
    await orderFormPage.navigate();

    // Intercept before triggering the change so the promise is registered first
    const responsePromise = page.waitForResponse(
      (resp) =>
        resp.url().includes('/api/environments/test-connection') &&
        resp.status() === 200
    );
    await orderFormPage.selectCsvEnvironment('LOCAL');
    await responsePromise;

    const badge = orderFormPage.connectionBadge('csv');
    await expect(badge).toBeVisible();
    await expect(badge).toHaveAttribute('data-connected', 'true');
  });
});

test.describe('HTMX connection flow — Manual section', () => {
  test('connected badge appears after environment selection', async ({
    orderFormPage,
    page,
  }) => {
    await orderFormPage.navigate();
    await orderFormPage.openManualEntry();

    const responsePromise = page.waitForResponse(
      (resp) =>
        resp.url().includes('/api/environments/test-connection') &&
        resp.status() === 200
    );
    await orderFormPage.selectEnvironment('LOCAL');
    await responsePromise;

    const badge = orderFormPage.connectionBadge('manual');
    await expect(badge).toBeVisible();
    await expect(badge).toHaveAttribute('data-connected', 'true');
  });

  test('item picker table loads after successful connection', async ({
    orderFormPage,
    page,
  }) => {
    await orderFormPage.navigate();
    await orderFormPage.openManualEntry();

    // Register the connection-test intercept before triggering the change.
    // The page JS fires htmx.trigger('#manual-items-trigger', 'loadItems')
    // only when data-connected="true" is present in the swapped fragment.
    const connectionResponse = page.waitForResponse(
      (resp) =>
        resp.url().includes('/api/environments/test-connection') &&
        resp.status() === 200
    );
    await orderFormPage.selectEnvironment('LOCAL');
    await connectionResponse;

    // Confirm the connection badge shows connected — prerequisite for item picker
    const badge = orderFormPage.connectionBadge('manual');
    await expect(badge).toHaveAttribute('data-connected', 'true');

    // The items lookup is a second htmx request fired by the page script.
    // waitForItemPicker() uses locator-based waiting — no fixed delay.
    await orderFormPage.waitForItemPicker();
    await expect(orderFormPage.itemPickerTableLocator).toBeVisible();
  });
});
