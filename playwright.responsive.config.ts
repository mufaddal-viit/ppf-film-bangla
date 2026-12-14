import { defineConfig, devices } from '@playwright/test';

/**
 * Responsive audit (tests/responsive). Runs against BASE_URL when given (a preview or `next start`),
 * otherwise starts `pnpm dev` like the e2e suite.
 */
const BASE_URL = process.env.BASE_URL;
const PORT = 3000;

export default defineConfig({
  testDir: 'tests/responsive',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  timeout: 180_000,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: BASE_URL ?? `http://localhost:${PORT}`,
    hasTouch: true,
    // Optional: reuse an already-installed Chromium instead of `playwright install`.
    ...(process.env.PW_CHROMIUM_PATH && { launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } }),
  },
  webServer: BASE_URL
    ? undefined
    : {
        command: `pnpm dev --port ${PORT}`,
        url: `http://localhost:${PORT}/en`,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
});
