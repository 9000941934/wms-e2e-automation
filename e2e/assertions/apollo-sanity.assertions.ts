import { expect, type Page } from '@playwright/test';
import { ApolloHomePage } from '@pages/apollo/apollo-home.page';
import { TalosPackageInquiryPage } from '@pages/talos/package-inquiry.page';

/**
 * Assert user is authenticated and on Apollo home page
 * 
 * Validates that:
 * - User is on Apollo home page (isOnHomePage returns true)
 * - Welcome message is displayed and contains "WELCOME:"
 * - If username provided, welcome message contains that username
 * 
 * @param homePage - ApolloHomePage instance
 * @param expectedUsername - Optional username to verify in welcome message
 * 
 * @example
 * await assertApolloAuthenticated(homePage);
 * await assertApolloAuthenticated(homePage, 'TESTUSER01');
 */
export async function assertApolloAuthenticated(
  homePage: ApolloHomePage, 
  expectedUsername?: string
): Promise<void> {
  expect(await homePage.isOnHomePage()).toBe(true);
  const welcomeMsg = await homePage.getWelcomeMessage();
  expect(welcomeMsg).toMatch(/WELCOME:/i);
  
  if (expectedUsername) {
    expect(welcomeMsg).toContain(expectedUsername);
  }
}

/**
 * Assert application navigation succeeded
 * 
 * Verifies the page URL changed to match the expected application pattern.
 * Each WMS application has a distinct URL pattern:
 * - PROTEUS: /proteus/
 * - TALOS: /GUI/
 * - ATLAS: /atlas/
 * 
 * @param page - Playwright Page instance
 * @param appName - Application name (case-insensitive)
 * @throws {Error} if appName is not recognized
 * 
 * @example
 * await assertApplicationNavigated(page, 'PROTEUS');
 * await assertApplicationNavigated(page, 'TALOS');
 */
export async function assertApplicationNavigated(
  page: Page, 
  appName: string
): Promise<void> {
  const url = page.url();
  
  switch (appName.toUpperCase()) {
    case 'PROTEUS':
      expect(url).toMatch(/proteus/i);
      break;
    case 'TALOS':
      expect(url).toMatch(/GUI/i);
      break;
    case 'ATLAS':
      expect(url).toMatch(/atlas/i);
      break;
    default:
      throw new Error(`Unknown application: ${appName}`);
  }
}

/**
 * Assert Talos inquiry results are valid
 * 
 * Validates that:
 * - Results grid has at least the minimum expected number of results
 * - Result count is greater than or equal to minResults
 * 
 * Use this for any Talos inquiry page (Package, Shipment, Tote).
 * 
 * @param inquiryPage - Any Talos inquiry page object with getResultsCount() method
 * @param minResults - Minimum expected results (default: 1)
 * 
 * @example
 * await assertTalosInquiryResults(packageInquiryPage);
 * await assertTalosInquiryResults(packageInquiryPage, 5);
 */
export async function assertTalosInquiryResults(
  inquiryPage: TalosPackageInquiryPage | any, 
  minResults: number = 1
): Promise<void> {
  const count = await inquiryPage.getResultsCount();
  expect(count).toBeGreaterThanOrEqual(minResults);
}

/**
 * Assert package found in Talos results
 * 
 * Searches the results grid for a specific package ID and verifies it exists.
 * 
 * @param packagePage - TalosPackageInquiryPage instance
 * @param packageId - Package ID to find (e.g., "1234567")
 * 
 * @example
 * await assertPackageInResults(packagePage, '1234567');
 */
export async function assertPackageInResults(
  packagePage: TalosPackageInquiryPage, 
  packageId: string
): Promise<void> {
  const found = await packagePage.findPackageInResults(packageId);
  expect(found).toBe(true);
}

/**
 * Assert logout succeeded (redirected to login page)
 * 
 * Verifies user was redirected to login or auth page after logout.
 * URL should contain "login" or "auth" after successful logout.
 * 
 * @param page - Playwright Page instance
 * 
 * @example
 * await homePage.logout();
 * await assertLoggedOut(page);
 */
export async function assertLoggedOut(page: Page): Promise<void> {
  const url = page.url();
  expect(url).toMatch(/login|auth/i);
}

/**
 * Assert no critical console errors
 * 
 * Filters out acceptable errors (documented in apollo-sanity.md knowledge base):
 * - /cookie/create endpoint errors (expected during cookie seeding)
 * - apolloMenu/token endpoint errors (expected during multi-host setup)
 * 
 * Critical errors are those that don't match the acceptable patterns.
 * 
 * @param errors - Array of console error objects captured during test
 * 
 * @example
 * const errors = consoleErrorTracker.getErrors();
 * await assertNoCriticalConsoleErrors(errors);
 */
export async function assertNoCriticalConsoleErrors(errors: any[]): Promise<void> {
  const criticalErrors = errors.filter(e => 
    !e.message.match(/cookie\/create|apolloMenu\/token/i)
  );
  expect(criticalErrors).toHaveLength(0);
}

/**
 * Assert menu navigation completed successfully
 * 
 * After selecting application and menu, verifies:
 * - Page URL changed (not on Apollo home)
 * - Page finished loading (loadState is domcontentloaded)
 * 
 * @param page - Playwright Page instance
 * @param apolloHomeUrl - Apollo home page URL to verify we navigated away
 * 
 * @example
 * await homePage.selectApplication('PROTEUS');
 * await homePage.selectMenu('Run WorkPlan');
 * await assertMenuNavigationCompleted(page, config.apolloHomeUrl);
 */
export async function assertMenuNavigationCompleted(
  page: Page, 
  apolloHomeUrl: string
): Promise<void> {
  const currentUrl = page.url();
  // Verify we navigated away from Apollo home
  expect(currentUrl).not.toBe(apolloHomeUrl);
  
  // Wait for page to finish loading
  await page.waitForLoadState('domcontentloaded');
  
  // Verify URL is not empty/blank
  expect(currentUrl).toBeTruthy();
  expect(currentUrl.length).toBeGreaterThan(0);
}

/**
 * Assert page is on expected inquiry screen
 * 
 * Generic assertion for any inquiry page that has an isOn[PageName]Page method.
 * Verifies the inquiry page loaded correctly by checking visibility of key elements.
 * 
 * @param inquiryPage - Any inquiry page object with isOn...Page() method
 * @param pageName - Human-readable page name for error messages
 * 
 * @example
 * await assertOnInquiryPage(packagePage, 'Package Inquiry');
 * await assertOnInquiryPage(shipmentPage, 'Shipment Inquiry');
 */
export async function assertOnInquiryPage(
  inquiryPage: any,
  pageName: string
): Promise<void> {
  // Try common method names
  const methodName = `isOn${pageName.replace(/\s+/g, '')}Page`;
  
  if (typeof inquiryPage[methodName] === 'function') {
    const isOnPage = await inquiryPage[methodName]();
    expect(isOnPage, `Should be on ${pageName} page`).toBe(true);
  } else if (typeof inquiryPage.isOnPackageInquiryPage === 'function') {
    // Fallback for known inquiry pages
    const isOnPage = await inquiryPage.isOnPackageInquiryPage();
    expect(isOnPage, `Should be on ${pageName} page`).toBe(true);
  } else {
    throw new Error(
      `Cannot verify ${pageName} page - no verification method found on page object`
    );
  }
}
