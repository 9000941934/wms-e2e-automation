import { EnvironmentName } from '@config/environments';

export interface WmsSeedData {
  /** Shipment number that is ready for waving, e.g. 'F624368122'. */
  fulfillmentNbr: string;
  /** Order type, e.g. 'CO'. */
  orderType: string;
  /** Wave type used on the Run WorkPlan screen, e.g. 'Singles'. */
  waveType: string;
  /** Optional human-readable note about where this seed came from. */
  description?: string;
}

export const WMS_SEED_DATA: Partial<Record<EnvironmentName, WmsSeedData>> = {
  INT: {
    fulfillmentNbr: 'F607785901',
    orderType:      'CO',
    waveType:       'Singles',
    description:    'Placeholder — replace with a real fulfillment number from INT before running standalone waving tests',
  },
};

/**
 * Returns pre-seeded fulfillment data for standalone waving test execution.
 *
 * Environment resolution order:
 *   1. `envName` argument (if provided)
 *   2. `TEST_ENV` environment variable
 *   3. `'LOCAL'` as the final fallback
 *
 * @param envName - Optional environment name to look up. Falls back to
 *   `TEST_ENV` / `'LOCAL'` when omitted.
 * @throws {Error} When no seed data entry exists for the resolved environment,
 *   with a message that lists environments that do have seed data.
 */
export function getSeedData(envName?: string): WmsSeedData {
  const resolvedName = (envName ?? process.env.TEST_ENV ?? 'LOCAL') as EnvironmentName;
  const data = WMS_SEED_DATA[resolvedName];

  if (!data) {
    const available = Object.keys(WMS_SEED_DATA).join(', ');
    throw new Error(
      `No seed data configured for environment '${resolvedName}'. ` +
      `Environments with seed data: ${available}`
    );
  }

  return data;
}
