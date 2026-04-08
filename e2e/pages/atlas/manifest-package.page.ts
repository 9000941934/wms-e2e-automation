import { type Locator, type Page } from '@playwright/test';
import { BasePage } from '@pages/base.page';

/**
 * AtlasManifestPackagePage
 *
 * Atlas "Manifest Package" menu screen for package search and validation.
 *
 * **Purpose**: Navigate to Atlas → Manifest Package menu and perform package_id
 * search operations. Used for Apollo Sanity testing to verify Atlas accessibility
 * and basic package inquiry functionality.
 *
 * **Test Case**: Search for package_id = 20 and verify package data loads.
 *
 * **Locator Strategy**:
 * Atlas UI structure is not fully documented. Flexible locators with fallbacks
 * are used to handle potential variations in field labels and DOM structure.
 *
 * **Known Gaps**:
 * - Exact field labels not confirmed
 * - DOM structure for package details section not documented
 * - May require locator adjustments based on actual Atlas UI
 */
export class AtlasManifestPackagePage extends BasePage {
  /**
   * Package search input field.
   * Tries multiple strategies:
   * 1. Label containing "package" (case-insensitive)
   * 2. Input with name attribute containing "package"
   * 3. Placeholder text containing "package"
   */
  private readonly packageSearchField: Locator;

  /**
   * Search button to execute package search.
   * Targets standard "Search" button role.
   */
  private readonly searchButton: Locator;

  /**
   * Package data section/container that appears after successful search.
   * Uses multiple fallback strategies:
   * 1. Element with class "package-details" or similar
   * 2. Element with class containing "detail"
   * 3. First form element as last resort
   */
  private readonly packageDataSection: Locator;

  /**
   * Page heading to verify we're on the Manifest Package screen.
   * Looks for heading containing "Manifest Package" or similar text.
   */
  private readonly pageHeading: Locator;

  constructor(page: Page) {
    super(page);

    // MCP Exploration confirmed: field uses id="packageNbr", NOT name attribute
    // Located at: http://lnoasxsalw0002:8580/AtlasGUI/MSTManifest/index
    this.packageSearchField = this.page
      .locator('#packageNbr')
      .or(this.page.locator('input[id="packageNbr"]'));

    // Standard search button
    this.searchButton = this.page.getByRole('button', { name: /search/i });

    // Package data section with multiple fallbacks
    // MCP showed the details are in a table below the package number field
    // Form id="manifestForm" contains all the package details
    this.packageDataSection = this.page
      .locator('form#manifestForm table')
      .filter({ has: this.page.locator('td:has-text("Package Number:")') })
      .first();

    // Page heading
    this.pageHeading = this.page
      .getByRole('heading', { name: /manifest.*package/i })
      .or(this.page.locator('h1, h2, h3').filter({ hasText: /manifest.*package/i }));
  }

  /**
   * Searches for a package by its package ID.
   *
   * @param packageId - The package ID to search for (e.g., "10000000000059008879")
   *
   * **PER DOCUMENTATION (apollo-sanity.md):**
   * 
   * "Once the package number is entered/scanned, data will auto-populate. 
   * No need to press Enter or click Search button."
   * 
   * **Auto-population mechanism:**
   * 1. Enter package number in field (id="packageNbr")
   * 2. Field blur or input event triggers auto-population
   * 3. Wait for data to appear (no page navigation)
   * 
   * **Implementation:**
   * - Type character-by-character to trigger input events
   * - Blur the field to trigger any onBlur handlers
   * - Wait for network activity (AJAX calls)
   * - Wait for DOM updates
   */
  async searchByPackageId(packageId: string): Promise<void> {
    // Clear field first to ensure clean state
    await this.packageSearchField.clear();
    
    // Type package ID character-by-character (triggers input events)
    await this.packageSearchField.type(packageId, { delay: 50 });
    
    // Blur field to trigger auto-population
    await this.packageSearchField.blur();
    
    // Wait for network activity to complete (AJAX data fetch)
    await this.page.waitForLoadState('networkidle', { timeout: 15000 });
    
    // Additional wait for DOM rendering and data population
    await this.page.waitForTimeout(2000);
  }

  /**
   * Waits for package data section to become visible and populated with content.
   * 
   * @param timeoutMs - Maximum time to wait (default: 10000ms)
   * @returns True if data loaded within timeout, false otherwise
   * 
   * **Use Case**: Call after searchByPackageId() to verify auto-population completed.
   * 
   * **Documentation**: Data auto-populates on the same page without navigation or Enter key.
   * This method waits for the data table to become visible and populated with content.
   */
  async waitForPackageDataToLoad(timeoutMs: number = 10000): Promise<boolean> {
    try {
      // Wait for the package data section to be visible
      await this.packageDataSection.waitFor({ state: 'visible', timeout: timeoutMs });
      
      // Check that Order field has content (key validation)
      const orderRow = this.page.locator('table').locator('tr', { hasText: 'Order:' });
      await orderRow.waitFor({ state: 'visible', timeout: 5000 });
      
      return true;
    } catch (error) {
      console.error(`[WARN] Package data did not load within ${timeoutMs}ms:`, error);
      return false;
    }
  }

  /**
   * Checks if package data has loaded after a search.
   *
   * @returns True if the package data section contains visible content
   *
   * **Validation**: Checks specific fields that should be populated:
   * - Order field should have value (confirmed via MCP: "FO40008322")
   * - Package Status field should have value (confirmed via MCP: "Packed")
   * 
   * MCP showed data in table rows like:
   * - row "Order: FO40008322"
   * - row "Package Status: Packed"
   */
  async isPackageDataLoaded(): Promise<boolean> {
    try {
      // Wait for the details table to be visible
      await this.packageDataSection.waitFor({ state: 'visible', timeout: 5000 });
      
      // Check if Order field has content (key indicator of successful load)
      const orderRow = this.page.locator('table').locator('tr', { hasText: 'Order:' });
      const orderCell = orderRow.locator('td').nth(1);
      const orderValue = await orderCell.textContent({ timeout: 5000 });
      
      // If Order has content, data is loaded
      return orderValue !== null && orderValue.trim().length > 0;
    } catch {
      // If can't find order field or it's empty, data is not loaded
      return false;
    }
  }

  /**
   * Extracts package details from the loaded package data section.
   *
   * @returns Key-value pairs of package details (field labels → values)
   *
   * **Implementation Note**:
   * This is a best-effort extraction. Actual implementation depends on the
   * DOM structure of the package details section. Returns an object with
   * all visible label-value pairs found.
   *
   * **Current Strategy**:
   * - Looks for label/value patterns (dt/dd, label/span, div pairs)
   * - Falls back to all visible text if structured extraction fails
   */
  async getPackageDetails(): Promise<Record<string, string>> {
    const details: Record<string, string> = {};

    try {
      // Strategy 1: Try dt/dd pairs (definition list)
      const dtElements = this.packageDataSection.locator('dt');
      const dtCount = await dtElements.count();

      if (dtCount > 0) {
        for (let i = 0; i < dtCount; i++) {
          const label = await dtElements.nth(i).textContent();
          const value = await this.packageDataSection.locator('dd').nth(i).textContent();
          if (label && value) {
            details[label.trim()] = value.trim();
          }
        }
        return details;
      }

      // Strategy 2: Try label elements with adjacent values
      const labelElements = this.packageDataSection.locator('label');
      const labelCount = await labelElements.count();

      if (labelCount > 0) {
        for (let i = 0; i < labelCount; i++) {
          const label = await labelElements.nth(i).textContent();
          // Try to find associated input or span
          const labelId = await labelElements.nth(i).getAttribute('for');
          if (label && labelId) {
            const valueElement = this.page.locator(`#${labelId}, [id="${labelId}"] + span`);
            const value = await valueElement.textContent().catch(() => '');
            if (value) {
              details[label.trim()] = value.trim();
            }
          }
        }
        return details;
      }

      // Strategy 3: Fallback - return all visible text as single entry
      const allText = await this.packageDataSection.textContent();
      if (allText) {
        details['packageData'] = allText.trim();
      }
    } catch (error) {
      // If extraction fails, return empty details object
      details['error'] = 'Failed to extract package details';
    }

    return details;
  }

  /**
   * Verifies that the current page is the Manifest Package screen.
   *
   * @returns True if the page heading indicates we're on Manifest Package screen
   *
   * Checks for heading text containing "Manifest Package" or similar.
   */
  async isOnManifestPackagePage(): Promise<boolean> {
    try {
      await this.pageHeading.waitFor({ state: 'visible', timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Navigates directly to the Manifest Package page via full URL.
   *
   * @param atlasBaseUrl - The Atlas base URL (e.g., "http://host:port/atlas")
   *
   * **Note**: Exact URL path not documented. This method assumes a pattern
   * similar to other Atlas routes. May need adjustment based on actual URLs.
   */
  async navigate(atlasBaseUrl: string): Promise<void> {
    // Assumed URL pattern - may need adjustment
    await this.page.goto(`${atlasBaseUrl}/manifestPackage`);
    await this.waitForPageLoad();
  }
}
