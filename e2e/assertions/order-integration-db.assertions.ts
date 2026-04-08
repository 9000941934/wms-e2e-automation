/**
 * Database Validation Assertions for Order Integration Testing
 * 
 * Provides comprehensive database validation functions for order integration
 * across Oracle OSM/OMS tables. Validates event processing, shipment creation,
 * and line item integrity.
 * 
 * Tables validated:
 * - osmmbprdm.m_event_data — Event tracking (status: 90/98/0 = success, 99 = failure)
 * - osmmbprdm.shp_hdr — Shipment header (res_nbr, FULLFILLMENT_NBR)
 * - osmmbprdm.shp_li — Shipment line items (res_nbr, item count)
 */

import { DBConnection, pollQuery, executeQuery } from '../utils/db-client';

/**
 * Event validation result for a single reservation number
 */
export interface EventValidationResult {
  /** Reservation number being validated */
  reservationNumber: string;
  
  /** Validation status */
  status: 'success' | 'failure' | 'timeout' | 'not_found';
  
  /** Event status code from m_event_data table */
  statusCode?: number;
  
  /** Error message if validation failed */
  error?: string;
}

/**
 * Shipment header validation result for a single reservation number
 */
export interface ShipmentValidationResult {
  /** Reservation number being validated */
  reservationNumber: string;
  
  /** Whether shipment header exists */
  exists: boolean;
  
  /** Fulfillment number from shp_hdr */
  fulfillmentNumber?: string;
  
  /** Fulfillment number prefix (F, FH, FD, FO) */
  fulfillmentPrefix?: string;
  
  /** Whether fulfillment prefix matches expected order type */
  prefixMatch: boolean;
  
  /** Error message if validation failed */
  error?: string;
}

/**
 * Line item validation result for a single reservation number
 */
export interface LineItemValidationResult {
  /** Reservation number being validated */
  reservationNumber: string;
  
  /** Whether line items exist */
  exists: boolean;
  
  /** Actual line item count from database */
  actualCount: number;
  
  /** Expected line item count */
  expectedCount: number;
  
  /** Whether actual count matches expected count */
  countMatch: boolean;
  
  /** Error message if validation failed */
  error?: string;
}

/**
 * Full integration validation report
 */
export interface IntegrationValidationReport {
  /** Event processing validation results */
  events: EventValidationResult[];
  
  /** Shipment header validation results */
  shipments: ShipmentValidationResult[];
  
  /** Line item validation results */
  lineItems: LineItemValidationResult[];
  
  /** Overall validation status */
  overallStatus: 'pass' | 'fail';
  
  /** Summary message */
  summary: string;
}

/**
 * Fulfillment number prefix mapping by order type
 */
const FULFILLMENT_PREFIX_MAP: Record<string, string> = {
  CO: 'F',
  HAF: 'FH',
  CDP: 'FD',
  TRU: 'FO'
};

/**
 * Get expected fulfillment number prefix for order type
 */
function getExpectedPrefix(orderType: string): string {
  return FULFILLMENT_PREFIX_MAP[orderType] || 'F';
}

/**
 * Validate event processing for posted orders
 * 
 * Polls m_event_data table until all reservation numbers appear with success status
 * (90, 98, or 0) or timeout occurs.
 * 
 * @param connection - Active database connection
 * @param reservationNumbers - Array of reservation numbers to validate
 * @param options - Polling options (default: 60s timeout, 2s interval)
 * @returns Array of validation results (one per reservation number)
 * 
 * @example
 * const results = await assertEventProcessing(connection, ['605625107', '605625108']);
 * for (const result of results) {
 *   expect(result.status).toBe('success');
 * }
 */
export async function assertEventProcessing(
  connection: DBConnection,
  reservationNumbers: string[],
  options?: { timeoutMs?: number }
): Promise<EventValidationResult[]> {
  const results: EventValidationResult[] = [];
  const timeoutMs = options?.timeoutMs || 60000;
  
  for (const resNum of reservationNumbers) {
    try {
      const query = `
        SELECT business_id, status 
        FROM osmmbprdm.m_event_data 
        WHERE business_id = '${resNum}'
      `;
      
      const rows = await pollQuery(
        connection,
        query,
        (rows) => rows.length > 0 && [90, 98, 0, 99].includes(rows[0].STATUS),
        { maxWaitMs: timeoutMs, intervalMs: 2000 }
      );
      
      const statusCode = rows[0].STATUS;
      
      if ([90, 98, 0].includes(statusCode)) {
        results.push({
          reservationNumber: resNum,
          status: 'success',
          statusCode
        });
      } else if (statusCode === 99) {
        results.push({
          reservationNumber: resNum,
          status: 'failure',
          statusCode: 99,
          error: 'Event processing failed (status = 99)'
        });
      } else {
        results.push({
          reservationNumber: resNum,
          status: 'not_found',
          statusCode,
          error: `Unexpected status code: ${statusCode}`
        });
      }
    } catch (error) {
      results.push({
        reservationNumber: resNum,
        status: 'timeout',
        error: error instanceof Error ? error.message : 'Polling timeout'
      });
    }
  }
  
  return results;
}

/**
 * Validate shipment header creation
 * 
 * Polls shp_hdr table until all reservation numbers have shipment records
 * with correct fulfillment number prefix.
 * 
 * @param connection - Active database connection
 * @param reservationNumbers - Array of reservation numbers to validate
 * @param orderTypes - Array of order types (parallel to reservationNumbers)
 * @param options - Polling options (default: 120s timeout, 5s interval)
 * @returns Array of validation results (one per reservation number)
 * 
 * @example
 * const results = await assertShipmentHeader(
 *   connection, 
 *   ['605625107'], 
 *   ['CO']
 * );
 * expect(results[0].exists).toBe(true);
 * expect(results[0].prefixMatch).toBe(true);
 */
export async function assertShipmentHeader(
  connection: DBConnection,
  reservationNumbers: string[],
  orderTypes: string[],
  options?: { timeoutMs?: number }
): Promise<ShipmentValidationResult[]> {
  const results: ShipmentValidationResult[] = [];
  const timeoutMs = options?.timeoutMs || 120000;
  
  for (let i = 0; i < reservationNumbers.length; i++) {
    const resNum = reservationNumbers[i];
    const orderType = orderTypes[i];
    const expectedPrefix = getExpectedPrefix(orderType);
    
    try {
      const query = `
        SELECT res_nbr, FULLFILLMENT_NBR 
        FROM osmmbprdm.shp_hdr 
        WHERE res_nbr = '${resNum}'
      `;
      
      const rows = await pollQuery(
        connection,
        query,
        (rows) => rows.length > 0 && rows[0].FULLFILLMENT_NBR,
        { maxWaitMs: timeoutMs, intervalMs: 5000 }
      );
      
      const fulfillmentNumber = rows[0].FULLFILLMENT_NBR;
      const fulfillmentPrefix = fulfillmentNumber?.substring(0, expectedPrefix.length);
      const prefixMatch = fulfillmentPrefix === expectedPrefix;
      
      results.push({
        reservationNumber: resNum,
        exists: true,
        fulfillmentNumber,
        fulfillmentPrefix,
        prefixMatch,
        error: prefixMatch ? undefined : `Prefix mismatch: expected ${expectedPrefix}, got ${fulfillmentPrefix}`
      });
    } catch (error) {
      results.push({
        reservationNumber: resNum,
        exists: false,
        prefixMatch: false,
        error: error instanceof Error ? error.message : 'Shipment not found or timeout'
      });
    }
  }
  
  return results;
}

/**
 * Validate shipment line items
 * 
 * Queries shp_li table and verifies line item count matches expected count.
 * 
 * @param connection - Active database connection
 * @param reservationNumbers - Array of reservation numbers to validate
 * @param expectedItemCounts - Array of expected item counts (parallel to reservationNumbers)
 * @param options - Polling options (default: 120s timeout, 5s interval)
 * @returns Array of validation results (one per reservation number)
 * 
 * @example
 * const results = await assertLineItems(
 *   connection, 
 *   ['605625107'], 
 *   [2]  // Expecting 2 line items
 * );
 * expect(results[0].countMatch).toBe(true);
 */
export async function assertLineItems(
  connection: DBConnection,
  reservationNumbers: string[],
  expectedItemCounts: number[],
  options?: { timeoutMs?: number }
): Promise<LineItemValidationResult[]> {
  const results: LineItemValidationResult[] = [];
  const timeoutMs = options?.timeoutMs || 120000;
  
  for (let i = 0; i < reservationNumbers.length; i++) {
    const resNum = reservationNumbers[i];
    const expectedCount = expectedItemCounts[i];
    
    try {
      const query = `
        SELECT COUNT(*) as item_count 
        FROM osmmbprdm.shp_li 
        WHERE res_nbr = '${resNum}'
      `;
      
      const rows = await pollQuery(
        connection,
        query,
        (rows) => rows.length > 0 && rows[0].ITEM_COUNT > 0,
        { maxWaitMs: timeoutMs, intervalMs: 5000 }
      );
      
      const actualCount = rows[0].ITEM_COUNT;
      const countMatch = actualCount === expectedCount;
      
      results.push({
        reservationNumber: resNum,
        exists: actualCount > 0,
        actualCount,
        expectedCount,
        countMatch,
        error: countMatch ? undefined : `Count mismatch: expected ${expectedCount}, got ${actualCount}`
      });
    } catch (error) {
      results.push({
        reservationNumber: resNum,
        exists: false,
        actualCount: 0,
        expectedCount,
        countMatch: false,
        error: error instanceof Error ? error.message : 'Line items not found or timeout'
      });
    }
  }
  
  return results;
}

/**
 * Full pipeline integration validation
 * 
 * Validates all stages: event processing, shipment header, and line items.
 * 
 * @param connection - Active database connection
 * @param orders - Array of orders to validate (reservationNumber, orderType, itemCount)
 * @returns Integration validation report with all results and overall status
 * 
 * @example
 * const report = await assertFullIntegration(connection, [
 *   { reservationNumber: '605625107', orderType: 'CO', itemCount: 2 }
 * ]);
 * expect(report.overallStatus).toBe('pass');
 */
export async function assertFullIntegration(
  connection: DBConnection,
  orders: { reservationNumber: string; orderType: string; itemCount: number }[]
): Promise<IntegrationValidationReport> {
  const reservationNumbers = orders.map(o => o.reservationNumber);
  const orderTypes = orders.map(o => o.orderType);
  const itemCounts = orders.map(o => o.itemCount);
  
  // Stage 1: Event processing
  const events = await assertEventProcessing(connection, reservationNumbers);
  
  // Stage 2: Shipment header
  const shipments = await assertShipmentHeader(connection, reservationNumbers, orderTypes);
  
  // Stage 3: Line items
  const lineItems = await assertLineItems(connection, reservationNumbers, itemCounts);
  
  // Determine overall status
  const eventFailures = events.filter(e => e.status !== 'success').length;
  const shipmentFailures = shipments.filter(s => !s.exists || !s.prefixMatch).length;
  const lineItemFailures = lineItems.filter(l => !l.countMatch).length;
  
  const totalFailures = eventFailures + shipmentFailures + lineItemFailures;
  const overallStatus = totalFailures === 0 ? 'pass' : 'fail';
  
  const summary = `
    ✓ Event Processing: ${events.filter(e => e.status === 'success').length}/${events.length}
    ✓ Shipments Created: ${shipments.filter(s => s.exists).length}/${shipments.length}
    ✓ Line Items Validated: ${lineItems.filter(l => l.countMatch).length}/${lineItems.length}
    Overall: ${overallStatus.toUpperCase()} (${orders.length - totalFailures}/${orders.length} passed)
  `.trim();
  
  return {
    events,
    shipments,
    lineItems,
    overallStatus,
    summary
  };
}
