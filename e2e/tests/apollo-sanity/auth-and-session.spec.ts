import { test as apolloAuthTest, expect } from '../../fixtures/apollo-auth.fixture';
import { ConsoleErrorTracker } from '../../utils/console-error-tracker';
import { assertApolloAuthenticated, assertNoCriticalConsoleErrors } from '../../assertions/apollo-sanity.assertions';


const test = apolloAuthTest;

test.describe('Authentication & Session Establishment @apollo-sanity', () => {
  test.setTimeout(120_000);
  
  test('should login successfully and display welcome message', async ({ apolloAuth, page }) => {
    const errorTracker = new ConsoleErrorTracker(page);
    
    await assertApolloAuthenticated(apolloAuth.homePage);
    
    const username = await apolloAuth.homePage.extractUsername();
    console.log(`Authenticated as: ${username}`);
    
    const criticalErrors = errorTracker.getCriticalErrors();
    await assertNoCriticalConsoleErrors(criticalErrors);
  });
  
  test('should establish multi-host cookies', async ({ apolloAuth, page }) => {
    const cookies = await page.context().cookies();
    const jsessionCookies = cookies.filter(c => c.name === 'JSESSIONID');
    
    console.log(`JSESSIONID cookies found: ${jsessionCookies.length}`);
    console.log(`Cookie domains: ${jsessionCookies.map(c => c.domain).join(', ')}`);
    
    // Expect at least 4 JSESSIONID cookies (Apollo, Proteus, Talos, Atlas)
    expect(jsessionCookies.length).toBeGreaterThanOrEqual(4);
  });
  
  test('should handle cookie seeding errors gracefully', async ({ apolloAuth, page }) => {
    const errorTracker = new ConsoleErrorTracker(page);
    
    const allErrors = errorTracker.getAllErrors();
    const cookieErrors = allErrors.filter(e => e.message.match(/cookie\/create/i));
    console.log(`Cookie seeding errors (acceptable): ${cookieErrors.length}`);
    
    const criticalErrors = errorTracker.getCriticalErrors();
    await assertNoCriticalConsoleErrors(criticalErrors);
  });
});
