import { test as apolloAuthTest, expect } from '../../fixtures/apollo-auth.fixture';
import { ConsoleErrorTracker } from '../../utils/console-error-tracker';
import { assertApplicationNavigated, assertNoCriticalConsoleErrors } from '../../assertions/apollo-sanity.assertions';
import { getWmsConfig } from '../../config/environments';

const test = apolloAuthTest;

test.describe.configure({ mode: 'serial' });
test.describe.serial('Multi-Application Navigation @apollo-sanity', () => {
  test.setTimeout(120_000);
  
  test('should navigate to PROTEUS application', async ({ apolloAuth, page }) => {
    const errorTracker = new ConsoleErrorTracker(page);
    
    await apolloAuth.homePage.selectApplication('PROTEUS');
    await apolloAuth.homePage.selectMenu('Picking Dashboard');
    
    await assertApplicationNavigated(page, 'PROTEUS');
    
    const criticalErrors = errorTracker.getCriticalErrors();
    await assertNoCriticalConsoleErrors(criticalErrors);
  });
  
  test('should navigate to TALOS application', async ({ apolloAuth, page }) => {
    const errorTracker = new ConsoleErrorTracker(page);
    const config = getWmsConfig();
    
    // Return to Apollo home
    await page.goto(config.apolloHomeUrl);
    
    await apolloAuth.homePage.selectApplication('TALOS');
    await apolloAuth.homePage.selectMenu('Packing Inquiry');
    
    await assertApplicationNavigated(page, 'TALOS');
    
    const criticalErrors = errorTracker.getCriticalErrors();
    await assertNoCriticalConsoleErrors(criticalErrors);
  });
  
  test('should navigate to ATLAS application', async ({ apolloAuth, page }) => {
    const errorTracker = new ConsoleErrorTracker(page);
    const config = getWmsConfig();
    
    // Return to Apollo home
    await page.goto(config.apolloHomeUrl);
    
    await apolloAuth.homePage.selectApplication('ATLAS');
    await apolloAuth.homePage.selectMenu('Manifest Package');
    
    await assertApplicationNavigated(page, 'ATLAS');
    
    const criticalErrors = errorTracker.getCriticalErrors();
    await assertNoCriticalConsoleErrors(criticalErrors);
  });
});
