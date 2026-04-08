import {
  loadWmsCredentials,
  loadDbCredentials,
  loadEmsCredentials,
} from './credentials';

export type EnvironmentName =
  | 'App02_OCI'
  | 'App03_OCI'
  | 'App08_OCI'
  | 'App09_OCI'
  | 'App10_OCI'
  | 'STRESS' ;

export interface EnvironmentCapabilities {
  hasDb: boolean;
  hasJms: boolean;
  hasWms: boolean;
}

export interface WmsConfig {
  wmsLoginUrl: string;        // e.g., http://lnoasxsapw0005:8080/MSTWMWeb/login/auth
  wmsLogoutUrl: string;       // e.g., http://lnoasxsapw0005:8080/MSTWMWeb/logout/index
  apolloHomeUrl: string;      // e.g., http://lnoasxsapw0005:8080/MSTWMWeb/ (Apollo application selection hub)
  proteusUrl: string;         // e.g., http://lnoasxsprw0003:8080/proteus/
  talosUrl: string;           // e.g., http://lnoasxstlw0001:8380/GUI/ (Talos inquiry GUI)
  atlasUrl: string;           // e.g., http://lnoasxsapw0005:8080/MSTWMWeb/atlas/ (Atlas config menus)
  handheldUrl: string;        // e.g., http://lnoasxstlw0001:8280/HandHeld/mobile/idx
  username: string;           // Will be loaded from env var in later unit
  password: string;           // Will be loaded from env var in later unit
  tokenEndpointPath: string;  // Default: '/apolloMenu/token'
  allowedApps?: string[];     // Optional: Filter cookie seeding to specific app context roots (e.g., ['proteus', 'GUI', 'atlas'])
}

export interface DbConfig {
  url: string;           // JDBC URL, e.g., jdbc:oracle:thin:@//HOST:1521/SID
  username: string;      // DB username
  password: string;      // Will be loaded from env var (decoded from base64)
  fillLocationNbr: string;  // From Java JSON files
}

export interface EmsConfig {
  serverUrl: string;           // e.g., tcp://tibenpas007.federated.fds:7232 or ssl://...
  username: string;            // EMS username
  password: string;            // Will be loaded from env var (decoded from base64)
  queueName: string;           // From Java JSON files
  topicName: string;           // From Java JSON files (often empty string)
  sslIdentityPath: string;     // Path to SSL cert, e.g., ./certs/WMSESSNP.P12
  sslTrustedCertPath: string;  // Path to trusted cert, e.g., ./certs/MacysRootCA.pem
  sslPassword: string;         // Will be loaded from env var (decoded from base64)
}

export interface EnvironmentConfig {
  name: EnvironmentName;
  orderIntegrationUrl: string;
  
  // WMS config (null if capabilities.hasWms = false)
  wms: WmsConfig | null;
  
  // DB config (null if capabilities.hasDb = false)
  db: DbConfig | null;
  
  // EMS config (null if capabilities.hasJms = false)
  ems: EmsConfig | null;
  
  capabilities: EnvironmentCapabilities;
}

const REMOTE_URL = 'http://localhost:8080';
const REMOTE_CAPS: EnvironmentCapabilities = { hasDb: true, hasJms: true, hasWms: false };

function env(name: EnvironmentName, overrides?: Partial<EnvironmentConfig>): EnvironmentConfig {
  return {
    name,
    orderIntegrationUrl: REMOTE_URL,
    wms: null,
    db: null,
    ems: null,
    capabilities: REMOTE_CAPS,
    ...overrides,
  };
}

export const environments: Record<EnvironmentName, EnvironmentConfig> = {
  App02_OCI:     env('App02_OCI'),
  App03_OCI:     env('App03_OCI'),
  App08_OCI:     env('App08_OCI'),
  App09_OCI:     env('App09_OCI', {
    capabilities: { hasDb: true, hasJms: true, hasWms: true },
    wms: {
      wmsLoginUrl: 'http://lnoasxsapw0003:8080/MSTWMWeb/login/auth',
      wmsLogoutUrl: 'http://lnoasxsapw0003:8080/MSTWMWeb/logout/index',
      apolloHomeUrl: 'http://lnoasxsapw0003:8080/MSTWMWeb/',
      proteusUrl: 'http://lnoasxsprw0008:8080/proteus/',
      talosUrl: 'http://lnoasxstlw0006:8380/GUI/',
      atlasUrl: 'http://lnoasxsapw0003:8080/MSTWMWeb/atlas/',
      handheldUrl: 'http://lnoasxstlw0006:8280/HandHeld/mobile/idx',
      username: '',  // Loaded from env var in Unit 10
      password: '',  // Loaded from env var in Unit 10
      tokenEndpointPath: '/MSTWMWeb/apolloMenu/token',
      allowedApps: ['proteus', 'GUI', 'atlas', 'MSTGenericConfig'],  // Only seed cookies for these apps
    },
    db: {
      url: 'jdbc:oracle:thin:@wmsdev01db:1521/wmsdev01',  // Matches App09_OCI.json
      username: 'MSTTST09',
      password: '',  // Loaded from env var (base64-decoded) in Unit 10
      fillLocationNbr: '3831',
    },
    ems: {
      serverUrl: 'ssl://tibenpas007.federated.fds:7372',  // Matches App09_OCI.json (SSL port 7372)
      username: '',  // Loaded from env var in Unit 10
      password: '',  // Loaded from env var (base64-decoded) in Unit 10
      queueName: 'M.D2C.WMPD.ORDER.OSM.EVENT.RECEIVE',
      topicName: '',
      sslIdentityPath: './certs/WMSESSNP.P12',
      sslTrustedCertPath: './certs/MacysRootCA.pem',
      sslPassword: '',  // Loaded from env var (base64-decoded) in Unit 10
    },
  }),
  App10_OCI: env('App10_OCI', {
    capabilities: { hasDb: true, hasJms: true, hasWms: true },
    wms: {
      wmsLoginUrl: 'http://lnoasxsapw0005:8080/MSTWMWeb/login/auth',
      wmsLogoutUrl: 'http://lnoasxsapw0005:8080/MSTWMWeb/logout/index',
      apolloHomeUrl: 'http://lnoasxsapw0005:8080/MSTWMWeb/',
      proteusUrl: 'http://lnoasxsprw0003:8080/proteus/',
      talosUrl: 'http://lnoasxstlw0001:8380/GUI/',
      atlasUrl: 'http://lnoasxsapw0005:8080/MSTWMWeb/atlas/',
      handheldUrl: 'http://lnoasxstlw0001:8280/HandHeld/mobile/idx',
      username: '',  // Loaded from env var in Unit 10
      password: '',  // Loaded from env var in Unit 10
      tokenEndpointPath: '/MSTWMWeb/apolloMenu/token',
      allowedApps: ['proteus', 'GUI', 'atlas', 'MSTGenericConfig'],  // Only seed cookies for these apps
    },
    db: {
      url: 'jdbc:oracle:thin:@//WMSTS10FDB:1521/WMSTS10F',  // Corrected to match App10_OCI.json
      username: 'MSTGYPRD',  // Corrected to match App10_OCI.json
      password: '',  // Loaded from env var (base64-decoded) in Unit 10
      fillLocationNbr: '4421',  // Corrected to match App10_OCI.json
    },
    ems: {
      serverUrl: 'ssl://tibenpas008.federated.fds:7315',  // Corrected to match App10_OCI.json (SSL)
      username: '',  // Loaded from env var in Unit 10
      password: '',  // Loaded from env var (base64-decoded) in Unit 10
      queueName: 'M.D2C.WMGY.ORDER.OSM.EVENT.RECEIVE',  // Corrected to match App10_OCI.json
      topicName: '',
      sslIdentityPath: './certs/WMSESSNP.P12',
      sslTrustedCertPath: './certs/MacysRootCA.pem',
      sslPassword: '',  // Loaded from env var (base64-decoded) in Unit 10
    },
  }),

  STRESS:    env('STRESS'),
};

export function getEnvironment(name?: string): EnvironmentConfig {
  const envName = (name ?? process.env.TEST_ENV ?? 'App10_OCI') as EnvironmentName;
  const config = environments[envName];
  if (!config) {
    throw new Error(`Unknown environment: '${envName}'. Available: ${Object.keys(environments).join(', ')}`);
  }
  return config;
}

/**
 * Returns WMS configuration for the specified environment.
 *
 * Environment resolution order:
 *   1. `envName` argument (if provided)
 *   2. `TEST_ENV` environment variable
 *   3. `'LOCAL'` as the final fallback
 *
 * @param envName - Optional environment name to look up
 * @returns WmsConfig object with URLs and credentials
 * @throws {Error} When environment lacks WMS capability or WMS config is null
 */
export function getWmsConfig(envName?: string): WmsConfig {
  const env = getEnvironment(envName);
  
  if (!env.capabilities.hasWms) {
    throw new Error(
      `Environment '${env.name}' does not support WMS operations. ` +
      `WMS automation requires an environment with hasWms=true capability.`
    );
  }
  
  if (!env.wms) {
    throw new Error(
      `Environment '${env.name}' has hasWms=true but wms config is null. ` +
      `This indicates incomplete configuration. Please populate wms config in environments.ts.`
    );
  }
  
  // Load credentials from environment variables
  const credentials = loadWmsCredentials(env.name);
  
  return {
    ...env.wms,
    username: credentials.username,
    password: credentials.password,
  };
}

/**
 * Returns Database configuration for the specified environment.
 *
 * Environment resolution order:
 *   1. `envName` argument (if provided)
 *   2. `TEST_ENV` environment variable
 *   3. `'LOCAL'` as the final fallback
 *
 * @param envName - Optional environment name to look up
 * @returns DbConfig object with connection details and credentials
 * @throws {Error} When environment lacks DB capability or DB config is null
 */
export function getDbConfig(envName?: string): DbConfig {
  const env = getEnvironment(envName);
  
  if (!env.capabilities.hasDb) {
    throw new Error(
      `Environment '${env.name}' does not support Database operations. ` +
      `DB queries require an environment with hasDb=true capability.`
    );
  }
  
  if (!env.db) {
    throw new Error(
      `Environment '${env.name}' has hasDb=true but db config is null. ` +
      `This indicates incomplete configuration. Please populate db config in environments.ts.`
    );
  }
  
  // Load credentials from environment variables (base64-encoded in .env)
  const credentials = loadDbCredentials(env.name, true);  // true = base64-encoded
  
  return {
    ...env.db,
    password: credentials.password,
  };
}

/**
 * Returns EMS/JMS configuration for the specified environment.
 *
 * Environment resolution order:
 *   1. `envName` argument (if provided)
 *   2. `TEST_ENV` environment variable
 *   3. `'LOCAL'` as the final fallback
 *
 * @param envName - Optional environment name to look up
 * @returns EmsConfig object with server details and credentials
 * @throws {Error} When environment lacks JMS capability or EMS config is null
 */
export function getEmsConfig(envName?: string): EmsConfig {
  const env = getEnvironment(envName);
  
  if (!env.capabilities.hasJms) {
    throw new Error(
      `Environment '${env.name}' does not support EMS/JMS operations. ` +
      `JMS messaging requires an environment with hasJms=true capability.`
    );
  }
  
  if (!env.ems) {
    throw new Error(
      `Environment '${env.name}' has hasJms=true but ems config is null. ` +
      `This indicates incomplete configuration. Please populate ems config in environments.ts.`
    );
  }
  
  // Load credentials from environment variables (base64-encoded in .env)
  const credentials = loadEmsCredentials(env.name, true);  // true = base64-encoded
  
  return {
    ...env.ems,
    username: credentials.username,
    password: credentials.password,
    sslPassword: credentials.sslPassword,
  };
}
