import { test as base } from '@playwright/test';
import { getEnvironment, type EnvironmentConfig } from '@config/environments';

export type EnvironmentFixtures = {
  environmentConfig: EnvironmentConfig;
};

export const environmentTest = base.extend<EnvironmentFixtures>({
  environmentConfig: async ({}, use) => {
    const config = getEnvironment();
    await use(config);
  },
});
