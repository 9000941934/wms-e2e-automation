import { type Page, type Locator } from '@playwright/test';
import { BasePage } from '../base.page';
import { selectChosenOption } from '../../utils/chosen-dropdown';

/**
 * Page Object Model for Talos Shipment Inquiry
 * 
 * URL: /GUI/WMShipment/index (inferred)
 * 
 * Provides search functionality for shipments with advanced search criteria
 * including status range filtering (From: Created, To: Shipped).
 * 
 * @see docs/knowledge/apollo-sanity.md Flow 5
 */
export class TalosShipmentInquiryPage extends BasePage {
  // Search fields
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

    // Search field - using getByRole for semantic locator
    this.shipmentSearchField = this.page.getByRole('textbox', { name: 'Enter Shipment' });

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
   * Navigates to the Shipment Inquiry page
   */
  async navigate(): Promise<void> {
    await this.goto('/GUI/WMShipment/index');
    await this.waitForPageLoad();
  }

  /**
   * Searches for a shipment by its ID
   * @param shipmentId - The shipment ID to search for
   */
  async searchByShipmentId(shipmentId: string): Promise<void> {
    await this.shipmentSearchField.fill(shipmentId);
    await this.executeSearch();
  }

  /**
   * Sets the status range for advanced search
   * @param fromStatus - Starting status (e.g., "Created")
   * @param toStatus - Ending status (e.g., "Shipped")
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
   * Checks if a specific shipment ID appears in the results
   * @param shipmentId - The shipment ID to find
   * @returns True if shipment is found in results
   */
  async findShipmentInResults(shipmentId: string): Promise<boolean> {
    // First wait for results grid to be visible
    await this.page.waitForLoadState('networkidle', { timeout: 10000 });
    
    // Try multiple strategies to find the shipment
    // Strategy 1: Look for shipment as a link (clickable shipment number)
    const shipmentLink = this.page.getByRole('link', { name: shipmentId, exact: true });
    const linkVisible = await shipmentLink.isVisible({ timeout: 2000 }).catch(() => false);
    if (linkVisible) return true;
    
    // Strategy 2: Look for shipment text anywhere in the page
    const shipmentText = this.page.locator(`text="${shipmentId}"`).first();
    const textVisible = await shipmentText.isVisible({ timeout: 2000 }).catch(() => false);
    if (textVisible) return true;
    
    // Strategy 3: Look in table cells
    const shipmentCell = this.page.locator(`td:has-text("${shipmentId}")`).first();
    const cellVisible = await shipmentCell.isVisible({ timeout: 2000 }).catch(() => false);
    
    return cellVisible;
  }

  /**
   * Gets the status of a specific shipment from the results grid
   * @param shipmentId - The shipment ID to lookup
   * @returns The status text, or null if not found
   */
  async getShipmentStatus(shipmentId: string): Promise<string | null> {
    // Find the shipment link in the page
    const shipmentLink = this.page.getByRole('link', { name: shipmentId, exact: true });
    const isVisible = await shipmentLink.isVisible({ timeout: 5000 }).catch(() => false);
    
    if (!isVisible) {
      // Try finding by text in table
      const shipmentCell = this.page.locator(`td:has-text("${shipmentId}")`).first();
      const cellVisible = await shipmentCell.isVisible({ timeout: 2000 }).catch(() => false);
      
      if (!cellVisible) {
        return null;
      }
      
      // Get parent row, then find status cell (column index 2: checkbox=0, shipment=1, status=2)
      const row = shipmentCell.locator('xpath=ancestor::tr');
      const statusCell = row.locator('td').nth(2);
      return await statusCell.innerText().catch(() => null);
    }

    // Navigate to parent row, then find the Status cell
    const row = shipmentLink.locator('xpath=ancestor::tr');
    const statusCell = row.locator('td').nth(2); // Assuming: checkbox(0), shipment(1), status(2)
    return await statusCell.innerText().catch(() => null);
  }

  /**
   * Verifies the page is loaded correctly
   * @returns True if on Shipment Inquiry page
   */
  async isOnShipmentInquiryPage(): Promise<boolean> {
    const headingVisible = await this.searchScreenHeading.isVisible();
    const searchFieldVisible = await this.shipmentSearchField.isVisible();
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
