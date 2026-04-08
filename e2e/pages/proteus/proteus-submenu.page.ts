import { type Locator, type Page } from '@playwright/test';
import { BasePage } from '@pages/base.page';

/**
 * ProteusSubmenuPage
 *
 * Generic submenu validator for Proteus application. Validates that all 6 Proteus
 * submenus are accessible from Apollo after selecting PROTEUS application.
 *
 * **Submenus** (from knowledge base):
 * 1. Picking Dashboard
 * 2. Run Wave
 * 3. Run WorkPlan
 * 4. Proteus Administration
 * 5. Work Plan Console - Automation
 * 6. Run Replenishment
 *
 * **Purpose**: Apollo Sanity validation — verify navigation to critical Proteus screens.
 * This is NOT a functional test for Proteus features; it only validates accessibility.
 */
export class ProteusSubmenuPage extends BasePage {
  /**
   * List of all expected Proteus submenus from apollo-sanity.md knowledge base.
   * This is the canonical list for sanity testing.
   */
  public static readonly PROTEUS_SUBMENUS = [
    'Picking Dashboard',
    'Run Wave',
    'Run WorkPlan',
    'Proteus Administration',
    'Work Plan Console - Automation',
    'Run Replenishment',
  ] as const;

  private readonly submenuDropdown: Locator;

  constructor(page: Page) {
    super(page);
    // Target the submenu dropdown selector (Chosen dropdown with ID #subMenuSelect_chosen)
    this.submenuDropdown = this.page.locator('#subMenuSelect_chosen');
  }

  /**
   * Navigates to a specific Proteus submenu by clicking the menu link.
   *
   * @param submenuName - The exact name of the submenu to navigate to
   *
   * **Locator Strategy**: Uses Chosen dropdown pattern from knowledge base with exact text matching:
   * `page.locator('#subMenuSelect_chosen').getByText(submenuName, { exact: true })`
   */
  async navigateToSubmenu(submenuName: string): Promise<void> {
    await this.submenuDropdown.click();
    await this.page
      .locator('#subMenuSelect_chosen')
      .getByText(submenuName, { exact: true })
      .click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  /**
   * Checks if a specific submenu is accessible (visible and enabled).
   *
   * @param submenuName - The exact name of the submenu to check
   * @returns True if the submenu link is visible in the dropdown
   */
  async isSubmenuAccessible(submenuName: string): Promise<boolean> {
    await this.submenuDropdown.click();
    const submenuItem = this.page
      .locator('#subMenuSelect_chosen')
      .getByText(submenuName, { exact: true });
    const isVisible = await submenuItem.isVisible();
    // Close dropdown after checking
    await this.page.keyboard.press('Escape');
    return isVisible;
  }

  /**
   * Returns a list of all visible submenu options in the Proteus submenu dropdown.
   *
   * @returns Array of submenu names currently visible in the dropdown
   *
   * **Note**: Opens and closes the dropdown to read all options.
   */
  async getAllVisibleSubmenus(): Promise<string[]> {
    await this.submenuDropdown.click();

    // Locate all submenu items within the Chosen dropdown
    const submenuItems = this.page.locator('#subMenuSelect_chosen .chosen-results li');
    const count = await submenuItems.count();

    const submenus: string[] = [];
    for (let i = 0; i < count; i++) {
      const text = await submenuItems.nth(i).textContent();
      if (text) {
        submenus.push(text.trim());
      }
    }

    // Close dropdown after reading
    await this.page.keyboard.press('Escape');
    return submenus;
  }

  /**
   * Validates that all 6 expected Proteus submenus are present in the dropdown.
   *
   * @returns True if all expected submenus are visible
   */
  async areAllSubmenusPresentAsync(): Promise<boolean> {
    const visibleSubmenus = await this.getAllVisibleSubmenus();
    return ProteusSubmenuPage.PROTEUS_SUBMENUS.every((submenu) =>
      visibleSubmenus.includes(submenu),
    );
  }
}
