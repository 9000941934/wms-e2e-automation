const { getSingletonConnection, executeQuery } = require('./utils/db-client.ts');

(async () => {
  try {
    const conn = await getSingletonConnection('App10_OCI');
    
    // Find columns with DATE or TIME in the name
    const shipmentCols = await executeQuery(conn, `
      SELECT column_name 
      FROM all_tab_columns 
      WHERE table_name = 'M_SHIPMENT' 
      AND (column_name LIKE '%DATE%' OR column_name LIKE '%TIME%')
      ORDER BY column_id
    `);
    
    console.log('M_SHIPMENT date/time columns:', shipmentCols.map(r => r.COLUMN_NAME).join(', '));
    
    // Also check M_TOTE
    const toteCols = await executeQuery(conn, `
      SELECT column_name 
      FROM all_tab_columns 
      WHERE table_name = 'M_TOTE' 
      AND (column_name LIKE '%DATE%' OR column_name LIKE '%TIME%')
      ORDER BY column_id
    `);
    
    console.log('M_TOTE date/time columns:', toteCols.map(r => r.COLUMN_NAME).join(', '));
    
  } catch(e) {
    console.error('Error:', e.message);
  }
  process.exit(0);
})();
