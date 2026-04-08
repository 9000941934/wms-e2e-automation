import { type Page } from '@playwright/test';
import { pollUntil } from '@utils/wait-strategies';

export interface WavePollerOptions {
  /**
   * Maximum milliseconds to wait for the wave to reach WAVE COMPLETED status.
   * Default: 60_000 (60 seconds).
   */
  timeout?: number;
  /**
   * Milliseconds between poll iterations.
   * Default: 3_000 (3 seconds — up to 20 attempts within the default timeout).
   */
  interval?: number;
}

const DEFAULT_TIMEOUT = 60_000;
const DEFAULT_INTERVAL = 3_000;
const WAVE_COMPLETED_TEXT = 'WAVE COMPLETED';

/**
 * Polls the Run WorkPlan page until the given wave transitions from `RUN WAVE`
 * to `WAVE COMPLETED`, then resolves. Rejects if the status does not change
 * within the timeout window.
 *
 * Wave completion is asynchronous — the WMS UI does not auto-refresh, so each
 * poll iteration reloads the page via `page.reload()` before inspecting the
 * wave row. This mirrors the manual operator workflow observed in recordings.
 *
 * **Locator strategy**: The wave row is located by finding the wave ID anchor
 * link (`getByRole('link', { name: waveId })`) and traversing up to its
 * containing `<tr>` via XPath `ancestor::tr`. This is more robust than
 * positional row IDs (e.g., `[id="1"]`), which change with result ordering.
 *
 * **Defaults**: timeout = 60 s, interval = 3 s (up to 20 reload attempts).
 *
 * @param page    - Playwright Page instance, already navigated to Run WorkPlan.
 * @param waveId  - The wave ID to locate in the results grid (e.g., `RW2603160036`).
 * @param options - Optional timeout and interval overrides.
 * @throws        If `WAVE COMPLETED` is not observed within the timeout period,
 *                an error is thrown that names the wave ID and the timeout used,
 *                so the failure message is immediately actionable in CI output.
 */
export async function pollWaveStatus(
  page: Page,
  waveId: string,
  options?: WavePollerOptions
): Promise<void> {
  const timeout = options?.timeout ?? DEFAULT_TIMEOUT;
  const interval = options?.interval ?? DEFAULT_INTERVAL;

  try {
    await pollUntil(
      async (): Promise<boolean> => {
        // Reload the page on every iteration — the WMS UI does not push status
        // updates; the only way to see the current wave status is a full reload.
        await page.reload();
        await page.waitForLoadState('domcontentloaded');

        // Locate the wave ID anchor link in the results grid.
        // Using getByRole avoids coupling to element IDs or CSS classes.
        const waveLink = page.getByRole('link', { name: waveId });

        // If the link is not present yet (page may still be loading the grid),
        // return false to let pollUntil schedule the next attempt.
        const linkCount = await waveLink.count();
        if (linkCount === 0) {
          return false;
        }

        // Traverse up to the containing <tr> from the wave ID link.
        // XPath ancestor::tr is the most direct way to get the parent row
        // without relying on positional row IDs ([id="1"]) which are fragile.
        const waveRow = waveLink.locator('xpath=ancestor::tr');

        // Count occurrences of the completion text within this row.
        // Using count() rather than waitFor() keeps this non-throwing — a
        // missing element returns 0 (not found) rather than an exception, which
        // allows pollUntil to continue polling instead of aborting early.
        const completedCellCount = await waveRow
          .getByText(WAVE_COMPLETED_TEXT, { exact: true })
          .count();

        return completedCellCount > 0;
      },
      { timeout, interval }
    );
  } catch {
    // Re-throw with a domain-meaningful message that names the wave and the
    // timeout, rather than the generic "pollUntil timed out after Xms".
    throw new Error(
      `Wave status polling timed out — wave ${waveId} did not reach '${WAVE_COMPLETED_TEXT}' ` +
        `within ${timeout}ms. The wave may still be processing or the wave ID may be incorrect.`
    );
  }
}
