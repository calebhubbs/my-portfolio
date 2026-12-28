const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({
  testDir: './tests',
  testMatch: /.*\.spec\.js$/,
  workers: 1,
  outputDir: 'node_modules/.cache/playwright-results',
  timeout: 40000,
  use: {
    baseURL: 'http://127.0.0.1:4201',
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ['--enable-unsafe-swiftshader'],
    },
  },
  webServer: {
    command: 'node scripts/serve.mjs',
    env: { PORT: '4201' },
    url: 'http://127.0.0.1:4201',
  },
});
