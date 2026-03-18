import { mergeTests } from '@playwright/test';
import { environmentTest } from './environment.fixture';
import { profileTest } from './profile.fixture';
import { orderTest } from './order.fixture';

export const test = mergeTests(environmentTest, profileTest, orderTest);

export type { EnvironmentFixtures } from './environment.fixture';
export type { ProfileFixtures } from './profile.fixture';
export type { OrderFixtures } from './order.fixture';
export { expect } from '@playwright/test';
