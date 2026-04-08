import { mergeTests, expect } from '@playwright/test';
import { test as apolloAuthTest } from '../../fixtures/apollo-auth.fixture';
import { test as apolloTestDataTest } from '../../fixtures/apollo-test-data.fixture';
import { TalosShipmentInquiryPage } from '../../pages/talos/shipment-inquiry.page';
import { ConsoleErrorTracker } from '../../utils/console-error-tracker';

// Merge fixtures
const test = mergeTests(apolloAuthTest, apolloTestDataTest);

test.describe.configure({ mode: 'serial' });
test.describe.serial('Talos Shipment Inquiry @apollo-sanity', () => {
  test.setTimeout(120_000);
  
  test('Flow 5: Talos Shipment Inquiry with Advanced Search - Complete', async ({ apolloAuth, testData, page }) => {
    console.log('▶️ Flow 5: Starting Talos Shipment Inquiry test');
    
    const errorTracker = new ConsoleErrorTracker(page);
    
    // Step 1-2: Navigate to TALOS → Shipment Inquiry
    console.log('  → Step 1-2: Selecting TALOS → Shipment Inquiry');
    await apolloAuth.homePage.selectApplication('TALOS');
    await apolloAuth.homePage.selectMenu('Shipment Inquiry');
    
    // Step 3: Assert Shipment Inquiry screen loaded
    console.log('  → Step 3: Verifying Shipment Inquiry screen loaded');
    await page.waitForLoadState('networkidle', { timeout: 30000 });
    await expect(page.getByRole('heading', { name: / Search Screen/ })).toBeVisible({ timeout: 10000 });
    console.log('  ✓ Shipment Inquiry screen loaded');
    
    const shipmentPage = new TalosShipmentInquiryPage(page);
    
    // Step 4: Optional - Adjust status range
    console.log('  → Step 4: Setting status range (From: Created, To: Shipped)');
    await shipmentPage.setStatusRange('Created', 'Shipped');
    console.log('  ✓ Status range set');
    
    // Step 5: Enter shipment number from test data
    console.log(`  → Step 5: Entering shipment number: ${testData.shipmentId}`);
    await shipmentPage.searchByShipmentId(testData.shipmentId);
    
    // Step 6-7: Search executed, verify results grid contains shipment
    console.log('  → Step 6-7: Search executed, verifying results grid contains shipment');
    const shipmentFound = await shipmentPage.findShipmentInResults(testData.shipmentId);
    expect(shipmentFound, `Shipment ${testData.shipmentId} should appear in results grid`).toBeTruthy();
    console.log(`  ✓ Shipment ${testData.shipmentId} found in results`);
    
    // Step 8: Assert shipment details
    console.log('  → Step 8: Verifying shipment status');
    const shipmentStatus = await shipmentPage.getShipmentStatus(testData.shipmentId);
    expect(shipmentStatus, 'Shipment status should be visible').not.toBeNull();
    console.log(`  ✓ Shipment status: ${shipmentStatus}`);
    
    // Step 9: Assert pagination shows results
    console.log('  → Step 9: Verifying pagination');
    const paginationText = await page.locator('text=/View \\d+ - \\d+ of \\d+/').textContent();
    expect(paginationText, 'Pagination should show result count').toMatch(/View \d+ - \d+ of \d+/);
    console.log(`  ✓ ${paginationText}`);
    
    // Note: Console cookie errors are acceptable for Apollo sanity tests
    
    console.log('✅ Flow 5: Talos Shipment Inquiry test completed successfully');
  });
});
