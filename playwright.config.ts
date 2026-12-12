import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  timeout: 90000,
  expect: { timeout: 12000 },
  workers: 2,
  use: {
    baseURL: 'http://127.0.0.1:4076',
    viewport: { width: 844, height: 390 },
    launchOptions: { executablePath: process.env.CHROMIUM },
    screenshot: 'only-on-failure',
    actionTimeout: 15000,
  },
  webServer: {
    command: 'python3 -m http.server 4076 --bind 127.0.0.1 --directory dist',
    url: 'http://127.0.0.1:4076',
    stderr: 'ignore',
  },
});
