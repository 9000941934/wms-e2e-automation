import { test, expect } from '../../fixtures';

test.describe('Order Form', () => {
  test('renders with environment picker and order types', async ({ orderFormPage }) => {
    await orderFormPage.navigate();
    const envs = await orderFormPage.getAvailableEnvironments();
    expect(envs.length).toBeGreaterThan(0);
    expect(envs).toContain('INT');
  });

  test('manual entry section has all required fields', async ({ orderFormPage, page }) => {
    await orderFormPage.navigate();
    await orderFormPage.openManualEntry();

    await expect(page.locator('#manual-env')).toBeVisible();
    await expect(page.locator('#manual-order-type')).toBeVisible();
    await expect(page.locator('#manual-route-attr')).toBeVisible();
    await expect(page.locator('#manual-city')).toBeVisible();
    await expect(page.locator('#manual-state')).toBeVisible();
    await expect(page.locator('#manual-zip')).toBeVisible();
    await expect(page.locator('#manual-upc-qty')).toBeVisible();
  });

  test('order type dropdown contains all four types', async ({ orderFormPage }) => {
    await orderFormPage.navigate();
    const types = await orderFormPage.getAvailableOrderTypes();
    expect(types).toContain('CO');
    expect(types).toContain('HAF');
    expect(types).toContain('CDP');
    expect(types).toContain('TRU');
  });
});

test.describe('Manual Order Submission', () => {
  test('submits a CO order via profile and shows results', async ({ submitOrderFromProfile, orderResultsPage }) => {
    const result = await submitOrderFromProfile('co-hawaii');
    expect(result.orderId).toBeTruthy();
    expect(result.status).toMatch(/Published|Generated/);
    expect(result.orderType).toBe('CO');
  });

  test('submits a HAF order via profile', async ({ submitOrderFromProfile }) => {
    const result = await submitOrderFromProfile('haf-california');
    expect(result.orderId).toBeTruthy();
    expect(result.status).toMatch(/Published|Generated/);
    expect(result.orderType).toBe('HAF');
  });

  test('fulfillment number combines prefix and order ID', async ({ submitOrderFromProfile }) => {
    const result = await submitOrderFromProfile('co-hawaii');
    expect(result.fulfillmentNbr).toContain(result.orderId);
    expect(result.fulfillmentNbr).toMatch(/^F/);
  });
});

