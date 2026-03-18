import { type Page } from '@playwright/test';

interface WaitOptions {
  timeout?: number;
}

interface PollOptions extends WaitOptions {
  interval?: number;
}

const DEFAULT_TIMEOUT = 10_000;
const DEFAULT_INTERVAL = 500;

export async function waitForHtmxSwap(
  page: Page,
  targetSelector: string,
  options?: WaitOptions
): Promise<void> {
  const timeout = options?.timeout ?? DEFAULT_TIMEOUT;
  await page.locator(targetSelector).waitFor({ state: 'attached', timeout });
  await page.waitForFunction(
    (selector: string) => {
      const el = document.querySelector(selector);
      return el && !el.classList.contains('htmx-request');
    },
    targetSelector,
    { timeout }
  );
}

export async function waitForTableRows(
  page: Page,
  tableSelector: string,
  minRows: number = 1,
  options?: WaitOptions
): Promise<void> {
  const timeout = options?.timeout ?? DEFAULT_TIMEOUT;
  await page.waitForFunction(
    ({ selector, min }: { selector: string; min: number }) => {
      const rows = document.querySelectorAll(`${selector} tbody tr`);
      return rows.length >= min;
    },
    { selector: tableSelector, min: minRows },
    { timeout }
  );
}

export async function pollUntil(
  fn: () => Promise<boolean>,
  options?: PollOptions
): Promise<void> {
  const timeout = options?.timeout ?? DEFAULT_TIMEOUT;
  const interval = options?.interval ?? DEFAULT_INTERVAL;
  const deadline = Date.now() + timeout;

  while (Date.now() < deadline) {
    if (await fn()) return;
    await new Promise((resolve) => setTimeout(resolve, interval));
  }

  throw new Error(`pollUntil timed out after ${timeout}ms`);
}
