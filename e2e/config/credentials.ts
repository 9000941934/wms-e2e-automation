/**
 * Credential loading utility for WMS E2E automation.
 * 
 * Loads environment-specific credentials from environment variables and decodes
 * base64-encoded passwords from Java JSON format.
 */

import { EnvironmentName } from './environments';

/** WMS credentials for one environment */
export interface WmsCredentials {
  username: string;
  password: string;
}

/** Database credentials for one environment */
export interface DbCredentials {
  password: string;  // Decoded from base64 if needed
}

/** EMS credentials for one environment */
export interface EmsCredentials {
  username: string;
  password: string;     // Decoded from base64 if needed
  sslPassword: string;  // Decoded from base64 if needed
}

/**
 * Decodes a base64-encoded string to plaintext.
 * Used for passwords stored in Java JSON format.
 */
function decodeBase64(encoded: string): string {
  return Buffer.from(encoded, 'base64').toString('utf-8');
}

/**
 * Loads WMS credentials from environment variables.
 * 
 * Required environment variables:
 * - WMS_{ENV}_USERNAME
 * - WMS_{ENV}_PASSWORD
 * 
 * @param envName - Environment name (e.g., 'APP10_OCI')
 * @returns WmsCredentials object
 * @throws {Error} if required environment variables are missing
 */
export function loadWmsCredentials(envName: EnvironmentName): WmsCredentials {
  const usernameVar = `WMS_${envName}_USERNAME`;
  const passwordVar = `WMS_${envName}_PASSWORD`;
  
  const username = process.env[usernameVar];
  const password = process.env[passwordVar];
  
  if (!username) {
    throw new Error(
      `Missing environment variable: ${usernameVar}. ` +
      `WMS credentials required for environment '${envName}'. ` +
      `Please add to e2e/.env file.`
    );
  }
  
  if (!password) {
    throw new Error(
      `Missing environment variable: ${passwordVar}. ` +
      `WMS credentials required for environment '${envName}'. ` +
      `Please add to e2e/.env file.`
    );
  }
  
  return { username, password };
}

/**
 * Loads Database credentials from environment variables.
 * 
 * Required environment variables:
 * - DB_{ENV}_PASSWORD
 * 
 * Note: DB username is stored in TypeScript config (non-sensitive).
 * Password is loaded from env var and may be base64-encoded.
 * 
 * @param envName - Environment name (e.g., 'APP10_OCI')
 * @param isBase64Encoded - Whether the password is base64-encoded (default: false)
 * @returns DbCredentials object
 * @throws {Error} if required environment variable is missing
 */
export function loadDbCredentials(envName: EnvironmentName, isBase64Encoded = false): DbCredentials {
  const passwordVar = `DB_${envName}_PASSWORD`;
  const password = process.env[passwordVar];
  
  if (!password) {
    throw new Error(
      `Missing environment variable: ${passwordVar}. ` +
      `DB credentials required for environment '${envName}'. ` +
      `Please add to e2e/.env file.`
    );
  }
  
  return {
    password: isBase64Encoded ? decodeBase64(password) : password,
  };
}

/**
 * Loads EMS/JMS credentials from environment variables.
 * 
 * Required environment variables:
 * - EMS_{ENV}_USERNAME
 * - EMS_{ENV}_PASSWORD
 * - EMS_{ENV}_SSL_PASSWORD
 * 
 * Passwords may be base64-encoded (matching Java JSON format).
 * 
 * @param envName - Environment name (e.g., 'APP10_OCI')
 * @param isBase64Encoded - Whether passwords are base64-encoded (default: false)
 * @returns EmsCredentials object
 * @throws {Error} if required environment variables are missing
 */
export function loadEmsCredentials(envName: EnvironmentName, isBase64Encoded = false): EmsCredentials {
  const usernameVar = `EMS_${envName}_USERNAME`;
  const passwordVar = `EMS_${envName}_PASSWORD`;
  const sslPasswordVar = `EMS_${envName}_SSL_PASSWORD`;
  
  const username = process.env[usernameVar];
  const password = process.env[passwordVar];
  const sslPassword = process.env[sslPasswordVar];
  
  if (!username) {
    throw new Error(
      `Missing environment variable: ${usernameVar}. ` +
      `EMS credentials required for environment '${envName}'. ` +
      `Please add to e2e/.env file.`
    );
  }
  
  if (!password) {
    throw new Error(
      `Missing environment variable: ${passwordVar}. ` +
      `EMS credentials required for environment '${envName}'. ` +
      `Please add to e2e/.env file.`
    );
  }
  
  if (!sslPassword) {
    throw new Error(
      `Missing environment variable: ${sslPasswordVar}. ` +
      `EMS SSL credentials required for environment '${envName}'. ` +
      `Please add to e2e/.env file.`
    );
  }
  
  return {
    username,
    password: isBase64Encoded ? decodeBase64(password) : password,
    sslPassword: isBase64Encoded ? decodeBase64(sslPassword) : sslPassword,
  };
}
