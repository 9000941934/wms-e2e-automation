/**
 * Database query helpers for retrieving valid test data from Oracle WMS database.
 * 
 * Queries the database for valid test data. Falls back to static test data
 * if database connection is unavailable.
 */

import { getSingletonConnection, executeQuery } from './db-client';

/**
 * Package test data from M_PACKAGE table
 */
export interface PackageTestData {
  packageId: string;
  status: number;
  shipmentId?: string;
}

/**
 * Shipment test data from M_SHIPMENT table
 */
export interface ShipmentTestData {
  shipmentId: string;
  status: string;
}

/**
 * Tote test data from M_TOTE table
 */
export interface ToteTestData {
  toteId: string;
  status: string;
}

/**
 * Static test data for environments (fallback until DB integration complete)
 * Status range: > 10 (PRINTED) and <= 90 (SHIPPED)
 * 
 * NOTE: App10_OCI package confirmed via MCP 2026-04-07
 */
const STATIC_PACKAGE_IDS: Record<string, string> = {
  App10_OCI: '10000000000059000085', // Confirmed valid via MCP
  APP09_OCI: '2345678',
  APP10: '3456789',
  APP09: '4567890',
};

const STATIC_SHIPMENT_IDS: Record<string, string> = {
  App10_OCI: 'FO40152707', // Confirmed valid via MCP
  APP09_OCI: 'F2345678',
  APP10: 'F3456789',
  APP09: 'F4567890',
};

const STATIC_TOTE_IDS: Record<string, string> = {
  App10_OCI: '50000000500000606934', // Confirmed valid via MCP
  APP09_OCI: 'TOTE002',
  APP10: 'TOTE003',
  APP09: 'TOTE004',
};

/**
 * Get valid package ID for testing (status between PRINTED and SHIPPED).
 * 
 * Queries database: SELECT PACKAGE_NBR FROM M_PACKAGE WHERE status >= 20 AND status <= 90
 * Falls back to static data if DB connection fails.
 * 
 * @param envName - Environment name (defaults to TEST_ENV or App10_OCI)
 * @returns Package ID for testing
 * @throws Error if environment not configured and DB query fails
 */
export async function getValidPackageId(envName?: string): Promise<string> {
  const env = envName ?? process.env.TEST_ENV ?? 'App10_OCI';
  
  try {
    // Try database query first
    console.log(`[DB Query] Fetching valid package ID from ${env} database...`);
    const connection = await getSingletonConnection(env);
    
    const query = `
      SELECT PACKAGE_NUMBER 
      FROM M_PACKAGE 
      WHERE status >= 20 AND status <= 90
      ORDER BY DBMS_RANDOM.VALUE
      FETCH FIRST 1 ROWS ONLY
    `;
    
    const results = await executeQuery(connection, query);
    
    if (results && results.length > 0 && results[0].PACKAGE_NUMBER) {
      const packageId = results[0].PACKAGE_NUMBER.toString().trim();
      console.log(`[DB Query] ✓ Found package: ${packageId}`);
      return packageId;
    }
    
    console.warn(`[DB Query] No packages found in database, using static fallback for ${env}`);
    
  } catch (error) {
    console.warn(`[DB Query] Failed to query database for ${env}:`, error instanceof Error ? error.message : 'Unknown error');
    console.warn(`[DB Query] Falling back to static test data for ${env}`);
  }
  
  // Fallback to static data
  if (env in STATIC_PACKAGE_IDS) {
    console.log(`[DB Query] Using static package ID for ${env}: ${STATIC_PACKAGE_IDS[env]}`);
    return STATIC_PACKAGE_IDS[env];
  }
  
  throw new Error(`No test data configured for environment: ${env}`);
}

/**
 * Get valid shipment ID for testing (status between Created and Shipped).
 * 
 * Queries database: SELECT SHIPMENT_NUMBER FROM M_SHIPMENT WHERE status IN ('CREATED', 'WAVED', 'PICKED')
 * Returns most recent shipment (ORDER BY CREATE_DATE DESC).
 * Falls back to static data if DB connection fails.
 * 
 * @param envName - Environment name (defaults to TEST_ENV or App10_OCI)
 * @returns Shipment ID for testing
 * @throws Error if environment not configured and DB query fails
 */
export async function getValidShipmentId(envName?: string): Promise<string> {
  const env = envName ?? process.env.TEST_ENV ?? 'App10_OCI';
  
  try {
    // Try database query first
    console.log(`[DB Query] Fetching valid shipment ID from ${env} database...`);
    const connection = await getSingletonConnection(env);
    
    const query = `
      SELECT SHIPMENT_NUMBER
      FROM M_SHIPMENT
      WHERE STATUS IN ('CREATED', 'WAVED', 'PICKED')
      ORDER BY DATE_CREATED DESC NULLS LAST
      FETCH FIRST 1 ROWS ONLY
    `;
    
    const results = await executeQuery<{ SHIPMENT_NUMBER: string }>(connection, query);
    
    if (results && results.length > 0 && results[0].SHIPMENT_NUMBER) {
      const shipmentId = results[0].SHIPMENT_NUMBER.toString().trim();
      console.log(`[DB Query] ✓ Found shipment: ${shipmentId}`);
      return shipmentId;
    }
    
    console.warn(`[DB Query] No shipments found in database, using static fallback for ${env}`);
    
  } catch (error) {
    console.warn(`[DB Query] Failed to query database for ${env}:`, error instanceof Error ? error.message : 'Unknown error');
    console.warn(`[DB Query] Falling back to static test data for ${env}`);
  }
  
  // Fallback to static data
  if (env in STATIC_SHIPMENT_IDS) {
    console.log(`[DB Query] Using static shipment ID for ${env}: ${STATIC_SHIPMENT_IDS[env]}`);
    return STATIC_SHIPMENT_IDS[env];
  }
  
  throw new Error(`No test data configured for environment: ${env}`);
}

/**
 * Get valid tote ID for testing (status between Created and Inducted).
 * 
 * Queries database: SELECT TOTE_NUMBER FROM M_TOTE WHERE status IN ('CREATED', 'INDUCTED', 'CLOSED')
 * Returns most recent tote (ORDER BY CREATE_DATE DESC).
 * Falls back to static data if DB connection fails.
 * 
 * @param envName - Environment name (defaults to TEST_ENV or App10_OCI)
 * @returns Tote ID for testing
 * @throws Error if environment not configured and DB query fails
 */
export async function getValidToteId(envName?: string): Promise<string> {
  const env = envName ?? process.env.TEST_ENV ?? 'App10_OCI';
  
  try {
    // Try database query first
    console.log(`[DB Query] Fetching valid tote ID from ${env} database...`);
    const connection = await getSingletonConnection(env);
    
    const query = `
      SELECT TOTE_NUMBER
      FROM M_TOTE
      WHERE STATUS IN ('CREATED', 'INDUCTED', 'CLOSED')
      ORDER BY DATE_CREATED DESC NULLS LAST
      FETCH FIRST 1 ROWS ONLY
    `;
    
    const results = await executeQuery<{ TOTE_NUMBER: string }>(connection, query);
    
    if (results && results.length > 0 && results[0].TOTE_NUMBER) {
      const toteId = results[0].TOTE_NUMBER.toString().trim();
      console.log(`[DB Query] ✓ Found tote: ${toteId}`);
      return toteId;
    }
    
    console.warn(`[DB Query] No totes found in database, using static fallback for ${env}`);
    
  } catch (error) {
    console.warn(`[DB Query] Failed to query database for ${env}:`, error instanceof Error ? error.message : 'Unknown error');
    console.warn(`[DB Query] Falling back to static test data for ${env}`);
  }
  
  // Fallback to static data
  if (env in STATIC_TOTE_IDS) {
    console.log(`[DB Query] Using static tote ID for ${env}: ${STATIC_TOTE_IDS[env]}`);
    return STATIC_TOTE_IDS[env];
  }
  
  throw new Error(`No test data configured for environment: ${env}`);
}

/**
 * Get 2-3 valid packed package numbers for Atlas Manifest Package testing.
 * 
 * Query filters ensure valid test packages:
 * - SHIP_VIA IS NOT NULL: Package has shipping method
 * - SHIP_VIA <> 'CALL': Excludes call-tag packages
 * - status = '20': PACKED status (ready for manifest)
 * - BOSS_BYPASS <> 'M': Excludes manual bypass packages
 * 
 * @param dbConnection - Active Oracle database connection
 * @returns Array of 2-3 package numbers for testing
 * @throws Error if no packed packages found or query fails
 * 
 * @example
 * const packages = await getPackedPackageNumbers(dbConnection);
 * // Returns: ['MP000000000000034649', 'MP000000000000034650', 'MP000000000000034651']
 */
export async function getPackedPackageNumbers(dbConnection: any): Promise<string[]> {
  const query = `
    SELECT PACKAGE_NUMBER 
    FROM m_package 
    WHERE SHIP_VIA IS NOT NULL 
      AND SHIP_VIA <> 'CALL' 
      AND status = '20' 
      AND BOSS_BYPASS <> 'M'
    FETCH FIRST 3 ROWS ONLY
  `;
  
  try {
    const result = await dbConnection.execute(query);
    
    if (!result.rows || result.rows.length === 0) {
      throw new Error(
        'No packed packages found in database matching criteria: ' +
        'SHIP_VIA IS NOT NULL, SHIP_VIA <> CALL, status=20, BOSS_BYPASS <> M. ' +
        'Cannot proceed with Atlas Manifest Package test.'
      );
    }
    
    // Extract package numbers from result rows
    const packageNumbers = result.rows.map((row: any) => row[0].toString().trim());
    
    // Log findings
    if (packageNumbers.length < 3) {
      console.warn(`[DB Query] Only found ${packageNumbers.length} packed packages (expected 3). Proceeding with available packages.`);
    }
    console.log(`[DB Query] Found ${packageNumbers.length} packed packages: ${packageNumbers.join(', ')}`);
    
    return packageNumbers;
    
  } catch (error) {
    console.error('[DB Query] Failed to retrieve packed packages:', error);
    throw new Error(`Database query failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Query package details for a specific package ID.
 * 
 * Intended query: SELECT * FROM M_PACKAGE WHERE package_id = :packageId
 * 
 * @param packageId - Package ID to query
 * @param envName - Environment name (defaults to TEST_ENV or App10_OCI)
 * @returns Package details or null if not found
 * 
 * NOTE: DB query not yet implemented. Requires oracledb package configuration.
 */
export async function getPackageDetails(
  packageId: string, 
  envName?: string
): Promise<PackageTestData | null> {
  throw new Error(
    'DB query not yet implemented - requires oracledb package configuration. ' +
    `Attempted to query package: ${packageId} in environment: ${envName ?? 'default'}`
  );
}

/**
 * Query shipment details for a specific shipment ID.
 * 
 * Intended query: SELECT * FROM M_SHIPMENT WHERE shipment_id = :shipmentId
 * 
 * @param shipmentId - Shipment ID to query
 * @param envName - Environment name (defaults to TEST_ENV or App10_OCI)
 * @returns Shipment details or null if not found
 * 
 * NOTE: DB query not yet implemented. Requires oracledb package configuration.
 */
export async function getShipmentDetails(
  shipmentId: string,
  envName?: string
): Promise<ShipmentTestData | null> {
  throw new Error(
    'DB query not yet implemented - requires oracledb package configuration. ' +
    `Attempted to query shipment: ${shipmentId} in environment: ${envName ?? 'default'}`
  );
}

/**
 * Query tote details for a specific tote ID.
 * 
 * Intended query: SELECT * FROM M_TOTE WHERE tote_id = :toteId
 * 
 * @param toteId - Tote ID to query
 * @param envName - Environment name (defaults to TEST_ENV or App10_OCI)
 * @returns Tote details or null if not found
 * 
 * NOTE: DB query not yet implemented. Requires oracledb package configuration.
 */
export async function getToteDetails(
  toteId: string,
  envName?: string
): Promise<ToteTestData | null> {
  throw new Error(
    'DB query not yet implemented - requires oracledb package configuration. ' +
    `Attempted to query tote: ${toteId} in environment: ${envName ?? 'default'}`
  );
}
