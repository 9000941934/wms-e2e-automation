import { type Page } from '@playwright/test';
import { BasePage } from '@pages/base.page';

export class PickingDashboardPage extends BasePage {
  private readonly dashboardTypeDropdown = this.page.locator('#dashboardTypeId');
  private readonly searchWaveInput = this.page.locator('#searchWave');
  private readonly searchButton = this.page.getByRole('button', { name: 'Search' });
  /**
   * Targets the single radio button in the search results grid. This locator
   * assumes a single-result search — if multiple rows are present, `getByRole('radio')`
   * will match the first one and the selection may be incorrect. Callers should
   * ensure the search key (`{workPlanNumber}001`) is specific enough to return
   * exactly one row before calling `selectWave()`.
   */
  private readonly waveRadioButton = this.page.getByRole('radio');
  private readonly releaseWaveButton = this.page.getByRole('button', { name: 'Release Wave' });
  private readonly confirmOkButton = this.page.getByRole('button', { name: 'Ok' });
  private readonly statusCell = this.page.getByRole('cell', { name: 'In Progress' });

  constructor(page: Page) {
    super(page);
  }

  /**
   * Navigates directly to the Picking Dashboard screen via its full URL with
   * query parameters. Accepts the PROTEUS base URL (e.g. `http://host:8080/proteus`)
   * so no host is hardcoded here.
   */
  async navigate(proteusUrl: string): Promise<void> {
    await this.page.goto(
      `${proteusUrl}/pickingDashboard/list?mainMenuValue=PROTEUS&subMenu=Picking%20Dashboard&menuText=PROTEUS`,
    );
    await this.waitForPageLoad();
  }

  /**
   * Selects the dashboard type from the native `#dashboardTypeId` `<select>`.
   * Defaults to `'Singles'` — the confirmed wave type for CO orders.
   * Pass an explicit `dashboardType` for other wave types once those mappings
   * are confirmed.
   */
  async selectDashboardType(dashboardType = 'Singles'): Promise<void> {
    await this.dashboardTypeDropdown.selectOption(dashboardType);
  }

  /**
   * Fills the search wave input with the provided key and clicks Search.
   * The search key format is `{workPlanNumber}001` — constructing this value
   * is the caller's responsibility.
   *
   * Waits for `domcontentloaded` after the search to ensure the results grid
   * is rendered before any subsequent interaction.
   */
  async searchWave(waveSearchKey: string): Promise<void> {
    await this.searchWaveInput.fill(waveSearchKey);
    await this.searchButton.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  /**
   * Selects the wave row by clicking its radio button. This assumes a
   * single-result search — see the `waveRadioButton` locator JSDoc for details.
   */
  async selectWave(): Promise<void> {
    await this.waveRadioButton.click();
  }

  /**
   * Clicks "Release Wave", waits for the Ok confirmation button to be visible,
   * clicks Ok, then waits for `domcontentloaded` to confirm the release has
   * been processed and the status cell is ready to read.
   */
  async releaseWave(): Promise<void> {
    await this.releaseWaveButton.click();
    await this.confirmOkButton.waitFor({ state: 'visible' });
    await this.confirmOkButton.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  /**
   * Returns the text content of the status cell, trimmed of whitespace.
   * Intended for use in spec-level assertions — assertions must not live here.
   *
   * @returns The status text, e.g. `'In Progress'`
   */
  async getStatus(): Promise<string> {
    const text = await this.statusCell.textContent();
    return text?.trim() ?? '';
  }

  /**
   * Non-throwing check for whether a given status text is visible in the
   * results grid. Uses `count()` to avoid throwing when the element is absent.
   *
   * @param statusText - The status label to look for, e.g. `'In Progress'`
   * @returns `true` if at least one matching cell is present in the DOM
   */
  async isStatusVisible(statusText: string): Promise<boolean> {
    const count = await this.page.getByRole('cell', { name: statusText }).count();
    return count > 0;
  }

  /**
   * Convenience method that runs the full wave release sequence in one call:
   * navigate → selectDashboardType → searchWave → selectWave → releaseWave.
   *
   * Does NOT assert that the status is `In Progress` after release — that is
   * the spec's responsibility. Use `getStatus()` or `isStatusVisible()` in
   * the spec after calling this method.
   *
   * @param proteusUrl - PROTEUS base URL, e.g. `http://host:8080/proteus`
   * @param waveSearchKey - Search key in `{workPlanNumber}001` format
   * @param dashboardType - Dashboard type to select; defaults to `'Singles'`
   */
  async releaseWaveFlow(
    proteusUrl: string,
    waveSearchKey: string,
    dashboardType?: string,
  ): Promise<void> {
    await this.navigate(proteusUrl);
    await this.selectDashboardType(dashboardType);
    await this.searchWave(waveSearchKey);
    await this.selectWave();
    await this.releaseWave();
  }
}
