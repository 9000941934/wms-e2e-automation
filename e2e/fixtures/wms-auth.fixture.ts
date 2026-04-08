import { test as base, type BrowserContext, type Page } from '@playwright/test';
import { getWmsConfig } from '@config/environments';
import { WmsLoginPage } from '@pages/wms/wms-login.page';
import { seedCookiesForAllApps } from '@utils/cookie-seeding';

export type WmsAuthFixtures = {
  wmsContext: BrowserContext;
  wmsPage: Page;
};

export const wmsAuthTest = base.extend<WmsAuthFixtures>({
  wmsContext: async ({ browser }, use) => {
    // WMS runs on different hosts than the Order Integration localhost app —
    // a separate context ensures cookies are isolated and there is no cross-
    // contamination with the default Playwright context.
    const context = await browser.newContext();
    await use(context);
    await context.close();
  },

  wmsPage: async ({ wmsContext }, use) => {
    const wmsConfig = getWmsConfig();

    // Credentials are loaded automatically by getWmsConfig() from environment variables.
    // If credentials are missing, getWmsConfig() will throw a descriptive error.

    const page = await wmsContext.newPage();
    const loginPage = new WmsLoginPage(page);

    // Login must complete before cookie seeding: the token endpoint requires
    // an active session cookie obtained during the login flow.
    await loginPage.navigateAndLogin(
      wmsConfig.wmsLoginUrl,
      wmsConfig.username,
      wmsConfig.password,
    );

    const result = await seedCookiesForAllApps(page, wmsConfig.tokenEndpointPath, {
      logLevel: 'info',
      perUrlTimeoutMs: 15_000,
      postGotoIdleMs: 3_000,
      probeOriginsAfterSeeding: true,
      expectedCookieName: 'JSESSIONID',
    });

    if (!result.expectedCookiePresent) {
      console.warn(
        '[wmsAuthFixture] Cookie seeding completed but JSESSIONID was not found in any seeded ' +
          'origin. WMS module tests may fail with auth errors. ' +
          `Opened ${result.opened.length} URL(s), failures: ${result.failures.length}.`,
      );
    }

    // Page is intentionally not closed here — context.close() (called in
    // wmsContext teardown) disposes all pages owned by this context.
    await use(page);
  },
});
