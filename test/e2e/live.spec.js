const { test, expect, checkBadge } = require('./extension');
const sites = require('./sites');

for (const [id, { name, url, product, score }] of Object.entries(sites)) {
  test(`${id} | ${name} product and tooltip`, async ({ page, worker }) => {
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    expect(response.ok(), `${name} returned HTTP ${response.status()} at ${page.url()}`).toBe(true);
    // Error pages and bot challenges may have a heading and even a badge.
    const heading = page.locator('h1').filter({ hasText: product }).first();
    await expect(
      heading,
      `Expected a product at ${page.url()} (${await page.title()})`
    ).toBeVisible({ timeout: 12000 });
    // Resolve late cookie prompts before hovering. A click during the tooltip
    // assertions would move the pointer off the badge and hide the tooltip.
    const reject = page
      .getByRole('button', {
        name: /^(reject all|required only|decline advertising cookies)$/i,
      })
      .first();
    await reject.waitFor({ timeout: 5000 }).catch((error) => {
      if (error.name !== 'TimeoutError') throw error;
    });
    if (await reject.isVisible()) {
      await reject.click();
      await expect(reject).toBeHidden();
    }
    // Consent can trigger another full navigation after the first HTTP 200.
    const blocked = page.locator('h1').filter({ hasText: /access denied|blocked|403 error/i });
    const result = heading.locator('.nova-badge:not(.nova-badge-loading)');
    await expect(result.or(blocked).first()).toBeVisible({ timeout: 20000 });
    if (await blocked.count()) {
      throw new Error(`${name} blocked the product page: ${await blocked.first().innerText()}`);
    }
    await expect(result).toHaveText(`NOVA ${score}`);
    await test.info().attach('Product before hover', {
      body: await page.screenshot(),
      contentType: 'image/png',
    });
    await checkBadge(page, worker, score);
  });
}
