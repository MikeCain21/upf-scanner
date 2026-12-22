const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { launchScanner } = require('./extension');
const sites = require('./sites');

/** Open a manual checklist and optionally go straight to one or more live products. */
async function explore(args) {
  const ids = args.includes('all') ? Object.keys(sites) : [...new Set(args)];
  for (const id of args) {
    if (id !== 'all' && !Object.hasOwn(sites, id)) {
      throw new Error(`Unknown site "${id}". Choose all or ${Object.keys(sites).join(', ')}.`);
    }
  }

  const { context, worker } = await launchScanner();
  try {
    const version = await worker.evaluate(() => chrome.runtime.getManifest().version);
    const checklist = context.pages()[0];
    const url = pathToFileURL(path.resolve(__dirname, '../manual/test-runner.html'));
    await checklist.goto(url.href);
    console.log(`UPF Scanner ${version} loaded from this checkout. Close the browser to finish.`);
    for (const id of ids) {
      const page = await context.newPage();
      await page.goto(sites[id].url, { waitUntil: 'commit' }).catch((error) => {
        console.warn(`${sites[id].name}: ${error.message}`);
      });
    }
    await context.waitForEvent('close', { timeout: 0 });
  } finally {
    await context.close();
  }
}

explore(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
