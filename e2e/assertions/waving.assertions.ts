import { expect, type Page } from '@playwright/test';
import { pollWaveStatus, type WavePollerOptions } from '@utils/wave-status-poller';

/**
 * Captures the three values produced by a complete waving cycle:
 * - waveId: assigned by WMS after Run Wave (e.g., RW2603160036)
 * - workPlanNumber: available after WAVE COMPLETED (e.g., 202407111816)
 * - releaseStatus: visible in Picking Dashboard after Release Wave (e.g., In Progress)
 */
export interface WaveCycleResult {
  waveId: string;
  workPlanNumber: string;
  releaseStatus: string;
}

/**
 * Asserts that a wave ID was captured and matches the WMS wave ID format.
 *
 * Wave IDs follow the pattern RW + YYMMDD + sequence number (e.g., RW2603160036).
 * An empty or malformed wave ID indicates the Run Wave step did not complete
 * successfully or the wave ID anchor link was not captured correctly.
 *
 * @param waveId - The wave ID string captured from the Run WorkPlan results grid.
 */
export function assertWaveCreated(waveId: string): void {
  expect(waveId, 'Wave ID should not be empty — Run Wave step may have failed').toBeTruthy();
  expect(
    waveId,
    `Wave ID "${waveId}" does not match expected format RW<date><seq> (e.g., RW2603160036)`
  ).toMatch(/^RW\d+$/);
}

/**
 * Polls the Run WorkPlan page until the given wave reaches WAVE COMPLETED status.
 *
 * Wave completion is asynchronous and non-deterministic — the WMS system processes
 * wave planning after the Run Wave action. This function delegates polling to
 * pollWaveStatus, which reloads the page on each attempt and inspects the wave row.
 *
 * Catches poller timeout errors and re-throws with a domain-meaningful message that
 * includes the wave ID, making CI failures immediately actionable without reading
 * the full Playwright trace.
 *
 * @param page    - Playwright Page instance, already navigated to Run WorkPlan.
 * @param waveId  - The wave ID to poll for (e.g., RW2603160036).
 * @param options - Optional timeout (default 60s) and interval (default 3s) overrides.
 * @throws If the wave does not reach WAVE COMPLETED within the configured timeout.
 */
export async function assertWaveCompleted(
  page: Page,
  waveId: string,
  options?: WavePollerOptions
): Promise<void> {
  try {
    await pollWaveStatus(page, waveId, options);
  } catch (err) {
    const timeoutMs = options?.timeout ?? 60_000;
    throw new Error(
      `Wave ${waveId} did not reach WAVE COMPLETED within ${timeoutMs}ms. ` +
        `The wave may still be processing, the wave ID may be incorrect, or the WMS system ` +
        `may be under load. Check the Run WorkPlan grid and the WMS application logs. ` +
        `Original error: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}

/**
 * Asserts that a work plan number was populated after wave completion.
 *
 * Work plan numbers are numeric strings of 6 or more digits (e.g., 202407111816).
 * An empty or short work plan number indicates the wave did not reach WAVE COMPLETED
 * before the value was captured, or the #showWorkPlanNumber element was not read correctly.
 *
 * @param workPlanNumber - The work plan number string captured from #showWorkPlanNumber.
 */
export function assertWorkPlanNumberPopulated(workPlanNumber: string): void {
  expect(
    workPlanNumber,
    'Work plan number should not be empty — wave may not have reached WAVE COMPLETED before capture'
  ).toBeTruthy();
  expect(
    workPlanNumber,
    `Work plan number "${workPlanNumber}" does not match expected format (6+ digit numeric string, e.g., 202407111816)`
  ).toMatch(/^\d{6,}$/);
}

/**
 * Asserts that the wave release status matches the expected value.
 *
 * After clicking Release Wave and confirming on the Picking Dashboard, the status
 * cell should display the expected release status. Defaults to 'In Progress', which
 * is the value confirmed from the WMS Picking Dashboard after a successful release.
 *
 * @param releaseStatus  - The status string captured from the Picking Dashboard status cell.
 * @param expectedStatus - The expected status value. Defaults to 'In Progress'.
 */
export function assertWaveReleased(releaseStatus: string, expectedStatus = 'In Progress'): void {
  expect(
    releaseStatus,
    `Wave release status should be '${expectedStatus}' after Release Wave confirmation, ` +
      `but got '${releaseStatus}'. The Release Wave step may not have completed successfully.`
  ).toBe(expectedStatus);
}

/**
 * Asserts all synchronously-captured values from a complete waving cycle.
 *
 * Validates the three values that are captured at rest after the waving flow
 * completes: the wave ID, work plan number, and release status. These are all
 * string assertions against already-captured data — no page interaction occurs.
 *
 * Does NOT call assertWaveCompleted. Wave completion is an async mid-flow poll
 * that must be awaited during the test flow itself, before results are captured.
 * Calling it here post-facto would have no meaningful target to poll against.
 *
 * @param result - The captured waving cycle result object.
 */
export function assertFullWaveCycle(result: WaveCycleResult): void {
  assertWaveCreated(result.waveId);
  assertWorkPlanNumberPopulated(result.workPlanNumber);
  assertWaveReleased(result.releaseStatus);
}
