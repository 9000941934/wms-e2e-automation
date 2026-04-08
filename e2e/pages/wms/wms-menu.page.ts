import { type Page } from '@playwright/test';
import { BasePage } from '@pages/base.page';
import { selectChosenOption, waitForChosenReady } from '@utils/chosen-dropdown';

/**
 * Page Object for the WMS post-login menu chrome.
 *
 * After login the user must select an application (e.g. PROTEUS) from the first
 * Chosen.js dropdown, then a sub-menu item (e.g. "Run WorkPlan") from the second.
 * This POM owns that two-step selection flow and is shared across all WMS modules.
 *
 * This page has NO own URL — it represents chrome that persists across PROTEUS
 * screens. Do not add a `navigate()` method here.
 */
export class WmsMenuPage extends BasePage {
  private readonly appDropdownContainer = this.page.locator('#application_menu_chosen');
  private readonly menuDropdownContainer = this.page.locator('#subMenuSelect_chosen');

  constructor(page: Page) {
    super(page);
  }

  /**
   * Selects the WMS application from the first Chosen.js dropdown.
   *
   * After selection, waits for the sub-menu dropdown to become ready before
   * returning — the menu widget is re-initialised asynchronously by Chosen.js
   * after the application changes, so callers must not interact with
   * `selectMenuItem` until this method resolves.
   *
   * @param appName - Visible text of the application to select, e.g. `'PROTEUS'`
   */
  async selectApplication(appName: string): Promise<void> {
    await selectChosenOption(this.page, 'application_menu_chosen', appName);
    await waitForChosenReady(this.page, 'subMenuSelect_chosen');
  }

  /**
   * Selects a sub-menu item from the second Chosen.js dropdown.
   *
   * Defaults to `exact: true` matching — required by items such as
   * "Picking Dashboard" to avoid substring collision with other entries.
   * After the click the page navigates; this method waits for
   * `domcontentloaded` before returning so callers can safely interact with
   * the destination screen.
   *
   * @param menuItem - Visible text of the menu item, e.g. `'Run WorkPlan'`
   * @param options.exact - When `true` (default), the option text must match exactly
   */
  async selectMenuItem(menuItem: string, options?: { exact?: boolean }): Promise<void> {
    await selectChosenOption(this.page, 'subMenuSelect_chosen', menuItem, {
      exact: options?.exact ?? true,
    });
    await this.page.waitForLoadState('domcontentloaded');
  }

  /**
   * Convenience method that performs the full two-step application + menu
   * selection in one call.
   *
   * This is the primary API for fixtures that need to land on a specific WMS
   * screen after login. It composes `selectApplication` and `selectMenuItem`
   * without adding any logic of its own.
   *
   * @param appName  - Visible text of the application to select, e.g. `'PROTEUS'`
   * @param menuItem - Visible text of the menu item, e.g. `'Run WorkPlan'`
   */
  async navigateToModule(appName: string, menuItem: string): Promise<void> {
    await this.selectApplication(appName);
    await this.selectMenuItem(menuItem);
  }
}
