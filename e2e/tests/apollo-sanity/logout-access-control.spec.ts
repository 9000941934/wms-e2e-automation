import { test as apolloAuthTest, expect } from '../../fixtures/apollo-auth.fixture';
import { getWmsConfig } from '../../config/environments';
import { assertLoggedOut } from '../../assertions/apollo-sanity.assertions';


const test = apolloAuthTest;

test.describe('Logout and Access Control @apollo-sanity', () => {
  test.setTimeout(120_000);
  
  test('should logout successfully and redirect to login', async ({ apolloAuth, page }) => {
    await apolloAuth.homePage.logout();
    
    await assertLoggedOut(page);
    
    const heading = page.getByText('Network Sign In');
    await expect(heading).toBeVisible();
  });
  
  test('should deny access to Apollo home without authentication', async ({ page }) => {
    const config = getWmsConfig();
    
    // Attempt to access Apollo home
    await page.goto(config.apolloHomeUrl);
    
    // Should redirect to login
    await assertLoggedOut(page);
    
    // Verify session cookies cleared or expired
    const cookies = await page.context().cookies();
    const jsessionCookies = cookies.filter(c => c.name === 'JSESSIONID');
    
    // Either no cookies or all expired
    const activeCookies = jsessionCookies.filter(c => 
      !c.expires || c.expires * 1000 > Date.now()
    );
    expect(activeCookies.length).toBe(0);
  });
  
  test('should deny access to protected pages without authentication', async ({ page }) => {
    const config = getWmsConfig();
    
    // Attempt Proteus deep link
    await page.goto(`${config.proteusUrl}pickingDashboard/list`);
    await assertLoggedOut(page);
    
    // Attempt Talos deep link
    await page.goto(`${config.talosUrl}WMPackage/index`);
    await assertLoggedOut(page);
  });
});
