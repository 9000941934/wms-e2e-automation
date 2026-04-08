import { test as base } from '@playwright/test';
import { 
  getValidPackageId, 
  getValidShipmentId, 
  getValidToteId 
} from '@utils/db-query-helpers';

export interface ApolloTestDataFixture {
  testData: {
    packageId: string;
    shipmentId: string;
    toteId: string;
  };
}

export const test = base.extend<ApolloTestDataFixture>({
  testData: async ({}, use) => {
    // Load test data from database (with static fallback)
    // Queries random packages/shipments/totes from DB per test run
    const packageId = await getValidPackageId();
    const shipmentId = await getValidShipmentId();
    const toteId = await getValidToteId();
    
    await use({
      packageId,
      shipmentId,
      toteId,
    });
    
    // No cleanup needed (read-only data)
  },
});

export { expect } from '@playwright/test';
