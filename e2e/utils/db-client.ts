/**
 * Oracle Database Client Utility for WMS E2E Automation
 * 
 * Provides connection management, query execution, and polling utilities
 * for validating order integration across Oracle OSM/OMS tables.
 * 
 * Tables validated:
 * - osmmbprdm.m_event_data (business_id, status)
 * - osmmbprdm.shp_hdr (res_nbr, FULLFILLMENT_NBR)
 * - osmmbprdm.shp_li (res_nbr, line items)
 * 
 * Status codes (m_event_data.status):
 * - 90, 98, 0 = Success (exact semantics unclear, all treated as success)
 * - 99 = Failure
 * - Others = Processing/unknown
 */

import * as oracledb from 'oracledb';
import * as fs from 'fs';
import * as path from 'path';
import { loadDbCredentials } from '../config/credentials';
import type { EnvironmentName } from '../config/environments';

// Singleton connection cache (keyed by environmentName)
const connectionCache: Record<string, Promise<oracledb.Connection> | null> = {};

/**
 * Get a singleton OracleDB connection for the given environment.
 * Ensures only one connection per environment per test run.
 * @param environmentName - Environment name (e.g., 'App10_OCI')
 * @returns Promise resolving to OracleDB connection
 */
export async function getSingletonConnection(environmentName: string): Promise<DBConnection> {
  if (!connectionCache[environmentName]) {
    connectionCache[environmentName] = (async () => {
      const config = await getDBConfig(environmentName);
      return connectToDB(config);
    })();
  }
  return connectionCache[environmentName]!;
}

/**
 * Database configuration for Oracle connection
 */
export interface DBConfig {
  /** Oracle database host (e.g., 'WMSDEV02DB') */
  host: string;
  
  /** Oracle database port (e.g., 1521) */
  port: number;
  
  /** Oracle service name (e.g., 'WMBDEV2F') */
  service: string;
  
  /** Database username (e.g., 'MSTTST10') */
  username: string;
  
  /** Database password (decoded from base64) */
  password: string;
}

/**
 * Oracle database connection (oracledb Connection type)
 */
export type DBConnection = oracledb.Connection;

/**
 * Polling options for asynchronous queries
 */
export interface PollQueryOptions {
  /** Maximum time to wait in milliseconds (default: 60000) */
  maxWaitMs?: number;
  
  /** Interval between retries in milliseconds (default: 2000) */
  intervalMs?: number;
}

/**
 * Parse JDBC URL to extract host, port, and service name
 * 
 * @param jdbcUrl - JDBC URL in format: jdbc:oracle:thin:@//HOST:PORT/SERVICE or jdbc:oracle:thin:@HOST:PORT/SERVICE
 * @returns Object with host, port, and service
 * @throws Error if URL format is invalid
 * 
 * @example
 * parseJdbcUrl('jdbc:oracle:thin:@//WMSDEV02DB:1521/WMBDEV2F')
 * // Returns: { host: 'WMSDEV02DB', port: 1521, service: 'WMBDEV2F' }
 * 
 * parseJdbcUrl('jdbc:oracle:thin:@wmsdev01db:1521/wmsdev01')
 * // Returns: { host: 'wmsdev01db', port: 1521, service: 'wmsdev01' }
 */
export function parseJdbcUrl(jdbcUrl: string): { host: string; port: number; service: string } {
  // Try format with // first
  const regexWithSlash = /jdbc:oracle:thin:@\/\/([^:]+):(\d+)\/(.+)/;
  let match = jdbcUrl.match(regexWithSlash);
  
  if (!match) {
    // Try format without //
    const regexWithoutSlash = /jdbc:oracle:thin:@([^:]+):(\d+)\/(.+)/;
    match = jdbcUrl.match(regexWithoutSlash);
  }
  
  if (!match) {
    throw new Error(
      `Invalid JDBC URL format: ${jdbcUrl}. ` +
      `Expected format: jdbc:oracle:thin:@//HOST:PORT/SERVICE or jdbc:oracle:thin:@HOST:PORT/SERVICE`
    );
  }
  
  return {
    host: match[1],
    port: parseInt(match[2], 10),
    service: match[3]
  };
}

/**
 * Get database configuration for a specific environment
 * Reads environment JSON file and loads password from .env
 * 
 * @param environmentName - Environment name (e.g., 'App10_OCI', 'APP09_OCI')
 * @returns Database configuration with decoded password
 * @throws Error if environment JSON not found or .env password missing
 * 
 * @example
 * const config = await getDBConfig('App10_OCI');
 * // Returns: { host: 'WMSDEV02DB', port: 1521, service: 'WMBDEV2F', username: 'MSTTST10', password: 'msttest#0' }
 */
export async function getDBConfig(environmentName: string): Promise<DBConfig> {
  // Read environment JSON file from e2e/config/environments/
  // Use path.resolve to get absolute path
  // If cwd is e2e/, use cwd; if at workspace root, navigate into e2e
  const e2eRoot = process.cwd().endsWith('e2e') 
    ? process.cwd()
    : path.join(process.cwd(), 'e2e');
  
  const envFilePath = path.join(
    e2eRoot,
    'config',
    'environments',
    `${environmentName}.json`
  );
  
  if (!fs.existsSync(envFilePath)) {
    throw new Error(
      `Environment JSON file not found: ${envFilePath}. ` +
      `Available environments: APP02, APP04, APP06, APP08, APP09, APP10, INT, UAT, STRESS, etc.`
    );
  }
  
  const envData = JSON.parse(fs.readFileSync(envFilePath, 'utf-8'));
  
  // Parse JDBC URL to extract host, port, service
  const { host, port, service } = parseJdbcUrl(envData.dbUrl);
  
  // Load password from .env (base64 encoded - credentials.ts will decode)
  const dbCredentials = loadDbCredentials(environmentName as EnvironmentName, true); // isBase64Encoded = true
  
  return {
    host,
    port,
    service,
    username: envData.dbUser,
    password: dbCredentials.password
  };
}

/**
 * Connect to Oracle database
 * 
 * @param config - Database configuration
 * @returns Oracle database connection
 * @throws Error if connection fails
 * 
 * @example
 * const config = await getDBConfig('App10_OCI');
 * const connection = await connectToDB(config);
 */
export async function connectToDB(config: DBConfig): Promise<DBConnection> {
  try {
    const connection = await oracledb.getConnection({
      user: config.username,
      password: config.password,
      connectString: `${config.host}:${config.port}/${config.service}`
    });
    
    return connection;
  } catch (error) {
    throw new Error(
      `Failed to connect to Oracle DB at ${config.host}:${config.port}/${config.service} ` +
      `as user ${config.username}: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Execute a SELECT query on Oracle database
 * 
 * @param connection - Active database connection
 * @param query - SQL SELECT query
 * @returns Array of result rows (dynamic typing due to unknown schemas)
 * @throws Error if query execution fails
 * 
 * @example
 * const result = await executeQuery(connection, 'SELECT 1 FROM DUAL');
 * // Returns: [{ '1': 1 }]
 */
export async function executeQuery(connection: DBConnection, query: string): Promise<any[]> {
  try {
    const result = await connection.execute(query, [], {
      outFormat: oracledb.OUT_FORMAT_OBJECT // Return rows as objects instead of arrays
    });
    
    return result.rows || [];
  } catch (error) {
    throw new Error(
      `Failed to execute query: ${query}. ` +
      `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Close database connection
 * 
 * @param connection - Database connection to close
 * @throws Error if close fails
 * 
 * @example
 * await closeConnection(connection);
 */
export async function closeConnection(connection: DBConnection): Promise<void> {
  try {
    await connection.close();
  } catch (error) {
    // Log but don't throw - cleanup should be safe
    console.error('Error closing database connection:', error);
  }
}

/**
 * Poll a query until a condition is met or timeout occurs
 * Useful for validating asynchronous database operations
 * 
 * @param connection - Active database connection
 * @param query - SQL SELECT query to poll
 * @param condition - Function that returns true when condition is met
 * @param options - Polling options (maxWaitMs, intervalMs)
 * @returns Query results when condition is met
 * @throws Error if timeout is reached without condition being met
 * 
 * @example
 * // Poll until reservation number appears in m_event_data with success status
 * const result = await pollQuery(
 *   connection,
 *   "SELECT business_id, status FROM osmmbprdm.m_event_data WHERE business_id = '605625107'",
 *   (rows) => rows.length > 0 && [90, 98, 0].includes(rows[0].status),
 *   { maxWaitMs: 60000, intervalMs: 2000 }
 * );
 */
export async function pollQuery<T = any>(
  connection: DBConnection,
  query: string,
  condition: (rows: any[]) => boolean,
  options?: PollQueryOptions
): Promise<T> {
  const maxWaitMs = options?.maxWaitMs || 60000;
  const intervalMs = options?.intervalMs || 2000;
  const startTime = Date.now();
  
  while ((Date.now() - startTime) < maxWaitMs) {
    try {
      const rows = await executeQuery(connection, query);
      
      if (condition(rows)) {
        return rows as T;
      }
    } catch (error) {
      // Log error but continue polling (transient DB errors expected)
      console.warn('Polling query error (will retry):', error instanceof Error ? error.message : 'Unknown error');
    }
    
    // Wait before next attempt
    await new Promise(resolve => setTimeout(resolve, intervalMs));
  }
  
  throw new Error(
    `Polling timeout after ${maxWaitMs}ms — condition not met. ` +
    `Query: ${query}`
  );
}
