/**
 * Database Connection Fixture for Playwright Tests
 * 
 * Provides automatic Oracle database connection setup and teardown for tests.
 * Connects to the environment specified in TEST_ENV environment variable.
 * 
 * Usage:
 * ```typescript
 * import { test, expect } from '../fixtures/db-connection.fixture';
 * 
 * test('Validate order integration', async ({ dbConnection }) => {
 *   const results = await assertEventProcessing(dbConnection, ['605625107']);
 *   expect(results[0].status).toBe('success');
 * });
 * ```
 */

import { test as base } from '@playwright/test';
import { getSingletonConnection, closeConnection, DBConnection } from '../utils/db-client';

/**
 * Database connection fixture type
 */
type DBFixtures = {
  /** Oracle database connection (auto-setup and auto-cleanup) */
  dbConnection: DBConnection;
};

/**
 * Extended Playwright test with database connection fixture
 */
export const test = base.extend<DBFixtures>({
  dbConnection: async ({ }, use: (connection: DBConnection) => Promise<void>) => {
    // Get environment from TEST_ENV or default to App10_OCI
    const environmentName = process.env.TEST_ENV || 'App10_OCI';
    
    console.log(`[DB Fixture] Connecting to ${environmentName} Oracle database...`);
    
    let connection: DBConnection | null = null;
    
    try {
      // Get singleton OracleDB connection
      connection = await getSingletonConnection(environmentName);
      console.log(`[DB Fixture] Using singleton OracleDB connection for ${environmentName}`);
      // Provide connection to test
      await use(connection);
      
    } catch (error) {
      console.error('[DB Fixture] Failed to connect to database:', error);
      
      // If connection fails, still allow test to run but connection will be null
      // Test should handle null connection gracefully or skip
      throw error;
      
    } finally {
      // Do not close singleton connection here; managed globally
    }
  }
});

/**
 * Re-export expect for convenience
 */
export { expect } from '@playwright/test';
