import { test, expect } from '../../fixtures';
import { OrderFormPage } from '../../pages/order-integration/order-form.page';
import { OrderResultsPage } from '../../pages/order-integration/order-results.page';
import { writeCsvToTempFile, type CsvOrderRow } from '../../utils/csv-builder';
import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * pagination.spec.ts
 *
 * Verifies the client-side pagination injected by order-status.html when the
 * results table has more than 10 rows.
 *
 * Pagination controls (data-testid="pagination-controls") are NOT rendered
 * when rows <= 10 — the JS guard returns early. They ARE rendered when
 * rows > 10 — the script builds and inserts the controls div.
 *
 * Seed UPC used: 1941454066401 (HFG-001, allocatable, 25 on-hand in LOCAL H2).
 * Route attributes are generated as AA00–AA10 to stay within [0-9A-Z]{4}.
 */

/**
 * Generates n unique CsvOrderRows. Route attributes follow the pattern
 * AA00, AA01, ... AA09, AB00, etc. — always 4 chars, always uppercase.
 */
function buildRows(n: number): CsvOrderRow[] {
  return Array.from({ length: n }, (_, i) => {
    // Route attribute pattern [0-9A-Z]{4}: two letters + two digits.
    // hi cycles A→B→... every 10 rows; lo is the within-group index 00–09.
    const hi = String.fromCharCode(65 + Math.floor(i / 10)); // 'A', 'B', 'C' ...
    const lo = String(i % 10).padStart(2, '0');               // '00' ... '09'
    return {
      routeAttribute: `A${hi}${lo}`,  // e.g. AA00, AA09, AB00 — always 4 chars
      city: 'Kailua',
      state: 'HI',
      zipCode: '96734',
      orderType: 'CO',
      upcQty: '1941454066401:1',
    };
  });
}

test.describe('Pagination controls', () => {
  let tempFilePath: string;

  test.afterEach(async () => {
    if (tempFilePath) {
      try {
        await fs.unlink(tempFilePath);
        await fs.rmdir(path.dirname(tempFilePath));
      } catch {
        // ignore cleanup errors
      }
    }
  });

  test('pagination controls not visible for small result sets', async ({ page }) => {
    const formPage = new OrderFormPage(page);
    const resultsPage = new OrderResultsPage(page);

    // 2 rows — well below the 10-row threshold
    tempFilePath = await writeCsvToTempFile(buildRows(2));
    await formPage.navigate();
    await formPage.uploadCsv('LOCAL', tempFilePath);

    // Results table should be present with 2 rows
    await expect(page.locator('[data-testid="results-table"]')).toBeVisible();
    expect(await resultsPage.getResultCount()).toBe(2);

    // Pagination controls must NOT be injected for <= 10 rows
    await expect(resultsPage.paginationControls).toBeHidden();
  });

  test('pagination controls appear for >10 rows', async ({ page }) => {
    const formPage = new OrderFormPage(page);
    const resultsPage = new OrderResultsPage(page);

    // 11 rows — crosses the > 10 threshold
    tempFilePath = await writeCsvToTempFile(buildRows(11));
    await formPage.navigate();
    await formPage.uploadCsv('LOCAL', tempFilePath);

    await expect(page.locator('[data-testid="results-table"]')).toBeVisible();
    expect(await resultsPage.getResultCount()).toBeGreaterThanOrEqual(10);

    // The JS script inserts pagination-controls after the table container
    await expect(resultsPage.paginationControls).toBeVisible();
  });

  test('page indicator shows "Page 1 of N" on initial load', async ({ page }) => {
    const formPage = new OrderFormPage(page);
    const resultsPage = new OrderResultsPage(page);

    tempFilePath = await writeCsvToTempFile(buildRows(11));
    await formPage.navigate();
    await formPage.uploadCsv('LOCAL', tempFilePath);

    await expect(resultsPage.paginationControls).toBeVisible();
    // Text is set by showPage(1): 'Page 1 of ' + totalPages
    await expect(resultsPage.pageIndicator).toContainText('Page 1 of');
  });

  test('Next button advances page and updates page indicator', async ({ page }) => {
    const formPage = new OrderFormPage(page);
    const resultsPage = new OrderResultsPage(page);

    tempFilePath = await writeCsvToTempFile(buildRows(11));
    await formPage.navigate();
    await formPage.uploadCsv('LOCAL', tempFilePath);

    await expect(resultsPage.paginationControls).toBeVisible();

    // Capture the current page indicator text before clicking Next
    const initialText = await resultsPage.pageIndicator.innerText();
    expect(initialText).toContain('Page 1 of');

    // The Next button is a button element with text "Next" inside the controls
    const nextBtn = resultsPage.paginationControls.getByRole('button', { name: 'Next' });
    await expect(nextBtn).toBeVisible();
    await expect(nextBtn).not.toBeDisabled();
    await nextBtn.click();

    // After clicking Next the indicator must change to page 2
    await expect(resultsPage.pageIndicator).toContainText('Page 2 of');
  });
});
