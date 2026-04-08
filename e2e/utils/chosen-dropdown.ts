import { type Page, type Locator } from '@playwright/test';

export interface ChosenOptions {
  /** Maximum time to wait for dropdown operations (default: 30000ms) */
  timeout?: number;
}

const DEFAULT_TIMEOUT = 30_000; // 30 seconds (increased for slow WMS pages)

/**
 * Selects an option from a Chosen.js dropdown widget.
 * 
 * Chosen.js replaces native <select> elements with custom widgets that require
 * a specific interaction pattern: click trigger → wait for options to appear →
 * click option → wait for options to hide.
 * 
 * @param page - Playwright Page object
 * @param containerId - ID of the Chosen.js container div (without # prefix)
 * @param optionText - Text content of the option to select (partial match OK)
 * @param options - Optional configuration (timeout)
 * 
 * @throws {Error} if container not found, options don't appear, or selection fails
 * 
 * @example
 * await selectChosenOption(page, 'application_menu_chosen', 'PROTEUS');
 * await selectChosenOption(page, 'subMenuSelect_chosen', 'Run WorkPlan');
 */
export async function selectChosenOption(
  page: Page,
  containerId: string,
  optionText: string,
  options?: ChosenOptions,
): Promise<void> {
  const timeout = options?.timeout ?? DEFAULT_TIMEOUT;
  
  // Step 1: Locate the Chosen.js container by ID
  const container = page.locator(`#${containerId}`);
  
  // Step 2: Locate the trigger element (<a> with class .chosen-single)
  const trigger = container.locator('a.chosen-single');
  
  // Step 3: Locate the results container (where options appear)
  const results = container.locator('.chosen-results');
  
  // Step 4: Click the trigger to open the dropdown
  await trigger.click();
  
  // Step 5: Wait for options list to become visible
  await results.waitFor({ state: 'visible', timeout });
  
  // Step 6: Click the option by text content (scoped to results container)
  // Use exact: false to allow partial matches (e.g., "Run WorkPlan" or just "Run")
  await results.getByText(optionText, { exact: false }).click();
  
  // Step 7: Brief pause to allow Chosen.js to process the selection
  // Don't wait for dropdown to close - it may be slow on some pages
  await page.waitForTimeout(1000); // 1 second for Chosen.js to update
  
  console.log(`[chosen-dropdown] Selected '${optionText}' from '${containerId}'`);
}

/**
 * Waits for a Chosen.js dropdown to be initialized and ready for interaction.
 * 
 * Dependent dropdowns (like the menu selector after app selection) are not
 * immediately ready — the Chosen.js widget is re-initialized asynchronously.
 * This function waits for the trigger element to be visible and enabled.
 * 
 * @param page - Playwright Page object
 * @param containerId - ID of the Chosen.js container div (without # prefix)
 * @param options - Optional configuration (timeout)
 * 
 * @throws {Error} if container or trigger doesn't become ready within timeout
 * 
 * @example
 * // After selecting "PROTEUS", wait for menu dropdown to initialize
 * await selectChosenOption(page, 'application_menu_chosen', 'PROTEUS');
 * await waitForChosenReady(page, 'subMenuSelect_chosen');
 * await selectChosenOption(page, 'subMenuSelect_chosen', 'Run WorkPlan');
 */
export async function waitForChosenReady(
  page: Page,
  containerId: string,
  options?: ChosenOptions,
): Promise<void> {
  const timeout = options?.timeout ?? DEFAULT_TIMEOUT;
  
  // Locate the Chosen.js container
  const container = page.locator(`#${containerId}`);
  
  // Locate the trigger element
  const trigger = container.locator('a.chosen-single');
  
  // Wait for trigger to be visible and enabled
  // This indicates the Chosen.js widget has finished initialization
  await trigger.waitFor({ state: 'visible', timeout });
  
  // Additional check: ensure trigger is not disabled
  const isDisabled = await trigger.evaluate((el) => 
    el.classList.contains('chosen-disabled') || 
    el.hasAttribute('disabled')
  );
  
  if (isDisabled) {
    throw new Error(
      `Chosen.js dropdown '${containerId}' is disabled and cannot be interacted with`
    );
  }
}
