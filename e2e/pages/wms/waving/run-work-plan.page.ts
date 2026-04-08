import { type Page } from '@playwright/test';
import { BasePage } from '@pages/base.page';

export class RunWorkPlanPage extends BasePage {
  private readonly waveTypeDropdown = this.page.locator('#filteredWaveType');
  private readonly waveDescriptionInput = this.page.getByRole('textbox', { name: 'Enter Wave Description' });
  private readonly runByShipmentRadio = this.page.locator('#runByShipmentOption');
  private readonly shipmentNumbersInput = this.page.locator('#shipmentNbrs');
  private readonly pickDensityCheckbox = this.page.locator('#pickDensity');
  private readonly runWaveButton = this.page.getByText('Run Wave', { exact: true });
  private readonly workPlanNumber = this.page.locator('#showWorkPlanNumber');

  constructor(page: Page) {
    super(page);
  }

  /**
   * Navigates directly to the Run WorkPlan screen via its full URL with query
   * parameters. Accepts the PROTEUS base URL (e.g. `http://host:8080/proteus`)
   * so no host is hardcoded here.
   */
  async navigate(proteusUrl: string): Promise<void> {
    await this.page.goto(
      `${proteusUrl}/runWorkPlan/list?mainMenuValue=PROTEUS&subMenu=Run%20WorkPlan&menuText=PROTEUS`,
    );
    await this.waitForPageLoad();
  }

  /**
   * Fills every field of the Run WorkPlan form for a single-shipment wave.
   * Wave type defaults to `Singles` — the only confirmed mapping for CO orders.
   * Pass an explicit `waveType` for HAF/CDP/TRU once those mappings are known.
   */
  async fillWaveForm(shipmentNbr: string, waveType = 'Singles'): Promise<void> {
    await this.waveTypeDropdown.selectOption(waveType);
    await this.waveDescriptionInput.fill(shipmentNbr);
    await this.runByShipmentRadio.check();
    await this.shipmentNumbersInput.fill(shipmentNbr);
    await this.pickDensityCheckbox.check();
  }

  /**
   * Clicks "Run Wave", dismisses the browser confirmation dialog, then waits
   * for the wave ID link (format: RW + YYMMDD + sequence, e.g. RW2603160036)
   * to appear and returns it.
   *
   * The dialog handler is registered BEFORE the click — a proactive `once`
   * listener is required because the dialog fires synchronously with the click.
   *
   * @returns The wave ID string, e.g. `RW2603160036`
   * @throws If the wave ID link does not appear or its text is empty
   */
  async runWave(): Promise<string> {
    this.page.once('dialog', (dialog) => dialog.dismiss());

    await this.runWaveButton.click();

    const waveIdLink = this.page.getByRole('link', { name: /^RW\d+$/ });
    await waveIdLink.waitFor({ state: 'visible' });

    const waveId = await waveIdLink.textContent();

    if (!waveId || waveId.trim() === '') {
      throw new Error(
        'Wave ID was not captured after Run Wave — wave ID link appeared but contained no text',
      );
    }

    return waveId.trim();
  }

  /**
   * Reads the work plan number from `#showWorkPlanNumber` after the wave has
   * reached WAVE COMPLETED status. Call this only after polling confirms
   * completion — the element may be empty while the wave is still planning.
   *
   * @returns The work plan number string, e.g. `202407111816`
   * @throws If the element text is empty (wave not yet completed)
   */
  async getWorkPlanNumber(): Promise<string> {
    const text = await this.workPlanNumber.textContent();
    const trimmed = text?.trim() ?? '';

    if (trimmed === '') {
      throw new Error(
        'Work plan number is empty — wave may not have reached WAVE COMPLETED status yet',
      );
    }

    return trimmed;
  }

  /**
   * Convenience method that runs the full wave creation sequence in one call:
   * navigate → fill form → run wave → capture wave ID.
   *
   * Does NOT poll for WAVE COMPLETED or read the work plan number — those are
   * async post-creation concerns owned by the caller (spec or fixture).
   *
   * @param proteusUrl - PROTEUS base URL, e.g. `http://host:8080/proteus`
   * @param shipmentNbr - Shipment number used as wave description and shipment search input
   * @param waveType - Wave type to select; defaults to `Singles`
   * @returns An object containing the captured `waveId`
   */
  async createWave(
    proteusUrl: string,
    shipmentNbr: string,
    waveType?: string,
  ): Promise<{ waveId: string }> {
    await this.navigate(proteusUrl);
    await this.fillWaveForm(shipmentNbr, waveType);
    const waveId = await this.runWave();
    return { waveId };
  }
}
