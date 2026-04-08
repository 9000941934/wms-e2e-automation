import { Page, ConsoleMessage } from '@playwright/test';

/**
 * Represents a captured console error with metadata
 */
export interface ConsoleError {
  message: string;
  type: string;
  timestamp: number;
  location?: string;
}

/**
 * Tracks and filters browser console errors during test execution.
 * 
 * Filters out acceptable errors (e.g., /cookie/create failures from Apollo authentication)
 * and provides critical errors for test assertions.
 * 
 * Usage:
 * ```typescript
 * const errorTracker = new ConsoleErrorTracker(page);
 * // ... perform test actions
 * const criticalErrors = errorTracker.getCriticalErrors();
 * expect(criticalErrors).toHaveLength(0);
 * ```
 */
export class ConsoleErrorTracker {
  private errors: ConsoleError[] = [];
  private startTime: number;
  
  constructor(private page: Page) {
    this.startTime = Date.now();
    this.attachListener();
  }
  
  /**
   * Attaches console listener to capture error messages
   */
  private attachListener(): void {
    this.page.on('console', (msg: ConsoleMessage) => {
      if (msg.type() === 'error') {
        this.errors.push({
          message: msg.text(),
          type: msg.type(),
          timestamp: Date.now(),
          location: msg.location().url,
        });
      }
    });
  }
  
  /**
   * Get all errors excluding acceptable patterns (e.g., cookie/create failures).
   * Only returns errors captured after tracker initialization.
   * 
   * @returns Array of critical console errors
   */
  getCriticalErrors(): ConsoleError[] {
    return this.errors.filter(error => 
      !this.isAcceptableError(error) && 
      error.timestamp >= this.startTime
    );
  }
  
  /**
   * Check if error matches acceptable error patterns.
   * 
   * Acceptable patterns:
   * - /cookie/create - XMLHttpRequest failures from Apollo authentication (known issue)
   * - /apolloMenu/token - Related to cookie seeding process
   * 
   * @param error - Console error to check
   * @returns true if error matches an acceptable pattern
   */
  private isAcceptableError(error: ConsoleError): boolean {
    const acceptablePatterns = [
      /cookie\/create/i,
      /apolloMenu\/token/i,
    ];
    return acceptablePatterns.some(pattern => pattern.test(error.message));
  }
  
  /**
   * Reset tracker for new test section.
   * Clears all captured errors and resets start time.
   */
  reset(): void {
    this.errors = [];
    this.startTime = Date.now();
  }
  
  /**
   * Get all errors captured since tracker initialization (including acceptable ones).
   * Useful for debugging and investigating error patterns.
   * 
   * @returns Array of all console errors
   */
  getAllErrors(): ConsoleError[] {
    return this.errors.filter(error => error.timestamp >= this.startTime);
  }
}
