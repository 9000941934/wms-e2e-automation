import { type Locator } from '@playwright/test';
import { BasePage } from '@pages/base.page';

export type DbVerifiedStatus = 'verified' | 'not-verified' | 'na';

export interface OrderResultRow {
  orderId: string;
  fulfillmentNbr: string;
  orderType: string;
  items: string;
  status: string;
  dbVerified: DbVerifiedStatus;
}

export class OrderResultsPage extends BasePage {
  private readonly resultsTable = this.page.locator('[data-testid="results-table"]');
  private readonly resultRows = this.page.locator('[data-testid="result-row"]');

  // Pagination controls — injected by JS after DOMContentLoaded when rows > 10
  readonly paginationControls: Locator = this.page.locator('[data-testid="pagination-controls"]');
  readonly pageIndicator: Locator = this.page.locator('[data-testid="page-indicator"]');

  async isResultsTableVisible(): Promise<boolean> {
    return this.resultsTable.isVisible();
  }

  async getResultCount(): Promise<number> {
    return this.resultRows.count();
  }

  async getOrderId(rowIndex: number = 0): Promise<string> {
    return this.resultRows.nth(rowIndex).locator('[data-testid="order-id"]').innerText();
  }

  async getAllOrderIds(): Promise<string[]> {
    return this.resultRows.locator('[data-testid="order-id"]').allInnerTexts();
  }

  /**
   * Returns the human-readable status label for a result row.
   *
   * The results page uses three mutually exclusive status badges keyed by
   * data-testid. status-error carries the error text as its inner content,
   * so we return that text verbatim rather than a fixed label.
   */
  async getStatusText(rowIndex: number = 0): Promise<string> {
    const row = this.resultRows.nth(rowIndex);
    if (await row.locator('[data-testid="status-published"]').isVisible()) {
      return 'Published';
    }
    if (await row.locator('[data-testid="status-generated"]').isVisible()) {
      return 'Generated';
    }
    if (await row.locator('[data-testid="status-error"]').isVisible()) {
      return row.locator('[data-testid="status-error"]').innerText();
    }
    return 'Unknown';
  }

  async getDbVerifiedStatus(rowIndex: number = 0): Promise<DbVerifiedStatus> {
    const row = this.resultRows.nth(rowIndex);
    if (await row.locator('[data-testid="db-verified"]').isVisible()) return 'verified';
    if (await row.locator('[data-testid="db-not-verified"]').isVisible()) return 'not-verified';
    return 'na';
  }

  /**
   * Returns the order type from the 4th column (0-indexed: col 3) of the row.
   * Column order: # | Order ID | Fulfillment # | Type | Items | Status | DB Verified | Actions
   */
  async getOrderType(rowIndex: number = 0): Promise<string> {
    return this.resultRows.nth(rowIndex).locator('td').nth(3).innerText();
  }

  /**
   * Returns the fulfillment number from the 3rd column (0-indexed: col 2).
   */
  async getFulfillmentNbr(rowIndex: number = 0): Promise<string> {
    return this.resultRows.nth(rowIndex).locator('td').nth(2).innerText();
  }

  /**
   * Reads all fields for a single result row into a typed object.
   * Prefer this over calling individual getters when you need multiple fields
   * from the same row — it avoids redundant DOM traversals.
   */
  async getResultRow(rowIndex: number): Promise<OrderResultRow> {
    return {
      orderId: await this.getOrderId(rowIndex),
      fulfillmentNbr: await this.getFulfillmentNbr(rowIndex),
      orderType: await this.getOrderType(rowIndex),
      items: await this.resultRows.nth(rowIndex).locator('td').nth(4).innerText(),
      status: await this.getStatusText(rowIndex),
      dbVerified: await this.getDbVerifiedStatus(rowIndex),
    };
  }

  /**
   * Returns the refresh-DB-status button scoped to the result row whose
   * Order ID cell contains the given orderId text. This prevents ambiguity
   * when multiple rows are present.
   */
  refreshDbStatusBtn(orderId: string): Locator {
    return this.page
      .locator('[data-testid="result-row"]', {
        has: this.page.locator('[data-testid="order-id"]', { hasText: orderId }),
      })
      .locator('[data-testid="refresh-db-status"]');
  }

  /**
   * Returns the db-status badge mark inside the #db-status-{orderId} cell.
   * The template uses th:id="'db-status-' + ${result.orderId()}", so we
   * scope to that cell and look for the mark child rendered by the fragment.
   */
  dbStatusBadge(orderId: string): Locator {
    return this.page.locator(`#db-status-${orderId}`).locator('mark');
  }

  /**
   * Intercepts the /api/orders/{id}/db-status response, clicks the refresh
   * button for the given order row, then waits for the response to complete.
   * The caller should assert badge state after this resolves.
   */
  async waitForDbStatusRefresh(orderId: string): Promise<void> {
    const responsePromise = this.page.waitForResponse(
      (resp) =>
        resp.url().includes('/api/orders/') &&
        resp.url().includes('/db-status') &&
        resp.status() === 200
    );
    await this.refreshDbStatusBtn(orderId).click();
    await responsePromise;
  }

  /**
   * Polls the DB status refresh button until the badge shows "verified" or
   * retries are exhausted. Each retry clicks the refresh button, waits for
   * the HTMX response, then checks the badge state.
   *
   * Use this in higher environments where WMS takes time to persist the order.
   * In LOCAL, the order ID is random and never in seed data — use
   * waitForDbStatusRefresh() directly and assert "not-verified" instead.
   *
   * @returns the final status after polling completes
   */
  async pollDbStatusUntilVerified(
    orderId: string,
    maxRetries: number = 10,
    intervalMs: number = 3000
  ): Promise<DbVerifiedStatus> {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      await this.waitForDbStatusRefresh(orderId);

      const badge = this.page.locator(`#db-status-${orderId} [data-testid="db-verified"]`);
      if (await badge.isVisible()) {
        return 'verified';
      }

      if (attempt < maxRetries) {
        await this.page.waitForTimeout(intervalMs);
      }
    }

    return this.getDbVerifiedStatus(
      await this.resultRows.locator('[data-testid="order-id"]').allInnerTexts()
        .then(ids => ids.indexOf(orderId))
    );
  }
}
