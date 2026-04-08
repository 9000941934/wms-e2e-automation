import { test as base } from '@playwright/test';
import { WmsLoginPage } from '@pages/wms/wms-login.page';
import { ApolloHomePage } from '@pages/apollo/apollo-home.page';
import { getWmsConfig } from '@config/environments';
import { seedCookiesForAllApps } from '@utils/cookie-seeding';

export interface ApolloAuthFixture {
  apolloAuth: {
    loginPage: WmsLoginPage;
    homePage: ApolloHomePage;
    isAuthenticated: boolean;
  };
}

export const test = base.extend<ApolloAuthFixture>({
  apolloAuth: async ({ page }, use) => {
    const config = getWmsConfig();
    const loginPage = new WmsLoginPage(page);
    const homePage = new ApolloHomePage(page);
    
    // Navigate to login
    await page.goto(config.wmsLoginUrl);
    
    // Perform login
    await loginPage.login(config.username, config.password);
    
    // Seed cookies for multi-host access
    await seedCookiesForAllApps(page, config.tokenEndpointPath, {
      logLevel: 'info',
      perUrlTimeoutMs: 15000,
      postGotoIdleMs: 3000,
      probeOriginsAfterSeeding: true,
      expectedCookieName: 'JSESSIONID',
      allowedApps: config.allowedApps,  // Filter to configured apps only
    } as any);
    
    // Navigate to Apollo home page (application selection hub)
    await page.goto(config.apolloHomeUrl);
    await page.waitForLoadState('domcontentloaded');
    
    // Verify we're on the home page (should see welcome message and app dropdown)
    const isAuthenticated = await homePage.isOnHomePage();
    
    // Provide fixture to test
    await use({
      loginPage,
      homePage,
      isAuthenticated,  // Result from isOnHomePage() check
    });
    
    // Cleanup: logout after test
    await homePage.logout();
  },
});

export { expect } from '@playwright/test';
