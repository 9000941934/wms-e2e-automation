import { type Page, type Locator } from '@playwright/test';
import { BasePage } from '../base.page';
import { selectChosenOption } from '../../utils/chosen-dropdown';

/**
 * Page Object Model for Talos Tote Inquiry
 * 
 * URL: /GUI/WMTote/index (inferred)
 * 
 * Provides search functionality for totes with advanced search criteria
 * including status range filtering (From: Created, To: Inducted).
 * 
 * @see docs/knowledge/apollo-sanity.md Flow 6
 */
export class TalosToteInquiryPage extends BasePage {
  // Search fields
  private readonly toteSearchField: Locator;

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

    // Search field - using getByRole for semantic locator
    this.toteSearchField = this.page.getByRole('textbox', { name: 'Enter Tote Number' });

    // Advanced search section
    this.advancedSearchSection = this.page.getByRole('heading', { name: / Advanced Search Criteria/ });

    // Status dropdowns - Chosen.js containers
    this.fromStatusDropdown = this.page.locator('#fromStatus_chosen');
    this.toStatusDropdown = this.page.locator('#toStatus_chosen');

    // Search button
    this.searchButton = this.page.getByRole('button', { name: 'Search' });

    // Results grid - using grid role
    this.resultsGrid = this.page.locator('grid').first();

    // Page heading (note: leading space in text)
    this.searchScreenHeading = this.page.getByRole('heading', { name: / Search Screen/ });
  }

  /**
   * Navigates to the Tote Inquiry page
   */
  async navigate(): Promise<void> {
    await this.goto('/GUI/WMTote/index');
    await this.waitForPageLoad();
  }

  /**
   * Searches for a tote by its number
   * @param toteNumber - The tote number to search for
   */
  async searchByToteNumber(toteNumber: string): Promise<void> {
    await this.toteSearchField.fill(toteNumber);
    await this.executeSearch();
  }

  /**
   * Sets the status range for advanced search
   * @param fromStatus - Starting status (e.g., "Created")
   * @param toStatus - Ending status (e.g., "Inducted")
   */
  async setStatusRange(fromStatus: string, toStatus: string): Promise<void> {
    await selectChosenOption(this.page, 'fromStatus_chosen', fromStatus);
    await selectChosenOption(this.page, 'toStatus_chosen', toStatus);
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
    const rows = await this.resultsGrid.locator('tr').count();
    return rows;
  }

  /**
   * Checks if a specific tote number appears in the results
   * @param toteNumber - The tote number to find
   * @returns True if tote is found in results
   */
  async findToteInResults(toteNumber: string): Promise<boolean> {
    // First wait for results grid to be visible
    await this.page.waitForLoadState('networkidle', { timeout: 10000 });
    
    // Try multiple strategies to find the tote
    // Strategy 1: Look for tote as a link (clickable tote number)
    const toteLink = this.page.getByRole('link', { name: toteNumber, exact: true });
    const linkVisible = await toteLink.isVisible({ timeout: 2000 }).catch(() => false);
    if (linkVisible) return true;
    
    // Strategy 2: Look for tote text anywhere in the page
    const toteText = this.page.locator(`text="${toteNumber}"`).first();
    const textVisible = await toteText.isVisible({ timeout: 2000 }).catch(() => false);
    if (textVisible) return true;
    
    // Strategy 3: Look in table cells
    const toteCell = this.page.locator(`td:has-text("${toteNumber}")`).first();
    const cellVisible = await toteCell.isVisible({ timeout: 2000 }).catch(() => false);
    
    return cellVisible;
  }

  /**
   * Gets the status of a specific tote from the results grid
   * @param toteNumber - The tote number to lookup
   * @returns The status text, or null if not found
   */
  async getToteStatus(toteNumber: string): Promise<string | null> {
    // Find the tote link in the page
    const toteLink = this.page.getByRole('link', { name: toteNumber, exact: true });
    const isVisible = await toteLink.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (!isVisible) {
      // Try finding by text in table
      const toteCell = this.page.locator(`td:has-text("${toteNumber}")`).first();
      const cellVisible = await toteCell.isVisible({ timeout: 2000 }).catch(() => false);
      
      if (!cellVisible) {
        return null;
      }
      
      // Get parent row, then find status cell (column index 2: checkbox=0, tote=1, status=2)
      const row = toteCell.locator('xpath=ancestor::tr');
      const statusCell = row.locator('td').nth(2);
      return await statusCell.innerText().catch(() => null);
    }

    // Navigate to parent row, then find the Status cell
    const row = toteLink.locator('xpath=ancestor::tr');
    const statusCell = row.locator('td').nth(2); // Assuming: checkbox(0), tote(1), status(2)
    return await statusCell.innerText().catch(() => null);
  }

  /**
   * Verifies the page is loaded correctly
   * @returns True if on Tote Inquiry page
   */
  async isOnToteInquiryPage(): Promise<boolean> {
    const headingVisible = await this.searchScreenHeading.isVisible();
    const searchFieldVisible = await this.toteSearchField.isVisible();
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
