# Testing UPF Scanner

## Quick start

Use Node.js 24 or newer. Run these commands from the project root.

```bash
npm ci
npm run e2e:install
npm test
npm run test:e2e
```

Run the install commands again when the lockfile changes. On Linux machines missing browser libraries, use `npm run e2e:install -- --with-deps`.

## Check real websites by hand

Run `npm run explore` to launch Chromium with this checkout loaded and the [manual checklist](../test/manual/test-runner.html) open. Each link opens a product in another tab. The checklist records your ticks until you reload or close it. To start with products already open, use one of these commands.

```bash
npm run explore -- all
npm run explore -- tesco sainsburys
npm run explore -- asda morrisons waitrose ocado
```

1. Check that a single badge appears under the product title and settles on the expected score.
2. Hover over it. Read the source, any indicators and the report link. When a barcode was found, check the badge links to the right Open Food Facts product.
3. Open UPF Scanner from the Extensions menu. Compare the product and score, then pause and resume scanning.
4. Follow a recommendation, go back, and try opening a product from search results. Check for stale, missing or duplicated badges.

Quit the test browser when finished. Relaunch after editing the extension to load the new files. Each launch uses a temporary profile, so your normal Chrome cookies, cache and extension settings stay separate.

## Automated browser checks

| Command | Purpose |
| --- | --- |
| `npm run test:e2e` | Run the unpacked extension against small HTML examples for all six supermarkets. Network access is disabled and Playwright supplies the example pages and API responses. |
| `npm run test:e2e -- --headed` | Watch the offline checks run. |
| `npm run test:live` | Visit one public product per supermarket in a visible browser. This needs a desktop and internet access. |
| `npm run test:live -- --grep waitrose` | Limit the live run to one supermarket. Use the lowercase names from the examples above. |
| `npm run test:report` | Open the most recent browser report. Select a live test to inspect screenshots before hover and at the end of the test. |

CI runs lint, Jest and the offline suite. The browser tests load the manifest, content scripts, styles and service worker from this checkout. Offline cases exercise barcode lookup, ingredient analysis, local fallback, navigation without a page reload, HTTP errors and the real toolbar popup. The live suite checks the expected product heading, a single scored badge, the visible tooltip, report link and toolbar score. It declines optional cookies when it recognises the prompt. It never submits a report or adds anything to a basket.

### Investigating failures

- Run `npm run test:report` before another browser run replaces the local report. Look at the last screenshot and the failed assertion. Screenshots stay under the ignored `playwright-report/` and `test-results/` folders.
- A blocked request, cookie dialog or unavailable product can prevent verification. Open the same store with `npm run explore -- tesco` (substitute the store name). A live site may block automated browsers. Never count an error page as a successful check.
- If the product is visible but the badge is missing, compare the URL, heading and ingredient markup against the adapter in `content/sites/`. Reproduce changed markup in `test/e2e/offline.spec.js` before updating the adapter.
- If a product changes or disappears, update its URL, sample label, heading pattern and verified score in [sites.js](../test/e2e/sites.js). The checklist and live tests share that list. If the product ID appears in an offline API fixture, update that too.
- For independent checks of the public barcode service, run `npm run test:connectivity`.

---

## Loading the extension in your own Chrome profile

### Prerequisites

**Software:**
- Google Chrome (latest stable version)
- Chrome DevTools (built-in)
- Text editor (VS Code recommended)

**Extension Setup:**
1. Open Chrome
2. Navigate to `chrome://extensions/`
3. Enable "Developer mode" (toggle in top-right)
4. Click "Load unpacked"
5. Select the `upf-scanner` project folder
6. Extension should appear in list (no errors)

**Verify Setup:**
- Extension icon appears in Chrome toolbar
- No errors in extension details (`chrome://extensions/`)
- Click the extension icon to open the popup

---

## Testing Tools

### 1. Jest Unit Tests (`npm test`)

**Purpose:** Test logic code in `lib/` without a browser. Instant feedback (~0.5s).

**Test files:**
- `test/unit/ingredient-parser.test.js` — unit tests for `lib/ingredient-parser.js`
- `test/unit/nova-classifier.test.js` — unit tests for `lib/nova-classifier.js`
- `test/unit/nova-indicators.test.js` — unit tests for `lib/nova-indicators.js`
- `test/unit/openfoodfacts.test.js` — unit tests for `lib/openfoodfacts.js`
- `test/unit/base-adapter.test.js` — unit tests for `content/sites/base-adapter.js`
- `test/unit/registry.test.js` — unit tests for `content/sites/registry.js`
- `test/unit/sainsburys-adapter.test.js` — unit tests for Sainsbury's adapter
- `test/unit/asda-adapter.test.js` — unit tests for ASDA adapter
- `test/unit/morrisons-adapter.test.js` — unit tests for Morrisons adapter
- `test/unit/waitrose-adapter.test.js` — unit tests for Waitrose adapter
- `test/unit/ocado-adapter.test.js` — unit tests for Ocado adapter
- `test/connectivity/openfoodfacts-connectivity.test.js` — live connectivity tests (requires network)

**Commands:**
```bash
npm test                   # Run once
npm run test:watch         # Re-run on every file save
npm run test:verbose       # Show every individual test name
npm run test:coverage      # Run with per-file coverage report
```

**When to use:**
For any code in `lib/` that has no DOM or browser dependencies, write a Jest test in `test/unit/*.test.js` and run `npm test` as the primary verification step. Jest is the authoritative test for parser logic — if it passes here, the logic is correct.

---

### 2. Chrome DevTools Console

**Purpose:** View logs, debug JavaScript, inspect DOM

**How to Open:**
- Right-click on page → "Inspect"
- Or press `F12` (Windows/Linux) or `Cmd+Opt+I` (Mac)
- Switch to "Console" tab

**What to Look For:**
- `[Extension]` prefixed logs from our code
- Errors (red text) - must fix before proceeding
- Warnings (yellow text) - investigate
- Our debug logs (product detection, classification, etc.)

**Example Logs:**
```
[Extension] Loaded on tesco.com
[Detection] Found 24 products on page
[API] Checking cache for barcode 5000168123456
[API] Cache miss, querying OpenFoodFacts
[Classification] NOVA 4 - Ultra-processed (E621, modified starch)
[Badge] Displayed NOVA 4 badge
```

---

### 3. Chrome Network Tab

**Purpose:** Monitor API calls, check rate limiting, verify caching

**How to Open:**
- DevTools → "Network" tab
- Reload page to see all requests

**What to Look For:**
- API requests to `openfoodfacts.org`
- Status codes (200 OK, 404 Not Found, etc.)
- Number of requests (should be minimal if caching works)
- Response payloads (check NOVA data)

**Example Check:**
- Load Tesco page with 20 products
- First load: Should see ~20 API requests (or fewer if some cached)
- Reload page: Should see 0 API requests (all cached)

---

### 4. Chrome Storage Viewer

**Purpose:** Inspect cached data

**How to Open:**
- DevTools → "Application" tab
- Left sidebar → "Storage" → "Local Storage" → "chrome-extension://[ID]"
- Or use Console: `chrome.storage.local.get(null, console.log)`

**What to Look For:**
- Cached products (keys like `openfoodfacts_5000168123456`)
- TTL timestamps (verify expiry logic)
- Cache size (shouldn't exceed limits)

---

### 5. Standalone browser examples

Open [badge-display.html](../test/manual/badge-display.html) for individual badge states or [test-integration.html](../test/manual/test-integration.html) to exercise the Tesco adapter and classifier on an inline example. Both pages work directly from disk. Use the Playwright commands above to exercise extension permissions, messages and the service worker.

## Manual Testing Procedures

### How to Find Product Barcodes on Tesco

1. Open product detail page
2. Right-click → "Inspect"
3. Search HTML for "GTIN" or "EAN" or "barcode"
4. Often in `<meta>` tags or data attributes
5. Example: `<meta property="product:ean" content="5000168123456">`

### How to Check Console Logs

1. Open DevTools (F12)
2. Go to "Console" tab
3. Filter by "[Extension]" or other prefixes
4. Look for errors (red), warnings (yellow), info (blue)

### How to Check Network Requests

1. Open DevTools → "Network" tab
2. Reload page
3. Filter by "openfoodfacts" to see API requests
4. Click on request to see details (headers, response)

---

## Debugging Tips

### Common Issues & Solutions

**Issue:** Extension not loading
- **Check:** Errors in `chrome://extensions`
- **Fix:** Look at error message, fix syntax errors

**Issue:** Content script not injecting
- **Check:** Manifest has correct `matches` pattern
- **Fix:** Ensure `"matches": ["https://www.tesco.com/*"]`

**Issue:** Product detection not working
- **Check:** Console for "[Detection]" logs
- **Fix:** Verify CSS selectors match Tesco's HTML structure

**Issue:** Ingredients not extracting
- **Check:** Inspect Tesco page, find ingredients section
- **Fix:** Update selectors in `content/sites/tesco.js`

**Issue:** API requests failing
- **Check:** Network tab for 404, 500 errors
- **Fix:** Verify barcode format, check User-Agent header

**Issue:** Badges not appearing
- **Check:** Console for errors during badge injection
- **Fix:** Verify badge creation logic, check CSS

### Debug Logging Template

```javascript
// Add generous logging during development
console.log('[Detection] Found products:', productElements.length);
console.log('[Product]', product.name, product.barcode);
console.log('[Ingredients]', ingredients);
console.log('[Classification]', result.score, result.reason);
console.log('[Badge] Injected for', product.name);
```

---

*End of TESTING.md*
