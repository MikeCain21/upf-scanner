const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './test/e2e',
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { screenshot: 'on', actionTimeout: 5000 },
  projects: [
    { name: 'offline', testMatch: 'offline.spec.js', timeout: 20000 },
    { name: 'live', testMatch: 'live.spec.js', timeout: 60000, use: { headless: false } },
  ],
});
