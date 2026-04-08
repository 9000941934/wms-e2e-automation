import { type Page, type Locator } from '@playwright/test';
import { BasePage } from '../base.page';

/**
 * Page Object Model for Talos Package Inquiry
 * 
 * URL: /GUI/WMPackage/index
 * 
 * Provides search functionality for packages with advanced search criteria
 * including status range filtering (From: Printed, To: Shipped by default).
 * 
 * @see docs/knowledge/apollo-sanity.md Flow 4
 */
export class TalosPackageInquiryPage extends BasePage {
  // Search fields
  private readonly packageSearchField: Locator;
  private readonly workPlanSearchField: Locator;
  private readonly shipmentSearchField: Locator;

  // Advanced search section
  private readonly advancedSearchSection: Locator;
  
  // Status range dropdowns (Chosen.js widgets)
  private readonly fromStatusDropdown: Locator;
  private readonly toStatusDropdown: Locator;

  // Actions
  private readonly searchButton: Locator;

  // Results
  private readonly resultsGrid: Locator;
  private readonly searchScreenHeading: Locator;

  constructor(page: Page) {
    super(page);

    // Search fields - using getByRole for semantic locators
    this.packageSearchField = this.page.getByRole('textbox', { name: 'Enter Package' });
    this.workPlanSearchField = this.page.getByRole('textbox', { name: 'Enter Work Plan' });
    this.shipmentSearchField = this.page.getByRole('textbox', { name: 'Enter Shipment' });

    // Advanced search section
    this.advancedSearchSection = this.page.getByRole('heading', { name: / Advanced Search Criteria/ });

    // Status dropdowns - native comboboxes (not Chosen.js)
    this.fromStatusDropdown = this.page.getByLabel('From Status');
    this.toStatusDropdown = this.page.getByLabel('To Status');

    // Search button
    this.searchButton = this.page.getByRole('button', { name: 'Search' });

    // Results grid - using grid role
    this.resultsGrid = this.page.locator('grid').first();

    // Page heading (note: leading space in text)
    this.searchScreenHeading = this.page.getByRole('heading', { name: / Search Screen/ });
  }

  /**
   * Navigates to the Package Inquiry page
   */
  async navigate(): Promise<void> {
    await this.goto('/GUI/WMPackage/index');
    await this.waitForPageLoad();
  }

  /**
   * Searches for a package by its ID
   * @param packageId - The package ID to search for
   */
  async searchByPackageId(packageId: string): Promise<void> {
    await this.packageSearchField.fill(packageId);
    await this.executeSearch();
  }

  /**
   * Searches for packages by work plan
   * @param workPlanId - The work plan ID to search for
   */
  async searchByWorkPlan(workPlanId: string): Promise<void> {
    await this.workPlanSearchField.fill(workPlanId);
    await this.executeSearch();
  }

  /**
   * Sets the status range for advanced search
   * @param fromStatus - Starting status (e.g., "Printed")
   * @param toStatus - Ending status (e.g., "Shipped")
   */
  async setStatusRange(fromStatus: string, toStatus: string): Promise<void> {
    await this.fromStatusDropdown.selectOption(fromStatus);
    await this.toStatusDropdown.selectOption(toStatus);
  }

  /**
   * Executes the search operation
   */
  async executeSearch(): Promise<void> {
    await this.searchButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Gets the count of results in the grid
   * @returns Number of result rows
   */
  async getResultsCount(): Promise<number> {
    // Count rows in results grid (excluding header row)
    const rows = await this.resultsGrid.getByRole('row').count();
    return Math.max(0, rows - 1); // Subtract header row
  }

  /**
   * Checks if a specific package ID appears in the results
   * @param packageId - The package ID to find
   * @returns True if package is found in results
   */
  async findPackageInResults(packageId: string): Promise<boolean> {
    // First wait for results grid to be visible (or no results message)
    await this.page.waitForLoadState('networkidle', { timeout: 10000 });
    
    // Try multiple strategies to find the package
    // Strategy 1: Look for package as a link (clickable package number)
    const packageLink = this.page.getByRole('link', { name: packageId, exact: true });
    const linkVisible = await packageLink.isVisible({ timeout: 2000 }).catch(() => false);
    if (linkVisible) return true;
    
    // Strategy 2: Look for package text anywhere in the page
    const packageText = this.page.locator(`text="${packageId}"`).first();
    const textVisible = await packageText.isVisible({ timeout: 2000 }).catch(() => false);
    if (textVisible) return true;
    
    // Strategy 3: Look in table cells
    const packageCell = this.page.locator(`td:has-text("${packageId}")`).first();
    const cellVisible = await packageCell.isVisible({ timeout: 2000 }).catch(() => false);
    
    return cellVisible;
  }

  /**
   * Gets the status of a specific package from the results grid
   * @param packageId - The package ID to lookup
   * @returns The status text, or null if not found
   */
  async getPackageStatus(packageId: string): Promise<string | null> {
    // Find the package link in the page
    const packageLink = this.page.getByRole('link', { name: packageId, exact: true });
    const isVisible = await packageLink.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (!isVisible) {
      // Try finding by text in table
      const packageCell = this.page.locator(`td:has-text("${packageId}")`).first();
      const cellVisible = await packageCell.isVisible({ timeout: 2000 }).catch(() => false);
      
      if (!cellVisible) {
        return null;
      }
      
      // Get parent row, then find status cell (column index 2: checkbox=0, package=1, status=2)
      const row = packageCell.locator('xpath=ancestor::tr');
      const statusCell = row.locator('td').nth(2);
      return await statusCell.innerText().catch(() => null);
    }

    // Navigate to parent row, then find the Status cell
    const row = packageLink.locator('xpath=ancestor::tr');
    const statusCell = row.locator('td').nth(2); // Assuming: checkbox(0), package(1), status(2)
    return await statusCell.innerText().catch(() => null);
  }

  /**
   * Verifies the page is loaded correctly
   * @returns True if on Package Inquiry page
   */
  async isOnPackageInquiryPage(): Promise<boolean> {
    const headingVisible = await this.searchScreenHeading.isVisible();
    const searchFieldVisible = await this.packageSearchField.isVisible();
    return headingVisible && searchFieldVisible;
  }

  /**
   * Checks if the advanced search section is visible
   * @returns True if advanced search section is visible
   */
  async isAdvancedSearchVisible(): Promise<boolean> {
    return await this.advancedSearchSection.isVisible();
  }
}
