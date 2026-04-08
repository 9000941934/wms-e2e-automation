// Merged fixtures for standard tests
import { mergeTests } from '@playwright/test';
import { environmentTest } from './environment.fixture';
import { profileTest } from './profile.fixture';
import { orderTest } from './order.fixture';

export const test = mergeTests(environmentTest, profileTest, orderTest);

export type { EnvironmentFixtures } from './environment.fixture';
export type { ProfileFixtures } from './profile.fixture';
export type { OrderFixtures } from './order.fixture';

// WMS Waving fixtures (standalone)
export { waveTest } from './wave.fixture';

// Apollo Sanity fixtures (standalone — not merged into default test)
export { test as apolloAuthTest } from './apollo-auth.fixture';
export { test as apolloTestDataTest } from './apollo-test-data.fixture';
export type { ApolloAuthFixture } from './apollo-auth.fixture';
export type { ApolloTestDataFixture } from './apollo-test-data.fixture';

export { expect } from '@playwright/test';
