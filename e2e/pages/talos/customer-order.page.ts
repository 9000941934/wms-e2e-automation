import { type Page, type Locator } from '@playwright/test';
import { BasePage } from '../base.page';

/**
 * Page Object Model for Talos Customer Order Inquiry
 * 
 * URL: /GUI/CustomerOrder/index (inferred)
 * 
 * Provides search functionality for customer orders and reservations.
 * This page is used for DB-UI validation to ensure order data displayed
 * in the UI matches database records (RETURN_TRANSACTION_STATUS table).
 * 
 * @see docs/knowledge/apollo-sanity.md Flow 7
 */
export class TalosCustomerOrderPage extends BasePage {
  // Search fields
  private readonly orderSearchField: Locator;
  private readonly reservationSearchField: Locator;

  // Actions
  private readonly searchButton: Locator;

  // Results - order details display
  private readonly orderDetailsSection: Locator;
  private readonly reservationNumberDisplay: Locator;
  private readonly orderStatusDisplay: Locator;

  // Page heading
  private readonly searchScreenHeading: Locator;

  constructor(page: Page) {
    super(page);

    // Search fields - using fallback locators as exact labels are not documented
    // Priority: getByLabel → getByPlaceholder → locator
    this.orderSearchField = this.page.getByLabel(/order/i).or(
      this.page.locator('input[name*="order"], input[id*="order"]').first()
    );
    
    this.reservationSearchField = this.page.getByLabel(/reservation/i).or(
      this.page.locator('input[name*="reservation"], input[id*="reservation"]').first()
    );

    // Search button
    this.searchButton = this.page.getByRole('button', { name: /search/i });

    // Order details section (displayed after search)
    this.orderDetailsSection = this.page.locator('.order-details, #orderDetails, [class*="order-detail"]');
    
    // Order attributes - these are best-guess selectors, may need refinement
    this.reservationNumberDisplay = this.page.locator('text=/reservation.*:/i').locator('..').locator('span, td').last();
    this.orderStatusDisplay = this.page.locator('text=/status.*:/i').locator('..').locator('span, td').last();

    // Page heading
    this.searchScreenHeading = this.page.locator('h2, h1').filter({ hasText: /search|customer order/i });
  }

  /**
   * Navigates to the Customer Order page
   */
  async navigate(): Promise<void> {
    await this.goto('/GUI/CustomerOrder/index');
    await this.waitForPageLoad();
  }

  /**
   * Searches for a customer order by order number
   * @param orderNumber - The order number to search for
   */
  async searchByOrderNumber(orderNumber: string): Promise<void> {
    await this.orderSearchField.fill(orderNumber);
    await this.executeSearch();
  }

  /**
   * Searches for a customer order by reservation number
   * @param reservationNumber - The reservation number to search for
   */
  async searchByReservationNumber(reservationNumber: string): Promise<void> {
    await this.reservationSearchField.fill(reservationNumber);
    await this.executeSearch();
  }

  /**
   * Executes the search operation
   */
  async executeSearch(): Promise<void> {
    await this.searchButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Checks if order details are displayed after search
   * @returns True if order details section is visible
   */
  async isOrderDetailsVisible(): Promise<boolean> {
    try {
      return await this.orderDetailsSection.isVisible({ timeout: 5000 });
    } catch {
      return false;
    }
  }

  /**
   * Gets the reservation number from the order details display
   * @returns The reservation number, or null if not found
   */
  async getDisplayedReservationNumber(): Promise<string | null> {
    try {
      const text = await this.reservationNumberDisplay.innerText({ timeout: 5000 });
      return text.trim();
    } catch {
      return null;
    }
  }

  /**
   * Gets the order status from the order details display
   * @returns The order status, or null if not found
   */
  async getDisplayedOrderStatus(): Promise<string | null> {
    try {
      const text = await this.orderStatusDisplay.innerText({ timeout: 5000 });
      return text.trim();
    } catch {
      return null;
    }
  }

  /**
   * Extracts all visible order attributes from the details section
   * Useful for DB-UI cross-validation
   * @returns Map of attribute names to values
   */
  async getAllOrderAttributes(): Promise<Map<string, string>> {
    const attributes = new Map<string, string>();

    // Get all label-value pairs from the order details section
    const rows = await this.orderDetailsSection.locator('tr, div.row').all();

    for (const row of rows) {
      const text = await row.innerText();
      // Parse "Label: Value" pattern
      const match = text.match(/^([^:]+):\s*(.+)$/);
      if (match) {
        const [, label, value] = match;
        attributes.set(label.trim(), value.trim());
      }
    }

    return attributes;
  }

  /**
   * Verifies the page is loaded correctly
   * @returns True if on Customer Order page
   */
  async isOnCustomerOrderPage(): Promise<boolean> {
    const headingVisible = await this.searchScreenHeading.isVisible();
    const searchFieldVisible = await this.orderSearchField.isVisible().catch(() => false);
    const reservationFieldVisible = await this.reservationSearchField.isVisible().catch(() => false);
    
    return headingVisible && (searchFieldVisible || reservationFieldVisible);
  }
}
