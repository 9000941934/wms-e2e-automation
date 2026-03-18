import { test, expect } from '../../fixtures';
import { OrderFormPage } from '../../pages/order-integration/order-form.page';
import { OrderResultsPage } from '../../pages/order-integration/order-results.page';
import { writeCsvToTempFile, type CsvOrderRow } from '../../utils/csv-builder';
import { assertOrderCreatedSuccessfully, assertResultCount } from '../../assertions/order-creation.assertions';
import * as fs from 'fs/promises';
import * as path from 'path';

const singleRow: CsvOrderRow = {
  routeAttribute: '2RNH',
  city: 'Kailua',
  state: 'HI',
  zipCode: '96734',
  orderType: 'CO',
  upcQty: '194145406640:1',
};

const secondRow: CsvOrderRow = {
  routeAttribute: '3RNH',
  city: 'FAIRBANKS',
  state: 'AK',
  zipCode: '99701',
  orderType: 'CO',
  upcQty: '194145406640:1;194145406640:2',
};

test.describe('CSV Upload', () => {
  let tempFilePath: string;

  test.afterEach(async () => {
    if (tempFilePath) {
      try {
        await fs.unlink(tempFilePath);
        await fs.rmdir(path.dirname(tempFilePath));
      } catch { /* ignore cleanup errors */ }
    }
  });

  test('csv upload form accepts .csv files', async ({ orderFormPage, page }) => {
    await orderFormPage.navigate();
    const fileInput = page.locator('#csv-file');
    await expect(fileInput).toBeVisible();
    await expect(fileInput).toHaveAttribute('accept', '.csv');
  });

  test('single-row CSV upload produces one result', async ({ orderFormPage, orderResultsPage }) => {
    tempFilePath = await writeCsvToTempFile([singleRow]);
    await orderFormPage.navigate();
    await orderFormPage.uploadCsv('INT', tempFilePath);

    await assertResultCount(orderResultsPage, 1);
    const orderId = await assertOrderCreatedSuccessfully(orderResultsPage);
    expect(orderId).toBeTruthy();
  });

  test('multi-row CSV upload produces multiple results', async ({ orderFormPage, orderResultsPage }) => {
    tempFilePath = await writeCsvToTempFile([singleRow, secondRow]);
    await orderFormPage.navigate();
    await orderFormPage.uploadCsv('INT', tempFilePath);

    await assertResultCount(orderResultsPage, 2);
    const allIds = await orderResultsPage.getAllOrderIds();
    expect(allIds).toHaveLength(2);
    expect(allIds[0]).not.toBe(allIds[1]);
  });

});
