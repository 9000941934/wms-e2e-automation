import { wmsAuthTest } from './wms-auth.fixture';
import { getWmsConfig } from '@config/environments';
import { getSeedData, type WmsSeedData } from '@config/wms-seed-data';
import { RunWorkPlanPage } from '@pages/wms/waving/run-work-plan.page';
import { PickingDashboardPage } from '@pages/wms/waving/picking-dashboard.page';
import { pollWaveStatus } from '@utils/wave-status-poller';
import { type WaveCycleResult } from '@assertions/waving.assertions';

export interface WaveCycleOptions {
  /** Wave type to select on the Run WorkPlan form. Defaults to `'Singles'`. */
  waveType?: string;
  /** Maximum milliseconds to wait for WAVE COMPLETED status. Defaults to `60_000`. */
  pollerTimeout?: number;
  /** Milliseconds between poll iterations. Defaults to `3_000`. */
  pollerInterval?: number;
}

export type WaveFixtures = {
  runWaveCycle: (fulfillmentNbr: string, options?: WaveCycleOptions) => Promise<WaveCycleResult>;
  getSeedFulfillmentNbr: () => WmsSeedData;
};

export const waveTest = wmsAuthTest.extend<WaveFixtures>({
  runWaveCycle: async ({ wmsPage }, use) => {
    const fn = async (
      fulfillmentNbr: string,
      options?: WaveCycleOptions,
    ): Promise<WaveCycleResult> => {
      const waveType = options?.waveType ?? 'Singles';
      const pollerTimeout = options?.pollerTimeout ?? 60_000;
      const pollerInterval = options?.pollerInterval ?? 3_000;

      const proteusUrl = getWmsConfig().proteusUrl;
      // getWmsConfig() loads credentials and validates environment configuration

      // Phase 1: create the wave
      const runWorkPlanPage = new RunWorkPlanPage(wmsPage);
      await runWorkPlanPage.navigate(proteusUrl);
      await runWorkPlanPage.fillWaveForm(fulfillmentNbr, waveType);
      const waveId = await runWorkPlanPage.runWave();

      // Poll for WAVE COMPLETED before reading work plan number — the element
      // is empty while the wave is still in the planning phase.
      await pollWaveStatus(wmsPage, waveId, {
        timeout: pollerTimeout,
        interval: pollerInterval,
      });

      const workPlanNumber = await runWorkPlanPage.getWorkPlanNumber();

      // The wave search key is the work plan number with a hardcoded '001' suffix —
      // this is the WMS-assigned batch sequence for the first (and typically only)
      // batch of a single-shipment wave.
      const waveSearchKey = `${workPlanNumber}001`;

      // Phase 2: release the wave
      const pickingDashboardPage = new PickingDashboardPage(wmsPage);
      await pickingDashboardPage.releaseWaveFlow(proteusUrl, waveSearchKey, waveType);

      const releaseStatus = await pickingDashboardPage.getStatus();

      return { waveId, workPlanNumber, releaseStatus };
    };

    await use(fn);
  },

  getSeedFulfillmentNbr: async ({}, use) => {
    await use(() => getSeedData());
  },
});
