import { type Page } from '@playwright/test';
import { BasePage } from '@pages/base.page';

export class WmsLoginPage extends BasePage {
  private readonly usernameInput = this.page.getByRole('textbox', { name: 'Username' });
  private readonly passwordInput = this.page.getByRole('textbox', { name: 'Password' });
  private readonly submitButton = this.page.getByRole('button', { name: 'Submit' });

  constructor(page: Page) {
    super(page);
  }

  /**
   * Navigates to the WMS login URL and waits for the page to reach
   * DOMContentLoaded. The URL is an absolute path to the external WMS host —
   * it is not derived from Playwright's baseURL.
   */
  async navigate(loginUrl: string): Promise<void> {
    await this.page.goto(loginUrl);
    await this.waitForPageLoad();
  }

  /**
   * Fills the login form and submits it, then waits for the post-login page
   * to settle to networkidle. Credentials are passed by the caller — this
   * page object holds no knowledge of usernames, passwords, or environments.
   */
  async login(username: string, password: string): Promise<void> {
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Primary API for the auth fixture. Navigates to the login URL then
   * completes the login flow in a single call.
   */
  async navigateAndLogin(loginUrl: string, username: string, password: string): Promise<void> {
    await this.navigate(loginUrl);
    await this.login(username, password);
  }
}
