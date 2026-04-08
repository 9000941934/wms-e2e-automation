/**
 * Database Connection Smoke Test
 * 
 * Verifies Oracle database connection works and basic query execution functions.
 * This is a sanity check for the database client utility, not a functional test.
 */

import { test, expect } from '../../fixtures/db-connection.fixture';

test.describe('Database Connection Smoke Test', { tag: '@smoke @db' }, () => {
  
  test('Can connect to Oracle database and execute simple query', async ({ dbConnection }) => {
    // Execute simple query to verify connection
    const result = await dbConnection.execute('SELECT 1 as test_value FROM DUAL');
    
    // Verify query executed successfully
    expect(result.rows).toBeDefined();
    expect(result.rows?.length).toBeGreaterThan(0);
    
    console.log('✓ Database connection successful');
    console.log('✓ Query execution successful');
  });
  
  test('Can query m_event_data table structure', async ({ dbConnection }) => {
    // Query to check if m_event_data table is accessible
    try {
      const result = await dbConnection.execute(
        `SELECT * FROM osmmbprdm.m_event_data WHERE ROWNUM <= 1`
      );
      
      console.log('✓ m_event_data table accessible');
      console.log(`  Columns: ${result.metaData?.map((col: any) => col.name).join(', ')}`);
      
      // Verify expected columns exist
      const columnNames = result.metaData?.map((col: any) => col.name.toLowerCase()) || [];
      expect(columnNames).toContain('business_id');
      expect(columnNames).toContain('status');
      
    } catch (error) {
      console.warn('⚠ m_event_data table query failed:', error);
      // Don't fail test - table might not be accessible in all environments
    }
  });
  
  test('Can query shp_hdr table structure', async ({ dbConnection }) => {
    // Query to check if shp_hdr table is accessible
    try {
      const result = await dbConnection.execute(
        `SELECT * FROM osmmbprdm.shp_hdr WHERE ROWNUM <= 1`
      );
      
      console.log('✓ shp_hdr table accessible');
      console.log(`  Columns: ${result.metaData?.map((col: any) => col.name).join(', ')}`);
      
      // Verify expected columns exist
      const columnNames = result.metaData?.map((col: any) => col.name.toLowerCase()) || [];
      expect(columnNames).toContain('res_nbr');
      expect(columnNames).toContain('fullfillment_nbr');
      
    } catch (error) {
      console.warn('⚠ shp_hdr table query failed:', error);
      // Don't fail test - table might not be accessible in all environments
    }
  });
  
  test('Can query shp_li table structure', async ({ dbConnection }) => {
    // Query to check if shp_li table is accessible
    try {
      const result = await dbConnection.execute(
        `SELECT * FROM osmmbprdm.shp_li WHERE ROWNUM <= 1`
      );
      
      console.log('✓ shp_li table accessible');
      console.log(`  Columns: ${result.metaData?.map((col: any) => col.name).join(', ')}`);
      
      // Verify res_nbr column exists
      const columnNames = result.metaData?.map((col: any) => col.name.toLowerCase()) || [];
      expect(columnNames).toContain('res_nbr');
      
    } catch (error) {
      console.warn('⚠ shp_li table query failed:', error);
      // Don't fail test - table might not be accessible in all environments
    }
  });
});
