import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  outputDir: './logs/playwright',
  workers: 1,
  reporter: 'list',
  use: {
    browserName: 'chromium',
    channel: 'msedge',
    offline: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});
