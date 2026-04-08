/**
 * Environment configuration validation utility.
 * 
 * Validates that required configuration and credentials are present for a given environment.
 * Can be run as a CLI script or imported for programmatic validation.
 */

import { getEnvironment, getWmsConfig, getDbConfig, getEmsConfig, type EnvironmentName } from '@config/environments';

export interface ValidationResult {
  environment: EnvironmentName;
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validates environment configuration completeness.
 * 
 * Checks:
 * - Environment exists
 * - Capabilities match config presence (hasWms → wms not null, etc.)
 * - Required credentials load successfully
 * - URLs are well-formed
 * 
 * @param envName - Environment name to validate
 * @returns ValidationResult with errors and warnings
 */
export function validateEnvironment(envName: string): ValidationResult {
  const result: ValidationResult = {
    environment: envName as EnvironmentName,
    valid: true,
    errors: [],
    warnings: [],
  };

  try {
    const env = getEnvironment(envName);
    
    // Validate WMS configuration if capability is enabled
    if (env.capabilities.hasWms) {
      try {
        const wmsConfig = getWmsConfig(envName);
        
        // Check URL format
        if (!wmsConfig.wmsLoginUrl.startsWith('http')) {
          result.errors.push(`WMS login URL must start with http:// or https://: ${wmsConfig.wmsLoginUrl}`);
        }
        if (!wmsConfig.proteusUrl.startsWith('http')) {
          result.errors.push(`Proteus URL must start with http:// or https://: ${wmsConfig.proteusUrl}`);
        }
        if (!wmsConfig.handheldUrl.startsWith('http')) {
          result.errors.push(`Handheld URL must start with http:// or https://: ${wmsConfig.handheldUrl}`);
        }
        
        // Check credentials loaded
        if (!wmsConfig.username || !wmsConfig.password) {
          result.errors.push('WMS credentials not loaded from environment variables');
        }
        
      } catch (error: any) {
        result.errors.push(`WMS config validation failed: ${error.message}`);
      }
    } else if (env.wms !== null) {
      result.warnings.push('Environment has wms config but hasWms=false capability');
    }
    
    // Validate DB configuration if capability is enabled
    if (env.capabilities.hasDb) {
      try {
        const dbConfig = getDbConfig(envName);
        
        // Check JDBC URL format
        if (!dbConfig.url.startsWith('jdbc:')) {
          result.errors.push(`DB URL must start with jdbc:: ${dbConfig.url}`);
        }
        
        // Check username present
        if (!dbConfig.username) {
          result.errors.push('DB username is empty');
        }
        
        // Check password loaded
        if (!dbConfig.password) {
          result.errors.push('DB password not loaded from environment variables');
        }
        
      } catch (error: any) {
        result.errors.push(`DB config validation failed: ${error.message}`);
      }
    } else if (env.db !== null) {
      result.warnings.push('Environment has db config but hasDb=false capability');
    }
    
    // Validate EMS configuration if capability is enabled
    if (env.capabilities.hasJms) {
      try {
        const emsConfig = getEmsConfig(envName);
        
        // Check server URL format
        if (!emsConfig.serverUrl.match(/^(tcp|ssl):\/\//)) {
          result.errors.push(`EMS server URL must start with tcp:// or ssl://: ${emsConfig.serverUrl}`);
        }
        
        // Check credentials loaded
        if (!emsConfig.username || !emsConfig.password || !emsConfig.sslPassword) {
          result.errors.push('EMS credentials not fully loaded from environment variables');
        }
        
        // Check SSL cert paths
        if (!emsConfig.sslIdentityPath || !emsConfig.sslTrustedCertPath) {
          result.errors.push('EMS SSL certificate paths are missing');
        }
        
      } catch (error: any) {
        result.errors.push(`EMS config validation failed: ${error.message}`);
      }
    } else if (env.ems !== null) {
      result.warnings.push('Environment has ems config but hasJms=false capability');
    }
    
  } catch (error: any) {
    result.errors.push(`Environment validation failed: ${error.message}`);
  }
  
  result.valid = result.errors.length === 0;
  return result;
}

/**
 * CLI entry point for environment validation.
 * 
 * Usage:
 *   ts-node e2e/utils/validate-environment.ts APP10_OCI
 *   ts-node e2e/utils/validate-environment.ts --all
 */
function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.error('Usage: ts-node validate-environment.ts <environment-name>');
    console.error('   or: ts-node validate-environment.ts --all');
    process.exit(1);
  }
  
  const envName = args[0];
  
  if (envName === '--all') {
    // Validate all configured environments (those with WMS capability)
    const envs = ['APP09_OCI', 'APP10_OCI'];  // Add more as they're configured
    
    console.log('Validating all configured WMS environments...\n');
    
    let allValid = true;
    for (const env of envs) {
      const result = validateEnvironment(env);
      console.log(`Environment: ${result.environment}`);
      console.log(`  Valid: ${result.valid ? '✅' : '❌'}`);
      
      if (result.errors.length > 0) {
        console.log('  Errors:');
        result.errors.forEach((err) => console.log(`    - ${err}`));
        allValid = false;
      }
      
      if (result.warnings.length > 0) {
        console.log('  Warnings:');
        result.warnings.forEach((warn) => console.log(`    - ${warn}`));
      }
      
      console.log('');
    }
    
    if (!allValid) {
      console.error('❌ Validation failed for one or more environments');
      process.exit(1);
    }
    
    console.log('✅ All environments validated successfully');
    process.exit(0);
    
  } else {
    // Validate single environment
    const result = validateEnvironment(envName);
    
    console.log(`Environment: ${result.environment}`);
    console.log(`Valid: ${result.valid ? '✅' : '❌'}`);
    
    if (result.errors.length > 0) {
      console.log('\nErrors:');
      result.errors.forEach((err) => console.log(`  - ${err}`));
    }
    
    if (result.warnings.length > 0) {
      console.log('\nWarnings:');
      result.warnings.forEach((warn) => console.log(`  - ${warn}`));
    }
    
    process.exit(result.valid ? 0 : 1);
  }
}

// Run CLI if executed directly
if (require.main === module) {
  main();
}
