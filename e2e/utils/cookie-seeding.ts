import { BrowserContext, Page, APIResponse } from '@playwright/test';

export type CookieSeederOptions = {
  /** Log level: 'silent' | 'info' | 'debug'. Default: 'info' */
  logLevel?: 'silent' | 'info' | 'debug';
  /** Dump request/response headers with sensitive fields redacted. Default: false */
  debugHeaders?: boolean;
  /** Navigation timeout per cookie URL (ms). Default: 8000 */
  perUrlTimeoutMs?: number;
  /** Wait for networkidle after goto (ms). Default: 2000 */
  postGotoIdleMs?: number;
  /** If true, visit each unique origin after seeding to surface cookies. Default: true */
  probeOriginsAfterSeeding?: boolean;
  /** Name of the cookie to assert existence (optional) */
  expectedCookieName?: string;
};

type AppEntry = {
  appHostName: string;       // e.g., 'lnoasxsprw0002:8080'
  appContextRoot: string;    // e.g., 'proteus'
};

type TokenPayload = {
  token: { tokenValue: string; applications: AppEntry[] }[];
};

function ts() {
  return new Date().toISOString();
}
function redactUrl(u: string): string {
  return u.replace(/(authToken=)[^&]+/i, '$1***REDACTED***');
}
function redactHeaders(h?: Record<string, string>) {
  if (!h) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(h)) {
    const lk = k.toLowerCase();
    out[k] =
      lk === 'authorization' || lk === 'cookie' || lk === 'set-cookie' || lk.includes('token')
        ? '[REDACTED]'
        : v;
  }
  return out;
}
function logFactory(level: CookieSeederOptions['logLevel']) {
  const allowInfo = level !== 'silent';
  const allowDebug = level === 'debug';
  return {
    info: (...args: any[]) => allowInfo && console.log('[cookieSeeder]', ...args),
    debug: (...args: any[]) => allowDebug && console.debug('[cookieSeeder][debug]', ...args),
    warn: (...args: any[]) => allowInfo && console.warn('[cookieSeeder][warn]', ...args),
    error: (...args: any[]) => console.error('[cookieSeeder][error]', ...args),
  };
}

/**
 * Calls the Apollo token endpoint and produces a list of absolute cookie URLs:
 *   http(s)://{host}/{contextRoot}/cookie/create?authToken=...
 */
export async function getCookieUrlsFromApolloToken(
  page: Page,
  tokenEndpointPath: string,
  opts: CookieSeederOptions = {}
): Promise<{ urls: string[]; tokenEndpoint: string; applications: AppEntry[] }> {
  const {
    logLevel = 'info',
    debugHeaders = false,
  } = opts;
  const log = logFactory(logLevel);
  const t0 = Date.now();

  // Resolve the token endpoint relative to current page
  const tokenEndpoint = new URL(tokenEndpointPath, page.url()).toString();

  log.info('────────────────────────────────────────────────────────');
  log.info(`Token fetch START @ ${ts()}`);
  log.info(`Token endpoint: ${tokenEndpoint}`);

  const resp = await page.context().request.get(tokenEndpoint);
  const t1 = Date.now();

  log.info(`Token fetch END   @ ${ts()} (elapsed: ${t1 - t0}ms) status=${resp.status()}`);

  if (debugHeaders) {
    try {
      // @ts-ignore internal API types differ; we do best-effort
      const headers = (resp.headers && resp.headers()) || {};
      log.debug('Token response headers:', redactHeaders(headers));
    } catch { /* ignore */ }
  }

  if (!resp.ok()) {
    const body = await safeText(resp);
    log.error('Token endpoint failed. Body (truncated):', body.slice(0, 500));
    throw new Error(`Failed token endpoint: ${tokenEndpoint} (status ${resp.status()})`);
  }

  const json = await safeJson(resp);
  const parsed: TokenPayload = typeof json === 'string' ? JSON.parse(json) : json;

  const tokenValue = parsed?.token?.[0]?.tokenValue;
  const applications = parsed?.token?.[0]?.applications || [];

  if (!tokenValue) {
    log.error('tokenValue not found in token payload. Payload keys:', Object.keys(parsed || {}));
    throw new Error('tokenValue missing in /apolloMenu/token response');
  }
  if (!applications.length) {
    log.warn('No applications returned from token endpoint.');
  }

  // Filter applications if allowedApps is specified in opts
  const allowedApps = (opts as any).allowedApps as string[] | undefined;
  log.info(`[DEBUG] allowedApps from opts: ${allowedApps ? JSON.stringify(allowedApps) : 'undefined'}`);
  const filteredApps = allowedApps
    ? applications.filter(app => {
        const contextRoot = app.appContextRoot?.toLowerCase();
        return allowedApps.some(allowed => contextRoot?.includes(allowed.toLowerCase()));
      })
    : applications;

  log.info(`[DEBUG] Applications before filter: ${applications.length}, after filter: ${filteredApps.length}`);
  if (allowedApps && filteredApps.length < applications.length) {
    log.info(`Filtered ${applications.length} apps to ${filteredApps.length} based on allowedApps: ${allowedApps.join(', ')}`);
  }

  const encoded = encodeURIComponent(tokenValue);
  const urls: string[] = [];

  // Build cookie URLs from filtered applications
  for (const app of filteredApps) {
    const host = app.appHostName;
    const ctx = '/' + (app.appContextRoot || '').replace(/^\/+/, '');
    
    // Skip invalid placeholders
    if (!host || host === 'HOST:PORT' || !ctx || ctx === '/null' || ctx === '/') {
      log.warn(`Skipping invalid app: ${host}${ctx}`);
      continue;
    }
    
    const origin = `${new URL(page.url()).protocol}//${host}`;
    const cookieUrl = `${origin}${ctx}/cookie/create?authToken=${encoded}`;
    urls.push(cookieUrl);
  }

  log.info(`Discovered ${applications.length} applications.`);
  if (applications.length) {
    const preview = applications.slice(0, 5).map(a => `${a.appHostName}/${a.appContextRoot}`);
    log.info('Applications (first 5):', preview, applications.length > 5 ? '...' : '');
  }
  log.info(`Built ${urls.length} cookie URLs.`);
  urls.slice(0, 5).forEach((u, i) => log.info(`  [${i + 1}] ${redactUrl(u)}`));
  if (urls.length > 5) log.info(`  ... and ${urls.length - 5} more`);
  log.info('────────────────────────────────────────────────────────');

  return { urls, tokenEndpoint, applications };
}

/**
 * Opens each cookie URL in a new tab (document navigation).
 * This is the most reliable way to allow Set-Cookie on that origin.
 */
export async function openCookieUrls(
  context: BrowserContext,
  urls: string[],
  opts: CookieSeederOptions = {}
): Promise<{ opened: string[]; failures: { url: string; error: string }[] }> {
  const {
    logLevel = 'info',
    perUrlTimeoutMs = 8000,
    postGotoIdleMs = 2000,
  } = opts;
  const log = logFactory(logLevel);

  log.info('Open cookie URLs START @', ts(), `| total=${urls.length}`);
  const opened: string[] = [];
  const failures: { url: string; error: string }[] = [];

  for (const url of urls) {
    const t0 = Date.now();
    const red = redactUrl(url);
    const p = await context.newPage();
    try {
      log.info(`→ Opening: ${red}`);
      await p.goto(url, { waitUntil: 'domcontentloaded', timeout: perUrlTimeoutMs });
      await p.waitForLoadState('networkidle', { timeout: postGotoIdleMs }).catch(() => {});
      const t1 = Date.now();
      log.info(`  ✓ Opened (${t1 - t0}ms): ${red}`);
      opened.push(url);
    } catch (e: any) {
      const t1 = Date.now();
      const msg = e?.message || String(e);
      log.error(`  ✗ Failed (${t1 - t0}ms): ${red}`);
      failures.push({ url, error: msg });
    } finally {
      await p.close();
    }
  }

  log.info('Open cookie URLs END   @', ts(), `| opened=${opened.length} failures=${failures.length}`);
  return { opened, failures };
}

/**
 * High-level helper: fetch token → build cookie URLs → open them → verify cookies.
 */
export async function seedCookiesForAllApps(
  page: Page,
  tokenEndpointPath: string,
  opts: CookieSeederOptions = {}
): Promise<{
  urls: string[];
  opened: string[];
  failures: { url: string; error: string }[];
  cookiesSnapshot: { name: string; domain: string; path: string; secure?: boolean; sameSite?: string }[];
  expectedCookiePresent: boolean;
}> {
  const {
    logLevel = 'info',
    debugHeaders = false,
    probeOriginsAfterSeeding = true,
    expectedCookieName,
  } = opts;
  const log = logFactory(logLevel);
  const t0 = Date.now();

  log.info('════════════════════════════════════════════════════════');
  log.info(`Cookie seeding START @ ${ts()}`);

  // 1) Get cookie URLs
  const { urls, tokenEndpoint } = await getCookieUrlsFromApolloToken(page, tokenEndpointPath, opts);

  // 2) Open each in a new tab
  const { opened, failures } = await openCookieUrls(page.context(), urls, opts);

  // 3) Optionally probe each origin (some browsers surface domain cookies after a visit)
  if (probeOriginsAfterSeeding && opened.length) {
    const uniqOrigins = [...new Set(opened.map(u => new URL(u).origin))];
    const probe = await page.context().newPage();
    try {
      for (const origin of uniqOrigins) {
        log.info('Probing origin:', origin);
        await probe.goto(origin, { waitUntil: 'domcontentloaded', timeout: 8000 }).catch((e: unknown) => {
          const msg = e instanceof Error ? e.message : String(e);
          log.warn('Probe failed:', origin, msg);
        });
      }
    } finally {
      await probe.close();
    }
  }

  // 4) Snapshot cookies
  const cookies = await page.context().cookies();
  const snapshot = cookies.map((c: { name: string; domain: string; path: string; secure: boolean; sameSite: string }) => ({
    name: c.name,
    domain: c.domain,
    path: c.path,
    secure: c.secure,
    sameSite: c.sameSite,
  }));

  const expectedCookiePresent = expectedCookieName
    ? cookies.some((c: { name: string }) => c.name === expectedCookieName)
    : cookies.length > 0;

  const t1 = Date.now();
  log.info('Cookie seeding END   @', ts(), `elapsed=${t1 - t0}ms`);
  log.info('Summary:');
  log.info('  Token endpoint:', tokenEndpoint);
  log.info('  URLs built    :', urls.length);
  log.info('  Opened        :', opened.length);
  log.info('  Failures      :', failures.length);
  if (failures.length) {
    failures.slice(0, 5).forEach((f, i) => log.warn(`    [${i + 1}] ${redactUrl(f.url)} :: ${f.error}`));
    if (failures.length > 5) log.warn(`    ... and ${failures.length - 5} more`);
  }
  log.info('  Cookies (count):', cookies.length);
  log.info('  Expected cookie present:', expectedCookiePresent);
  if (expectedCookieName) {
    const matches = snapshot.filter((s: { name: string }) => s.name === expectedCookieName);
    if (matches.length) {
      log.info('  Matching cookie(s):', matches);
    } else {
      log.warn(`  Cookie "${expectedCookieName}" not found.`);
    }
  }
  log.info('════════════════════════════════════════════════════════');

  return { urls, opened, failures, cookiesSnapshot: snapshot, expectedCookiePresent };
}

/* ------------------------------ helpers ------------------------------ */

async function safeJson(resp: APIResponse): Promise<any> {
  try {
    return await resp.json();
  } catch {
    try {
      return JSON.parse(await resp.text());
    } catch {
      return {};
    }
  }
}
async function safeText(resp: APIResponse): Promise<string> {
  try {
    return await resp.text();
  } catch {
    return '';
  }
}