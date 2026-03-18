export type EnvironmentName =
  | 'LOCAL'
  | 'APP02' | 'App02_OCI'
  | 'APP04' | 'APP06' | 'APP08'
  | 'APP09' | 'App09_OCI'
  | 'APP10' | 'App10_OCI'
  | 'INT'
  | 'UAT' | 'UAT_OCI'
  | 'STRESS' | 'STROCI';

export interface EnvironmentCapabilities {
  hasDb: boolean;
  hasJms: boolean;
  hasWms: boolean;
}

export interface EnvironmentConfig {
  name: EnvironmentName;
  orderIntegrationUrl: string;
  wmsUrl: string | null;
  capabilities: EnvironmentCapabilities;
}

const LOCAL_URL = 'http://localhost:8080';
const LOCAL_CAPS: EnvironmentCapabilities = { hasDb: false, hasJms: false, hasWms: false };
const REMOTE_CAPS: EnvironmentCapabilities = { hasDb: true, hasJms: true, hasWms: false };

function env(name: EnvironmentName, overrides?: Partial<EnvironmentConfig>): EnvironmentConfig {
  return {
    name,
    orderIntegrationUrl: LOCAL_URL,
    wmsUrl: null,
    capabilities: name === 'LOCAL' ? LOCAL_CAPS : REMOTE_CAPS,
    ...overrides,
  };
}

export const environments: Record<EnvironmentName, EnvironmentConfig> = {
  LOCAL:     env('LOCAL'),
  APP02:     env('APP02'),
  App02_OCI: env('App02_OCI'),
  APP04:     env('APP04'),
  APP06:     env('APP06'),
  APP08:     env('APP08'),
  APP09:     env('APP09'),
  App09_OCI: env('App09_OCI'),
  APP10:     env('APP10'),
  App10_OCI: env('App10_OCI'),
  INT:       env('INT'),
  UAT:       env('UAT'),
  UAT_OCI:   env('UAT_OCI'),
  STRESS:    env('STRESS'),
  STROCI:    env('STROCI'),
};

export function getEnvironment(name?: string): EnvironmentConfig {
  const envName = (name ?? process.env.TEST_ENV ?? 'LOCAL') as EnvironmentName;
  const config = environments[envName];
  if (!config) {
    throw new Error(`Unknown environment: '${envName}'. Available: ${Object.keys(environments).join(', ')}`);
  }
  return config;
}
