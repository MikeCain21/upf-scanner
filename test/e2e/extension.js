const path = require('node:path');
const { test: base, expect, chromium } = require('@playwright/test');

const root = path.resolve(__dirname, '../..');
const extensionArgs = [`--disable-extensions-except=${root}`, `--load-extension=${root}`];

/** Load the checkout in a temporary, non-incognito profile. */
async function launchScanner({ headless = false, viewport = null } = {}) {
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless,
    args: extensionArgs,
    viewport,
  });
  const isScanner = (w) => w.url().endsWith('/background/service-worker.js');
  try {
    const worker =
      context.serviceWorkers().find(isScanner) ??
      (await context.waitForEvent('serviceworker', { predicate: isScanner, timeout: 10000 }));
    return { context, worker };
  } catch (error) {
    await context.close();
    throw new Error('UPF Scanner failed to start. Check manifest.json and the service worker.', {
      cause: error,
    });
  }
}

const test = base.extend({
  scanner: async ({ headless }, use) => {
    const scanner = await launchScanner({ headless, viewport: { width: 1440, height: 960 } });
    try {
      await use(scanner);
    } finally {
      await scanner.context.close();
    }
  },
  context: async ({ scanner }, use) => use(scanner.context),
  worker: async ({ scanner }, use) => use(scanner.worker),
  page: async ({ context }, use) => {
    await use(context.pages()[0]);
  },
});

/** Check the badge, its actual hover target and the toolbar for the active tab. */
async function checkBadge(page, worker, score) {
  const badge = page.locator('h1 .nova-badge');
  await expect(badge).toHaveText(`NOVA ${score}`);
  await expect(page.locator('.nova-badge')).toHaveCount(1);
  await expect(badge).toBeVisible();
  await expect(badge).toHaveCSS('display', 'block');
  await expect(badge).toHaveClass(new RegExp(`\\bnova-badge-${score}\\b`));
  await badge.hover();
  const tooltip = page.locator('#nova-tooltip');
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toBeInViewport({ ratio: 1 });
  await expect(tooltip).toContainText(`NOVA ${score}`);
  await expect(tooltip.getByRole('link', { name: 'Report incorrect score' })).toBeVisible();
  await expect
    .poll(() =>
      worker.evaluate(async () => {
        const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        return chrome.action.getBadgeText({ tabId: tab.id });
      })
    )
    .toBe(String(score));
}

module.exports = { test, expect, checkBadge, launchScanner };
