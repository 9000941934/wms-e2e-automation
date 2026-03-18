import { test, expect } from '../../fixtures';
import { assertDbVerifiedStatus } from '../../assertions/order-creation.assertions';

test.describe('Item Picker', () => {
  test('shows item picker table when DB is available', async ({ orderFormPage, page }) => {
    await orderFormPage.navigate();
    await orderFormPage.openManualEntry();
    await orderFormPage.selectEnvironment('LOCAL');

    // LOCAL H2 has seed data — item picker table should load via htmx
    await orderFormPage.waitForItemPicker();
    await expect(orderFormPage.itemPickerTableLocator).toBeVisible();
  });

  test('submits order with item picker selection', async ({ submitOrderFromProfile, orderResultsPage }) => {
    const result = await submitOrderFromProfile('co-hawaii');
    expect(result.orderId).toBeTruthy();
    expect(result.status).toMatch(/Published|Generated/);
  });
});

test.describe('DB Verified Column', () => {
  test('results show DB verified as N/A in local mode', async ({ submitOrderFromProfile, orderResultsPage }) => {
    await submitOrderFromProfile('co-hawaii');
    await assertDbVerifiedStatus(orderResultsPage, 'na');
  });

  test('results page has DB Verified column header', async ({ submitOrderFromProfile, page }) => {
    await submitOrderFromProfile('co-hawaii');
    const headers = await page.locator('[data-testid="results-table"] thead th').allInnerTexts();
    expect(headers).toContain('DB Verified');
  });
});
