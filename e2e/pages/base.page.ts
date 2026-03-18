import { type Page } from '@playwright/test';

export abstract class BasePage {
  protected readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async goto(path: string): Promise<void> {
    await this.page.goto(path);
  }

  async waitForPageLoad(): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
  }

  async getPageTitle(): Promise<string> {
    return this.page.title();
  }

  async getHeading(): Promise<string> {
    return this.page.locator('h2').first().innerText();
  }

  async takeScreenshot(name: string): Promise<Buffer> {
    return this.page.screenshot({ path: `test-results/${name}.png` });
  }

  async navigateViaNav(linkText: string): Promise<void> {
    await this.page.locator('nav').getByRole('link', { name: linkText }).click();
    await this.waitForPageLoad();
  }
}
