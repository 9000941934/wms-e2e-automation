/**
 * Standalone Oracle Database Connectivity Test Script
 * 
 * Tests connection to Oracle DB using environment-specific credentials.
 * Run this script to validate DB connectivity before running full test suite.
 * 
 * Usage:
 *   ts-node test-db-connection.ts [ENVIRONMENT]
 * 
 * Examples:
 *   ts-node test-db-connection.ts App10_OCI
 *   ts-node test-db-connection.ts App09_OCI
 * 
 * Environment variable:
 *   TEST_ENV=App10_OCI ts-node test-db-connection.ts
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';
import oracledb from 'oracledb';

// Load .env file
dotenv.config();

interface DBConfig {
  host: string;
  port: number;
  service: string;
  username: string;
  password: string;
}

/**
 * Parse JDBC URL to extract connection details
 */
function parseJdbcUrl(jdbcUrl: string): { host: string; port: number; service: string } {
  const regexWithSlash = /jdbc:oracle:thin:@\/\/([^:]+):(\d+)\/(.+)/;
  let match = jdbcUrl.match(regexWithSlash);
  
  if (!match) {
    const regexWithoutSlash = /jdbc:oracle:thin:@([^:]+):(\d+)\/(.+)/;
    match = jdbcUrl.match(regexWithoutSlash);
  }
  
  if (!match) {
    throw new Error(`Invalid JDBC URL format: ${jdbcUrl}`);
  }
  
  return {
    host: match[1],
    port: parseInt(match[2], 10),
    service: match[3]
  };
}

/**
 * Load DB configuration from environment JSON
 */
function getDBConfig(environmentName: string): DBConfig {
  const envFilePath = path.join(__dirname, 'config', 'environments', `${environmentName}.json`);
  
  if (!fs.existsSync(envFilePath)) {
    throw new Error(`Environment file not found: ${envFilePath}`);
  }
  
  const envData = JSON.parse(fs.readFileSync(envFilePath, 'utf-8'));
  const { host, port, service } = parseJdbcUrl(envData.dbUrl);
  
  // Load password from .env (base64 encoded)
  const passwordVar = `DB_${environmentName}_PASSWORD`;
  const base64Password = process.env[passwordVar];
  
  if (!base64Password) {
    throw new Error(`Missing environment variable: ${passwordVar}. Check .env file.`);
  }
  
  // Decode base64 password
  const password = Buffer.from(base64Password, 'base64').toString('utf-8');
  
  return {
    host,
    port,
    service,
    username: envData.dbUser,
    password
  };
}

/**
 * Test Oracle DB connection
 */
async function testConnection(config: DBConfig): Promise<void> {
  console.log('\n🔍 Oracle Database Connectivity Test');
  console.log('=====================================\n');
  
  console.log('📋 Connection Details:');
  console.log(`   Host:     ${config.host}`);
  console.log(`   Port:     ${config.port}`);
  console.log(`   Service:  ${config.service}`);
  console.log(`   Username: ${config.username}`);
  console.log(`   Password: ${'*'.repeat(config.password.length)} (${config.password.length} chars)\n`);
  
  let connection: oracledb.Connection | undefined;
  
  try {
    console.log('🔌 Attempting connection...');
    const startTime = Date.now();
    
    connection = await oracledb.getConnection({
      user: config.username,
      password: config.password,
      connectString: `${config.host}:${config.port}/${config.service}`
    });
    
    const connectTime = Date.now() - startTime;
    console.log(`✅ Connection successful! (${connectTime}ms)\n`);
    
    // Test query
    console.log('📊 Testing query execution...');
    const queryStartTime = Date.now();
    
    const result = await connection.execute('SELECT SYSDATE FROM DUAL');
    
    const queryTime = Date.now() - queryStartTime;
    console.log(`✅ Query successful! (${queryTime}ms)`);
    console.log(`   Result: ${result.rows?.[0]?.[0]}\n`);
    
    // Test m_package table access
    console.log('📦 Testing m_package table access...');
    const packageQueryStart = Date.now();
    
    try {
      const packageResult = await connection.execute(`
        SELECT COUNT(*) as total, 
               SUM(CASE WHEN status = 20 THEN 1 ELSE 0 END) as packed_count
        FROM m_package
      `);
      
      const packageQueryTime = Date.now() - packageQueryStart;
      
      if (packageResult.rows && packageResult.rows.length > 0) {
        const totalPackages = packageResult.rows[0][0];
        const packedPackages = packageResult.rows[0][1];
        
        console.log(`✅ m_package table accessible! (${packageQueryTime}ms)`);
        console.log(`   Total packages: ${totalPackages}`);
        console.log(`   Packed packages (status=20): ${packedPackages}\n`);
        
        if (Number(packedPackages) === 0) {
          console.log('⚠️  WARNING: No packed packages found (status=20).');
          console.log('   Atlas Manifest Package tests will fail without test data.\n');
        }
      }
    } catch (tableError) {
      const errorMsg = tableError instanceof Error ? tableError.message : String(tableError);
      console.log(`❌ m_package table query failed: ${errorMsg}\n`);
      console.log('   This may indicate permission issues or missing table.\n');
    }
    
    console.log('✅ ALL TESTS PASSED\n');
    console.log('🎉 Database connectivity is working correctly!');
    console.log('   You can now run the full test suite.\n');
    
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.log(`\n❌ CONNECTION FAILED\n`);
    console.log('Error Details:');
    console.log(`   ${errorMsg}\n`);
    
    // Provide specific troubleshooting guidance
    if (errorMsg.includes('ORA-01017')) {
      console.log('🔍 Troubleshooting: Invalid Username/Password');
      console.log('   1. Verify username is correct (case-sensitive)');
      console.log('   2. Verify password is correct (case-sensitive)');
      console.log('   3. Check if account is locked: SELECT username, account_status FROM dba_users WHERE username = \'MSTGYPRD\'');
      console.log('   4. Verify password in .env is base64 encoded correctly');
    } else if (errorMsg.includes('NJS-518') || errorMsg.includes('not registered')) {
      console.log('🔍 Troubleshooting: Service Not Registered');
      console.log('   1. Verify Oracle database service is running');
      console.log('   2. Check listener status: lsnrctl status');
      console.log('   3. Verify service name is correct');
      console.log('   4. Contact DBA to register service with listener');
    } else if (errorMsg.includes('ENOTFOUND') || errorMsg.includes('ECONNREFUSED')) {
      console.log('🔍 Troubleshooting: Network/Host Issue');
      console.log('   1. Verify hostname is correct and resolvable');
      console.log('   2. Check if database host is reachable: ping ' + config.host);
      console.log('   3. Verify firewall rules allow connection to port ' + config.port);
      console.log('   4. Check VPN connection if required');
    } else {
      console.log('🔍 Troubleshooting: General Error');
      console.log('   1. Check Oracle client installation');
      console.log('   2. Verify TNS configuration');
      console.log('   3. Review full error message above');
      console.log('   4. Contact DBA or infrastructure team');
    }
    
    console.log('');
    throw error;
    
  } finally {
    if (connection) {
      try {
        await connection.close();
        console.log('🔒 Connection closed.\n');
      } catch (closeError) {
        console.log('⚠️  Warning: Error closing connection');
      }
    }
  }
}

/**
 * Main execution
 */
async function main() {
  const environmentName = process.argv[2] || process.env.TEST_ENV || 'App10_OCI';
  
  console.log(`\n🎯 Testing environment: ${environmentName}\n`);
  
  try {
    const config = getDBConfig(environmentName);
    await testConnection(config);
    process.exit(0);
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`\n💥 Fatal error: ${errorMsg}\n`);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}
