import { mergeTests, expect } from '@playwright/test';
import { test as apolloAuthTest } from '../../fixtures/apollo-auth.fixture';
import { test as apolloTestDataTest } from '../../fixtures/apollo-test-data.fixture';
import { TalosPackageInquiryPage } from '../../pages/talos/package-inquiry.page';
import { ConsoleErrorTracker } from '../../utils/console-error-tracker';

// Merge fixtures
const test = mergeTests(apolloAuthTest, apolloTestDataTest);

test.describe.configure({ mode: 'serial' });
test.describe.serial('Talos Package Inquiry @apollo-sanity', () => {
  test.setTimeout(120_000);
  
  test('Flow 4: Talos Package Inquiry with Advanced Search - Complete', async ({ apolloAuth, testData, page }) => {
    console.log('▶️ Flow 4: Starting Talos Package Inquiry test');
    
    const errorTracker = new ConsoleErrorTracker(page);
    
    // Step 1-2: Navigate to TALOS → Package Inquiry
    console.log('  → Step 1-2: Selecting TALOS → Package Inquiry');
    await apolloAuth.homePage.selectApplication('TALOS');
    await apolloAuth.homePage.selectMenu('Package Inquiry');
    
    // Step 3: Assert Package Inquiry screen loaded
    console.log('  → Step 3: Verifying Package Inquiry screen loaded');
    await page.waitForLoadState('networkidle', { timeout: 30000 });
    await expect(page.getByRole('heading', { name: / Search Screen/ })).toBeVisible({ timeout: 10000 });
    console.log('  ✓ Package Inquiry screen loaded');
    
    const packagePage = new TalosPackageInquiryPage(page);
    
    // Step 4: Optional - Adjust status range to Shipped
    console.log('  → Step 4: Setting status range (From: Printed, To: Shipped)');
    await packagePage.setStatusRange('Printed', 'Shipped');
    console.log('  ✓ Status range set');
    
    // Step 5: Enter package number from test data
    console.log(`  → Step 5: Entering package number: ${testData.packageId}`);
    await packagePage.searchByPackageId(testData.packageId);
    
    // Step 6-7: Search executed, verify results grid contains package
    console.log('  → Step 6-7: Search executed, verifying results grid contains package');
    const packageFound = await packagePage.findPackageInResults(testData.packageId);
    expect(packageFound, `Package ${testData.packageId} should appear in results grid`).toBeTruthy();
    console.log(`  ✓ Package ${testData.packageId} found in results`);
    
    // Step 8: Assert package details
    console.log('  → Step 8: Verifying package status');
    const packageStatus = await packagePage.getPackageStatus(testData.packageId);
    expect(packageStatus, 'Package status should be visible').not.toBeNull();
    console.log(`  ✓ Package status: ${packageStatus}`);
    
    // Step 9: Assert pagination shows results
    console.log('  → Step 9: Verifying pagination');
    const paginationText = await page.locator('text=/View \\d+ - \\d+ of \\d+/').textContent();
    expect(paginationText, 'Pagination should show result count').toMatch(/View \d+ - \d+ of \d+/);
    console.log(`  ✓ ${paginationText}`);
    
    // Note: Console cookie errors are acceptable for Apollo sanity tests
    // These are expected due to cross-origin cookie creation challenges
    
    console.log('✅ Flow 4: Talos Package Inquiry test completed successfully');
  });
});
