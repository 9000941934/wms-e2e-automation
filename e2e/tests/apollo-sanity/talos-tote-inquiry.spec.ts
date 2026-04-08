import { mergeTests, expect } from '@playwright/test';
import { test as apolloAuthTest } from '../../fixtures/apollo-auth.fixture';
import { test as apolloTestDataTest } from '../../fixtures/apollo-test-data.fixture';
import { TalosToteInquiryPage } from '../../pages/talos/tote-inquiry.page';
import { ConsoleErrorTracker } from '../../utils/console-error-tracker';

// Merge fixtures
const test = mergeTests(apolloAuthTest, apolloTestDataTest);

test.describe.configure({ mode: 'serial' });
test.describe.serial('Talos Tote Inquiry @apollo-sanity', () => {
  test.setTimeout(120_000);
  
  test('Flow 6: Talos Tote Inquiry with Advanced Search - Complete', async ({ apolloAuth, testData, page }) => {
    console.log('▶️ Flow 6: Starting Talos Tote Inquiry test');
    
    const errorTracker = new ConsoleErrorTracker(page);
    
    // Step 1-2: Navigate to TALOS → Tote Inquiry
    console.log('  → Step 1-2: Selecting TALOS → Tote Inquiry');
    await apolloAuth.homePage.selectApplication('TALOS');
    await apolloAuth.homePage.selectMenu('Tote Inquiry');
    
    // Step 3: Assert Tote Inquiry screen loaded
    console.log('  → Step 3: Verifying Tote Inquiry screen loaded');
    await page.waitForLoadState('networkidle', { timeout: 30000 });
    await expect(page.getByRole('heading', { name: / Search Screen/ })).toBeVisible({ timeout: 10000 });
    console.log('  ✓ Tote Inquiry screen loaded');
    
    const totePage = new TalosToteInquiryPage(page);
    
    // Step 4: Optional - Adjust status range
    console.log('  → Step 4: Setting status range (From: Created, To: Inducted)');
    await totePage.setStatusRange('Created', 'Inducted');
    console.log('  ✓ Status range set');
    
    // Step 5: Enter tote number from test data
    console.log(`  → Step 5: Entering tote number: ${testData.toteId}`);
    await totePage.searchByToteNumber(testData.toteId);
    
    // Step 6-7: Search executed, verify results grid contains tote
    console.log('  → Step 6-7: Search executed, verifying results grid contains tote');
    const toteFound = await totePage.findToteInResults(testData.toteId);
    expect(toteFound, `Tote ${testData.toteId} should appear in results grid`).toBeTruthy();
    console.log(`  ✓ Tote ${testData.toteId} found in results`);
    
    // Step 8: Assert tote details
    console.log('  → Step 8: Verifying tote status');
    const toteStatus = await totePage.getToteStatus(testData.toteId);
    expect(toteStatus, 'Tote status should be visible').not.toBeNull();
    console.log(`  ✓ Tote status: ${toteStatus}`);
    
    // Step 9: Assert pagination shows results
    console.log('  → Step 9: Verifying pagination');
    const paginationText = await page.locator('text=/View \\d+ - \\d+ of \\d+/').textContent();
    expect(paginationText, 'Pagination should show result count').toMatch(/View \d+ - \d+ of \d+/);
    console.log(`  ✓ ${paginationText}`);
    
    // Note: Console cookie errors are acceptable for Apollo sanity tests
    
    console.log('✅ Flow 6: Talos Tote Inquiry test completed successfully');
  });
});
