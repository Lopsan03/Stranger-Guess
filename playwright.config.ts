import { defineConfig } from '@playwright/test';
const baseURL = process.env.TEST_BASE_URL || 'http://localhost:3000';
export default defineConfig({
  testDir: './tests/browser', timeout: 180000, workers: 1, retries: 0,
  use: { baseURL, channel: 'chrome', headless: true, actionTimeout: 15000, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'npm.cmd run dev', url: baseURL, reuseExistingServer: true },
});
