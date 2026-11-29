import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser', timeout: 180000, workers: 1, retries: 0,
  use: { baseURL: 'http://localhost:3000', channel: 'chrome', headless: true, actionTimeout: 15000, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'npm.cmd run dev', url: 'http://localhost:3000', reuseExistingServer: true },
});
