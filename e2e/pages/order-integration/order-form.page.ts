import { type Page, type Locator } from '@playwright/test';
import { BasePage } from '@pages/base.page';

export interface ManualOrderInput {
  environment: string;
  orderType: string;
  routeAttribute: string;
  street?: string;
  city: string;
  state: string;
  zipCode: string;
  upcQty: string;
  expectedShipDate?: string;
  estArrivalDate?: string;
}

export interface ItemSelection {
  upc: string;
  qty: number;
}

export class OrderFormPage extends BasePage {
  // CSV section locators
  private readonly csvEnvSelect = this.page.locator('#csv-env');
  private readonly csvFileInput = this.page.locator('#csv-file');
  private readonly csvSubmitBtn = this.page.locator('[data-testid="submit-csv"]');

  // Manual section locators
  private readonly manualEnvSelect = this.page.locator('#manual-env');
  private readonly orderTypeSelect = this.page.locator('#manual-order-type');
  private readonly routeAttrInput = this.page.locator('#manual-route-attr');
  private readonly streetInput = this.page.locator('#manual-street');
  private readonly cityInput = this.page.locator('#manual-city');
  private readonly stateInput = this.page.locator('#manual-state');
  private readonly zipInput = this.page.locator('#manual-zip');
  private readonly shipDateInput = this.page.locator('#manual-ship-date');
  private readonly arrivalDateInput = this.page.locator('#manual-arrival-date');
  private readonly upcQtyInput = this.page.locator('#manual-upc-qty');
  private readonly manualSubmitBtn = this.page.locator('[data-testid="submit-manual"]');

  // Item picker locators — populated via htmx after env selection
  private readonly itemPickerContainer = this.page.locator('#item-picker-container');
  private readonly itemPickerTable = this.itemPickerContainer.locator('table');

  // Connection-status section root divs keyed by section
  private readonly csvConnectionStatusDiv = this.page.locator('#csv-connection-status');
  private readonly manualConnectionStatusDiv = this.page.locator('#manual-connection-status');

  constructor(page: Page) {
    super(page);
  }

  async navigate(): Promise<void> {
    await this.goto('/');
  }

  /**
   * Opens the Manual Order Entry <details> panel if it is currently collapsed.
   * Uses text matching on the <summary> child to target the correct panel.
   */
  async openManualEntry(): Promise<void> {
    const details = this.page.locator('details', {
      has: this.page.locator('summary', { hasText: 'Manual Order Entry' }),
    });
    const isOpen = await details.getAttribute('open');
    if (isOpen === null) {
      await details.locator('summary').click();
    }
  }

  /**
   * Fills every field of the manual order form. Opens the panel first if needed.
   * Optional fields (street, dates) are only filled when provided — leaving them
   * blank matches the form's own optional semantics.
   *
   * Item picker strategy: when environment selection triggers a successful DB
   * connection, HTMX replaces #item-picker-container with a table and
   * #manual-upc-qty becomes type="hidden" (not fillable). In that case this
   * method waits for the picker table, then checks the first matching row.
   * When the picker is absent (DB unavailable / no items), it falls back to
   * filling the visible #manual-upc-qty text input directly.
   */
  async fillManualOrder(data: ManualOrderInput): Promise<void> {
    await this.openManualEntry();
    await this.manualEnvSelect.selectOption(data.environment);
    await this.orderTypeSelect.selectOption(data.orderType);
    await this.routeAttrInput.fill(data.routeAttribute);
    if (data.street !== undefined) {
      await this.streetInput.fill(data.street);
    }
    await this.cityInput.fill(data.city);
    await this.stateInput.fill(data.state);
    await this.zipInput.fill(data.zipCode);
    if (data.expectedShipDate !== undefined) {
      await this.shipDateInput.fill(data.expectedShipDate);
    }
    if (data.estArrivalDate !== undefined) {
      await this.arrivalDateInput.fill(data.estArrivalDate);
    }

    // Wait briefly for the HTMX item picker to settle after env selection.
    // If the table is visible, select the first item from the upcQty string
    // via the picker checkboxes. Otherwise fill the fallback text input.
    const pickerVisible = await this.itemPickerTable
      .waitFor({ state: 'visible', timeout: 5000 })
      .then(() => true)
      .catch(() => false);

    if (pickerVisible) {
      const firstPair = data.upcQty.split(';')[0];
      const [upc, qty] = firstPair.split(':');
      await this.selectItems([{ upc: upc.trim(), qty: qty ? parseInt(qty.trim(), 10) : 1 }]);
    } else {
      await this.upcQtyInput.fill(data.upcQty);
    }
  }

  async submitManualOrder(): Promise<void> {
    await this.manualSubmitBtn.click();
  }

  /**
   * Submits the manual order form and waits for the results page URL to be
   * reached before returning. Use this in tests that assert on results.
   */
  async submitManualOrderAndWait(): Promise<void> {
    await this.manualSubmitBtn.click();
    await this.page.waitForURL('**/orders/submit-manual');
    await this.waitForPageLoad();
  }

  /**
   * Selects an environment on the CSV form, attaches the file, submits, and
   * waits for the CSV results page.
   */
  async uploadCsv(environment: string, filePath: string): Promise<void> {
    await this.csvEnvSelect.selectOption(environment);
    await this.csvFileInput.setInputFiles(filePath);
    await this.csvSubmitBtn.click();
    await this.page.waitForURL('**/orders/submit-csv');
    await this.waitForPageLoad();
  }

  /**
   * Selects an environment on the manual form, which triggers the htmx item
   * picker fetch. Opens the panel first if needed.
   */
  async selectEnvironment(env: string): Promise<void> {
    await this.openManualEntry();
    await this.manualEnvSelect.selectOption(env);
  }

  /**
   * Selects an environment on the CSV section, which triggers the htmx
   * connection test. Does not upload a file or submit — use uploadCsv()
   * for the full CSV flow.
   */
  async selectCsvEnvironment(env: string): Promise<void> {
    await this.csvEnvSelect.selectOption(env);
  }

  /**
   * Waits until the htmx item picker table is visible inside its container.
   * This is the authoritative signal that the /items/lookup response has
   * been rendered — no fixed delay needed.
   */
  async waitForItemPicker(): Promise<void> {
    await this.itemPickerTable.waitFor({ state: 'visible' });
  }

  /**
   * Selects items in the picker table by UPC, setting the corresponding qty
   * input for each. Caller must have waited for the picker to be visible
   * (via waitForItemPicker) before calling this method.
   */
  async selectItems(items: ItemSelection[]): Promise<void> {
    for (const item of items) {
      const row = this.itemPickerTable.locator('tr', {
        has: this.page.locator(`input.item-selector[value="${item.upc}"]`),
      });
      await row.locator('.item-selector').check();
      await row.locator('.item-qty').fill(String(item.qty));
    }
  }

  async isItemPickerVisible(): Promise<boolean> {
    return this.itemPickerTable.isVisible();
  }

  /**
   * Returns all non-placeholder option texts from the CSV environment select.
   * Filters out disabled options (e.g., the blank/prompt option).
   */
  async getAvailableEnvironments(): Promise<string[]> {
    return this.csvEnvSelect.locator('option:not([disabled])').allTextContents();
  }

  async getAvailableOrderTypes(): Promise<string[]> {
    await this.openManualEntry();
    return this.orderTypeSelect.locator('option').allTextContents();
  }

  /**
   * Returns the connection-status badge mark for a given section.
   * The mark element carries data-testid="db-connection-status" and is
   * scoped to the section's status div so CSV and manual don't collide.
   */
  connectionBadge(section: 'csv' | 'manual'): Locator {
    const container =
      section === 'csv'
        ? this.csvConnectionStatusDiv
        : this.manualConnectionStatusDiv;
    return container.locator('[data-testid="db-connection-status"]');
  }

  /**
   * Waits for the htmx connection-test response and asserts the badge
   * data-connected attribute. Pass connected=true for a success badge.
   *
   * IMPORTANT — race condition: register the response intercept BEFORE
   * triggering the environment-select change. Call pattern:
   *
   *   const responsePromise = page.waitForResponse('/api/environments/test-connection*');
   *   await formPage.selectCsvEnvironment('LOCAL');  // triggers the request
   *   await formPage.waitForConnectionBadge('csv', true);  // resolves after response
   *
   * If selectEnvironment fires before this method is called, waitForResponse
   * may miss the response. Use the test-level pattern above in time-sensitive
   * flows; this method handles the assertion half reliably.
   */
  async waitForConnectionBadge(
    section: 'csv' | 'manual',
    connected: boolean
  ): Promise<void> {
    const expectedValue = connected ? 'true' : 'false';
    const badge = this.connectionBadge(section);
    await badge.waitFor({ state: 'visible' });
    const { expect } = await import('@playwright/test');
    await expect(badge).toHaveAttribute('data-connected', expectedValue);
  }

  /**
   * Returns the nth checkbox (0-indexed) with class item-selector inside
   * the item picker table. Prefer selectItems() for UPC-targeted selection;
   * use this when you need index-based access (e.g., "select the first item").
   */
  itemPickerCheckbox(index: number): Locator {
    return this.itemPickerTable.locator('.item-selector').nth(index);
  }

  /**
   * Returns the nth quantity input (0-indexed) with class item-qty inside
   * the item picker table. Index aligns with itemPickerCheckbox(index).
   */
  itemPickerQtyInput(index: number): Locator {
    return this.itemPickerTable.locator('.item-qty').nth(index);
  }

  /**
   * Public accessor for the item picker table locator.
   * Callers that need the table as a Locator (e.g., to assert visibility)
   * use this rather than reaching into private state.
   */
  get itemPickerTableLocator(): Locator {
    return this.itemPickerTable;
  }
}
