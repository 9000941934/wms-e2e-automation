import { expect } from '@playwright/test';
import { type OrderResultsPage, type DbVerifiedStatus } from '../pages/order-integration/order-results.page';
import { type EnvironmentCapabilities } from '../config/environments';

export async function assertOrderCreatedSuccessfully(
  resultsPage: OrderResultsPage,
  options?: { expectedOrderType?: string; expectedCity?: string }
): Promise<string> {
  const isVisible = await resultsPage.isResultsTableVisible();
  expect(isVisible, 'Results table should be visible after order submission').toBe(true);

  const count = await resultsPage.getResultCount();
  expect(count, 'At least one result row should exist').toBeGreaterThanOrEqual(1);

  const status = await resultsPage.getStatusText(0);
  expect(['Published', 'Generated']).toContain(status);

  const orderId = await resultsPage.getOrderId(0);
  expect(orderId, 'Order ID should not be empty').toBeTruthy();

  if (options?.expectedOrderType) {
    const orderType = await resultsPage.getOrderType(0);
    expect(orderType).toBe(options.expectedOrderType);
  }

  return orderId;
}

/**
 * Environment-aware order verification. Asserts the correct status and DB
 * state based on what the environment supports:
 *
 * - hasJms=true  → expects "Published" status
 * - hasJms=false → expects "Generated" status
 * - hasDb=true   → polls refresh button until "verified" (with retry)
 * - hasDb=false  → skips DB verification (LOCAL uses random IDs)
 */
export async function assertOrderForEnvironment(
  resultsPage: OrderResultsPage,
  capabilities: EnvironmentCapabilities,
  options?: { expectedOrderType?: string; rowIndex?: number }
): Promise<string> {
  const row = options?.rowIndex ?? 0;

  const isVisible = await resultsPage.isResultsTableVisible();
  expect(isVisible, 'Results table should be visible').toBe(true);

  const orderId = await resultsPage.getOrderId(row);
  expect(orderId, 'Order ID should not be empty').toBeTruthy();

  const status = await resultsPage.getStatusText(row);
  if (capabilities.hasJms) {
    expect(status, 'Order should be Published in JMS-enabled env').toBe('Published');
  } else {
    expect(status, 'Order should be Generated in JMS-disabled env').toBe('Generated');
  }

  if (options?.expectedOrderType) {
    const orderType = await resultsPage.getOrderType(row);
    expect(orderType).toBe(options.expectedOrderType);
  }

  if (capabilities.hasDb) {
    const dbStatus = await resultsPage.pollDbStatusUntilVerified(orderId);
    expect(dbStatus, 'DB should verify order in DB-enabled env').toBe('verified');
  }

  return orderId;
}

export async function assertDbVerifiedStatus(
  resultsPage: OrderResultsPage,
  expectedStatus: DbVerifiedStatus,
  rowIndex: number = 0
): Promise<void> {
  const actual = await resultsPage.getDbVerifiedStatus(rowIndex);
  expect(actual, `DB verified status should be '${expectedStatus}'`).toBe(expectedStatus);
}

export async function assertResultCount(
  resultsPage: OrderResultsPage,
  expectedCount: number
): Promise<void> {
  const actual = await resultsPage.getResultCount();
  expect(actual, `Expected ${expectedCount} result rows`).toBe(expectedCount);
}
