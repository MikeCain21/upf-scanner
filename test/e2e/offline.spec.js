const { test, expect, checkBadge } = require('./extension');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const sites = require('./sites');
const manifest = require('../../manifest.json');
const manual = pathToFileURL(path.resolve(__dirname, '../manual') + path.sep);

// Minimal site-specific markup. Keep these independent of the adapter selectors.
const fixtures = {
  tesco: {
    html: `<h1 data-auto="pdp-product-title">Cheese crisps</h1>
      <div id="accordion-panel-ingredients-panel"><h3>Ingredients</h3>
        <div>Maize, Salt, Flavour Enhancer (E621)</div></div>`,
    score: 4,
    reason: 'E621',
  },
  sainsburys: {
    html: `<h1 data-testid="product-title">Baked beans</h1>
      <section class="ds-c-accordion-item">
        <h2 class="ds-c-accordion-item__label--text">Ingredients</h2>
        <div class="ds-c-accordion-item__content">Beans, Water, Salt</div>
      </section>`,
    score: 3,
    reason: 'added culinary ingredients',
  },
  asda: {
    html: `<h1 data-testid="txt-pdp-product-name">Coca-Cola</h1>
      <script id="mobify-data" type="application/json">
        {"__PRELOADED_STATE__":{"pageProps":{"pageData":{"initialProduct":{"c_EAN_GTIN":"5449000601971"}}}}}
      </script>`,
    score: 4,
    reason: 'barcode 5449000601971',
  },
  morrisons: {
    html: `<h1>Mature Cheddar</h1>
      <div data-test="bop-view"><h2>Ingredients</h2><p>Cheddar Cheese (Milk)</p></div>`,
    score: 3,
    reason: 'processing markers',
  },
  waitrose: {
    html: `<h1 id="productName">Sunflower oil</h1>
      <script id="__NEXT_DATA__" type="application/json">
        {"props":{"pageProps":{"product":{"contents":{"ingredients":"Sunflower Oil"}}}}}
      </script>`,
    score: 2,
    reason: 'culinary ingredient',
  },
  ocado: {
    html: '<h1>Instant noodles</h1>',
    score: 4,
    reason: 'OpenFoodFacts ingredient analysis',
  },
};

test.beforeEach(async ({ context }) => {
  // Route both page and extension service-worker traffic. Never fall through to the network.
  await context.setOffline(true);
  await context.route(/^https?:/, (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.href === 'https://world.openfoodfacts.org/api/v2/product/5449000601971.json') {
      return route.fulfill({ json: { status: 1, product: { nova_group: 4 } } });
    }
    if (
      url.origin === 'https://www.ocado.com' &&
      url.pathname === '/api/webproductpagews/v5/products/bop' &&
      url.searchParams.get('retailerProductId') ===
        new URL(sites.ocado.url).pathname.split('/').pop()
    ) {
      const fields = [{ title: 'ingredients', content: 'Wheat Flour, Water, E621' }];
      return route.fulfill({ json: { bopData: { fields } } });
    }
    if (
      url.href === 'https://world.openfoodfacts.org/api/v3/product/test' &&
      request.method() === 'PATCH' &&
      request.postDataJSON().product.ingredients_text_en === 'Wheat Flour, Water, E621'
    ) {
      return route.fulfill({ json: { status: 'success', product: { nova_group: 4 } } });
    }
    // Simulate API failure for the local classifier cases.
    return route.abort();
  });
});

/** Serve just this document at the retailer origin to exercise manifest injection. */
async function showPage(page, url, html, status = 200) {
  await page.route(url, (route) =>
    route.fulfill({
      status,
      contentType: 'text/html',
      body: `<!doctype html><style>body {margin: 240px 10%;font: 16px system-ui}</style>${html}`,
    })
  );
  await page.goto(url);
}

test('the manual checklist covers every manifest supermarket', async ({ page }) => {
  const origins = manifest.content_scripts.flatMap((script) => script.matches);
  expect(
    Object.values(sites)
      .map((site) => new URL(site.url).origin + '/*')
      .sort()
  ).toEqual(origins.sort());
  expect(Object.keys(fixtures).sort()).toEqual(Object.keys(sites).sort());
  await page.goto(new URL('test-runner.html', manual).href);
  await expect(page.getByRole('link')).toHaveCount(origins.length);
  await page.getByRole('checkbox', { name: 'Tesco Badge' }).check();
  await expect(page.locator('output')).toHaveText(`1 of ${origins.length * 4} checked`);
});

test('the standalone badge and Tesco examples still work', async ({ page }) => {
  await page.goto(new URL('badge-display.html', manual).href);
  await expect(page.locator('#test-results .pass')).toBeVisible();
  await page.goto(new URL('test-integration.html', manual).href);
  await expect(page.locator('#summary')).toHaveClass('all-pass');
});

for (const [id, { html, score, reason }] of Object.entries(fixtures)) {
  test(`${id} renders the expected badge and details`, async ({ page, worker }) => {
    await showPage(page, sites[id].url, html);
    await checkBadge(page, worker, score);
    await expect(page.locator('#nova-tooltip')).toContainText(reason);
    if (id === 'asda') {
      await expect(page.locator('.nova-badge-link')).toHaveAttribute(
        'href',
        'https://world.openfoodfacts.org/product/5449000601971'
      );
    }
  });
}

test('tesco navigation from a listing updates a reused product heading', async ({
  page,
  worker,
}) => {
  await showPage(page, 'https://www.tesco.com/', '<h1>Groceries</h1>');
  await expect(page.locator('.nova-badge')).toHaveCount(0);
  await page.evaluate((html) => {
    history.pushState({}, '', '/groceries/en-GB/products/254682406');
    document.body.innerHTML = html;
  }, fixtures.tesco.html);
  await checkBadge(page, worker, 4);
  await page.evaluate(() => {
    history.pushState({}, '', '/groceries/en-GB/products/302328940');
    document.querySelector('#accordion-panel-ingredients-panel').remove();
    document.querySelector('h1').firstChild.data = 'Fresh bananas';
  });
  await checkBadge(page, worker, 1);
  await expect(page.locator('#nova-tooltip')).toContainText('No ingredients detected');
});

test('morrisons does not classify an HTTP error heading', async ({ page, worker }) => {
  await showPage(page, sites.morrisons.url, '<h1>403 ERROR</h1>', 403);
  // Wait through the async settings read and observer startup before a negative assertion.
  await worker.evaluate(() => chrome.storage.local.get('extensionEnabled'));
  await page.waitForTimeout(500);
  await expect(page.locator('.nova-badge')).toHaveCount(0);
});

test('the popup resumes a paused product and shows its score', async ({
  page,
  worker,
  context,
}) => {
  await worker.evaluate(() => chrome.storage.local.set({ extensionEnabled: false }));
  // Playwright does not expose the toolbar popup as a Page. A same-extension tab
  // can read its live document while the product tab stays active.
  const helper = await context.newPage();
  await helper.goto(new URL('/manifest.json', worker.url()).href);
  await page.bringToFront();
  await showPage(page, sites.asda.url, fixtures.asda.html);
  await worker.evaluate(() => chrome.action.openPopup());
  await expect
    .poll(() =>
      helper.evaluate(() => {
        const [popup] = chrome.extension.getViews({ type: 'popup' });
        return popup?.document.querySelector('#enableToggle')?.checked;
      })
    )
    .toBe(false);
  await expect(page.locator('.nova-badge')).toHaveCount(0);
  const toggle = () =>
    helper.evaluate(() => {
      const [popup] = chrome.extension.getViews({ type: 'popup' });
      popup.document.querySelector('#enableToggle').click();
    });
  await toggle();
  await expect(page.locator('h1 .nova-badge')).toHaveText('NOVA 4');
  await expect
    .poll(() =>
      helper.evaluate(() => {
        const [popup] = chrome.extension.getViews({ type: 'popup' });
        return ['#nova-box', '#product-name'].map(
          (selector) => popup.document.querySelector(selector).innerText
        );
      })
    )
    .toEqual(['4', 'Coca-Cola']);
  await toggle();
  await expect(page.locator('.nova-badge')).toHaveCount(0);
  await helper.close();
});
