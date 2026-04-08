import { type Page } from '@playwright/test';
import { BasePage } from '@pages/base.page';
import { selectChosenOption, waitForChosenReady } from '@utils/chosen-dropdown';

/**
 * Page Object for Apollo home page — the navigation hub for all WMS applications.
 *
 * After login, users land on Apollo home where they select an application
 * (PROTEUS, TALOS, ATLAS, etc.) from the first dropdown, then a context-specific
 * menu from the second dropdown. This POM owns that navigation chrome and
 * welcome message validation.
 *
 * URL Pattern: http://{host}:{port}/MSTWMWeb/
 */
export class ApolloHomePage extends BasePage {
  // Locators
  private readonly welcomeMessage = this.page.getByText(/WELCOME:/i);
  private readonly logoutLink = this.page.locator('#logoutHeader');  // Use specific ID to avoid strict mode violation (2 logout links exist)
  
  // Chosen.js dropdown container locators
  // Note: Actual container IDs may need adjustment after DOM inspection
  private readonly appDropdownContainer = this.page.locator('#application_menu_chosen');
  private readonly menuDropdownContainer = this.page.locator('#subMenuSelect_chosen');

  constructor(page: Page) {
    super(page);
  }

  /**
   * Gets the welcome message text displayed after login.
   *
   * Expected format: "WELCOME: [Username]"
   *
   * @returns Promise resolving to the full welcome message text
   *
   * @example
   * const message = await apolloHome.getWelcomeMessage();
   * // Returns: "WELCOME: TESTUSER01"
   */
  async getWelcomeMessage(): Promise<string> {
    return this.welcomeMessage.innerText();
  }

  /**
   * Extracts just the username from the welcome message.
   *
   * Parses the "WELCOME: [Username]" pattern and returns only the username portion.
   *
   * @returns Promise resolving to the username (e.g., "TESTUSER01")
   * @throws {Error} if welcome message format doesn't match expected pattern
   *
   * @example
   * const username = await apolloHome.extractUsername();
   * // Returns: "TESTUSER01"
   */
  async extractUsername(): Promise<string> {
    const fullMessage = await this.getWelcomeMessage();
    const match = fullMessage.match(/WELCOME:\s*(.+)/i);
    
    if (!match || !match[1]) {
      throw new Error(`Failed to extract username from welcome message: "${fullMessage}"`);
    }
    
    return match[1].trim();
  }

  /**
   * Selects a WMS application from the application dropdown.
   *
   * Available applications (9 total):
   * - WAVELESS
   * - PROTEUS
   * - Storage Optimization
   * - GEN_CONFIG
   * - RTV
   * - WPS
   * - ATLAS
   * - ARES
   * - TALOS
   *
   * After selection, waits for the menu dropdown to become ready before
   * returning — the menu widget is re-initialized asynchronously by Chosen.js
   * after the application changes.
   *
   * @param appName - Visible text of the application to select (e.g., "PROTEUS", "TALOS")
   *
   * @example
   * await apolloHome.selectApplication('PROTEUS');
   */
  async selectApplication(appName: string): Promise<void> {
    await selectChosenOption(this.page, 'application_menu_chosen', appName);
    await waitForChosenReady(this.page, 'subMenuSelect_chosen');
  }

  /**
   * Selects a menu item from the menu dropdown.
   *
   * The menu dropdown is context-specific based on the selected application.
   * Menu options change dynamically after application selection.
   *
   * After the click, the page may navigate to the selected module.
   * This method waits for domcontentloaded before returning.
   *
   * @param menuName - Visible text of the menu item to select
   *
   * @example
   * await apolloHome.selectApplication('PROTEUS');
   * await apolloHome.selectMenu('Run WorkPlan');
   */
  async selectMenu(menuName: string): Promise<void> {
    await selectChosenOption(this.page, 'subMenuSelect_chosen', menuName);
    await this.page.waitForLoadState('domcontentloaded');
  }

  /**
   * Performs logout action by clicking the logout link.
   *
   * After clicking logout, waits for navigation to complete.
   *
   * @example
   * await apolloHome.logout();
   */
  async logout(): Promise<void> {
    await this.logoutLink.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  /**
   * Validates that the current page is the Apollo home page.
   *
   * Checks if the current URL contains '/MSTWMWeb/' and the welcome message is visible.
   *
   * @returns Promise resolving to true if on Apollo home page, false otherwise
   *
   * @example
   * const isHome = await apolloHome.isOnHomePage();
   * expect(isHome).toBe(true);
   */
  async isOnHomePage(): Promise<boolean> {
    const url = this.page.url();
    const hasCorrectUrl = url.includes('/MSTWMWeb/');
    const welcomeVisible = await this.welcomeMessage.isVisible().catch(() => false);
    
    return hasCorrectUrl && welcomeVisible;
  }
}
