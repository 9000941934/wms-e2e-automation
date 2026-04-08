# Module: WMS Authentication & Cookie Seeding

> **Source**: Analysis of `cookieSeeding.ts` + Playwright recording of waving flow.
> **Last updated**: 2026-03-18

---

## The Problem

The WMS ecosystem consists of **multiple applications on different hosts**. Authentication cookies set during login on one host are invisible to the browser on other hosts.

| Application | Host | Port | Role |
|---|---|---|---|
| WMS Login (MSTWMWeb) | `lnoasxsapw0005` | 8080 | Authentication entry point |
| PROTEUS | `lnoasxsprw0003` | 8080 | Waving, Picking Dashboard |
| HandHeld | `lnoasxstlw0001` | 8280 | Mobile picking interface |

Without cookie seeding, navigating from the login page to PROTEUS results in an unauthenticated error or redirect back to login.

---

## The Solution: Apollo Token SSO Bridge

The cookie seeder (`cookieSeeding.ts`) bridges the cross-origin gap using an Apollo token-based SSO mechanism.

### How It Works

```
1. Login to WMS (lnoasxsapw0005:8080)
   └─ Browser has auth cookie for login host only

2. Fetch Apollo Token
   GET /apolloMenu/token (relative to login host)
   └─ Returns: { token: [{ tokenValue, applications: [{ appHostName, appContextRoot }] }] }

3. Build Cookie URLs
   For each application:
   └─ http://{appHostName}/{appContextRoot}/cookie/create?authToken={tokenValue}

4. Visit Each Cookie URL in a New Tab
   └─ Full document navigation forces browser to accept Set-Cookie headers
   └─ Tab is closed after cookies are set

5. Probe Unique Origins (optional, default: on)
   └─ Navigates to bare origin of each host to "wake up" domain-scoped cookies

6. Verify
   └─ Snapshots all cookies in the browser context
   └─ Checks for expected cookie name if provided
```

### Why Tabs Instead of API Requests?

Browser security policies (SameSite, third-party cookie restrictions) can block `Set-Cookie` headers from `page.request.get()` calls. A full document navigation in a new tab forces the browser to accept and store cookies for that origin. This is a deliberate and correct design choice.

---

## Correct Auth Sequence for WMS Tests

```
1. page.goto('http://lnoasxsapw0005:8080/MSTWMWeb/login/auth')  ← ABSOLUTE URL required
2. Fill username, fill password, click Submit
3. [Page is now authenticated on lnoasxsapw0005]
4. await seedCookiesForAllApps(page, '/apolloMenu/token', {
     logLevel: 'info',
     perUrlTimeoutMs: 15000,       // generous for corporate network
     postGotoIdleMs: 3000,
     probeOriginsAfterSeeding: true,
     expectedCookieName: 'JSESSIONID',  // verify actual cookie name
   })
5. page.goto('http://lnoasxsprw0003:8080/proteus/...')  ← Browser now has valid cookies
6. Proceed with waving/picking/packing/shipping flow
```

**Login MUST come before token fetch.** The `page.request.get()` call uses the page's existing cookies. If the page is not authenticated, the token endpoint returns 401 or invalid response.

---

## API Reference (`cookieSeeding.ts`)

### `getCookieUrlsFromApolloToken(page, tokenEndpointPath, opts?)`

Fetches the Apollo token and builds cookie URLs for all application hosts.

| Param | Type | Description |
|---|---|---|
| `page` | `Page` | Must be authenticated (post-login) |
| `tokenEndpointPath` | `string` | Relative path — resolves against `page.url()`. Likely `/apolloMenu/token` |
| `opts` | `CookieSeederOptions` | Optional config overrides |

**Returns**: `{ urls: string[], tokenEndpoint: string, applications: AppEntry[] }`

### `openCookieUrls(context, urls, opts?)`

Opens each cookie URL in a new tab to set cookies.

| Param | Type | Description |
|---|---|---|
| `context` | `BrowserContext` | The browser context to set cookies in |
| `urls` | `string[]` | Cookie URLs from `getCookieUrlsFromApolloToken` |
| `opts` | `CookieSeederOptions` | Optional config overrides |

**Returns**: `{ opened: string[], failures: { url: string, error: string }[] }`

### `seedCookiesForAllApps(page, tokenEndpointPath, opts?)` (primary API)

High-level orchestrator: token → cookie URLs → open tabs → probe origins → verify.

| Param | Type | Description |
|---|---|---|
| `page` | `Page` | Must be authenticated (post-login) |
| `tokenEndpointPath` | `string` | Likely `/apolloMenu/token` |
| `opts` | `CookieSeederOptions` | See options below |

**Returns**: `{ urls, opened, failures, cookiesSnapshot, expectedCookiePresent }`

### `CookieSeederOptions`

| Option | Default | Description |
|---|---|---|
| `logLevel` | `'info'` | `'silent'` \| `'info'` \| `'debug'` |
| `debugHeaders` | `false` | Dump request/response headers (redacted) |
| `perUrlTimeoutMs` | `8000` | Timeout per cookie URL navigation |
| `postGotoIdleMs` | `2000` | Wait for networkidle after each URL |
| `probeOriginsAfterSeeding` | `true` | Visit bare origins to surface domain cookies |
| `expectedCookieName` | — | Cookie name to assert existence |

---

## WMS Auth Fixture Design

### Requirements

1. **Separate browser context** for WMS (documented two-context pattern in `index.md`)
2. **Absolute URLs** — `baseURL` in Playwright config is `localhost:8080` (Order Integration), not WMS
3. **Full login + cookie seeding** encapsulated as fixture setup
4. **Expose authenticated page** that can navigate to any WMS application without re-auth

### Recommended Implementation

```typescript
// e2e/fixtures/wms-auth.fixture.ts
import { test as base, type BrowserContext, type Page } from '@playwright/test';
import { seedCookiesForAllApps } from '../../cookieSeeding';
import { getEnvironment } from '../config/environments';

export type WmsAuthFixtures = {
  wmsContext: BrowserContext;
  wmsPage: Page;
};

export const wmsAuthTest = base.extend<WmsAuthFixtures>({
  wmsContext: async ({ browser }, use) => {
    const context = await browser.newContext();
    await use(context);
    await context.close();
  },

  wmsPage: async ({ wmsContext }, use) => {
    const env = getEnvironment();
    const page = await wmsContext.newPage();

    // 1. Login
    await page.goto(env.wmsLoginUrl!);      // absolute URL
    await page.getByRole('textbox', { name: 'Username' }).fill(env.wmsUsername!);
    await page.getByRole('textbox', { name: 'Password' }).fill(env.wmsPassword!);
    await page.getByRole('button', { name: 'Submit' }).click();

    // 2. Seed cookies across all WMS hosts
    await seedCookiesForAllApps(page, '/apolloMenu/token', {
      perUrlTimeoutMs: 15000,
      postGotoIdleMs: 3000,
      expectedCookieName: 'JSESSIONID',
    });

    await use(page);
  },
});
```

### Fixture Composition

```typescript
// e2e/fixtures/index.ts
export const test = mergeTests(environmentTest, profileTest, orderTest, wmsAuthTest);
```

---

## Blockers for Implementation

| # | Blocker | Severity | Resolution |
|---|---------|----------|------------|
| 1 | `environments.ts` has `wmsUrl: null` for all envs | **Critical** | Add `wmsLoginUrl`, `proteusUrl`, `handheldUrl` per environment |
| 2 | Playwright timeout is 30s — cookie seeding can take 30-50s | **High** | Create WMS project in `playwright.config.ts` with 120s timeout |
| 3 | `baseURL: localhost:8080` — relative URLs go to wrong host | **High** | WMS fixture must use absolute URLs exclusively |
| 4 | Token endpoint path (`/apolloMenu/token`) is inferred, not verified | **Medium** | Verify against actual WMS environment |
| 5 | No retry on failed cookie URLs — transient failures cause silent auth failure | **Medium** | Consider 1 retry for failed URLs, or fail fast on critical hosts |

---

## Risks

### Host Mismatch (Critical)
The `appHostName` values from the Apollo token are the source of truth for cookie URLs. If they differ from what PROTEUS actually runs on (e.g., token returns `lnoasxsprw0002` but PROTEUS is on `lnoasxsprw0003`), cookies are set on the wrong domain and auth fails silently. **Verify token payload in real environment.**

### Cookie Scope
Cookies set by `/cookie/create` endpoints are scoped by the server's `Set-Cookie` headers (Domain, Path, SameSite). If the server sets `SameSite=Strict`, cross-origin navigations may not send cookies. If `Secure=true` but URLs are `http://`, cookies are silently rejected. **No way to diagnose from code — depends on server configuration.**

### Protocol Inheritance
Cookie URLs inherit protocol from `page.url()`. If login is `http://` but some app hosts require `https://`, cookie URLs will use the wrong protocol. Low risk for internal corporate networks.

---

## What Needs No Changes

`cookieSeeding.ts` itself is **well-designed and needs no code changes**. It correctly:
- Uses tab-based navigation for reliable cookie acceptance
- Handles protocol detection, URL construction, and origin probing
- Provides comprehensive logging with sensitive data redaction
- Returns diagnostic snapshots for debugging

All work is in the **fixture layer** — wiring the cookie seeder into the test lifecycle correctly.
