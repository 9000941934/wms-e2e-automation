import { defineConfig } from '@playwright/test';
import * as dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  retries: 0,
  fullyParallel: false,
  reporter: [['html', { open: 'never' }], ['list']],
  expect: {
    timeout: 5_000,
  },
  use: {
    baseURL: 'http://localhost:8080',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    headless: false,  // Show browser during test execution
  },
  projects: [
    {
      name: 'order-integration',
      testDir: './tests/order-integration',
      use: { browserName: 'chromium' },
      grep: /^(?!.*@db)/,  // Exclude @db tagged tests (they don't need webServer)
    },
    {
      name: 'database',
      testDir: './tests/order-integration',
      grep: /@db/,  // Only run @db tagged tests
      use: { browserName: 'chromium' },
      timeout: 60_000,  // DB operations may take time
    },
    {
      name: 'wms-waving',
      testDir: './tests/wms/waving',
      use: {
        browserName: 'chromium',
        // WMS tests use absolute URLs for multi-host cookie seeding.
        // Do NOT set baseURL — it would incorrectly resolve relative paths.
        baseURL: undefined,
      },
      timeout: 120_000,  // WMS cookie seeding takes 30-50s; async operations need buffer
      retries: 0,        // WMS tests are end-to-end and expensive; no auto-retry
    },
    {
      name: 'chromium',
      use: { browserName: 'chromium' },
    },
  ],
  // webServer: {
  //   command: 'cd .. && ./mvnw spring-boot:run',
  //   url: 'http://localhost:8080',
  //   reuseExistingServer: true,
  //   timeout: 60_000,
  // },
});
