import { waveTest as test } from '../../../fixtures/wave.fixture';
import {
  assertFullWaveCycle,
  assertWaveCreated,
  assertWorkPlanNumberPopulated,
  assertWaveReleased,
} from '@assertions/waving.assertions';

test.describe('WMS Waving — Standalone Mode', () => {


  test('completes a full wave cycle for a CO Singles order', async ({ runWaveCycle, getSeedFulfillmentNbr }) => {
    const seedData = getSeedFulfillmentNbr();
    const result = await runWaveCycle(seedData.fulfillmentNbr, { waveType: seedData.waveType });
    assertFullWaveCycle(result);
  });

  test('wave ID matches expected format', async ({ runWaveCycle, getSeedFulfillmentNbr }) => {
    const seedData = getSeedFulfillmentNbr();
    const result = await runWaveCycle(seedData.fulfillmentNbr, { waveType: seedData.waveType });
    assertWaveCreated(result.waveId);
  });

  test('work plan number is numeric', async ({ runWaveCycle, getSeedFulfillmentNbr }) => {
    const seedData = getSeedFulfillmentNbr();
    const result = await runWaveCycle(seedData.fulfillmentNbr, { waveType: seedData.waveType });
    assertWorkPlanNumberPopulated(result.workPlanNumber);
  });

  test('release status is In Progress', async ({ runWaveCycle, getSeedFulfillmentNbr }) => {
    const seedData = getSeedFulfillmentNbr();
    const result = await runWaveCycle(seedData.fulfillmentNbr, { waveType: seedData.waveType });
    assertWaveReleased(result.releaseStatus);
  });
});

test.describe('WMS Waving — Pipeline Mode', () => {


  test('creates an order and completes the full wave cycle', async ({ submitOrderFromProfile, runWaveCycle }) => {
    const orderResult = await submitOrderFromProfile('co-hawaii');
    const result = await runWaveCycle(orderResult.fulfillmentNbr);
    assertFullWaveCycle(result);
  });

  test('fulfillment number from order submission is valid for waving', async ({ submitOrderFromProfile, runWaveCycle }) => {
    const orderResult = await submitOrderFromProfile('co-hawaii');
    const result = await runWaveCycle(orderResult.fulfillmentNbr);
    assertWaveCreated(result.waveId);
    assertWaveReleased(result.releaseStatus);
  });
});
