import { defineConfig, devices } from '@playwright/test';

// Not 3000: a server already running there may be using the live database from .env.local.
const PORT = 3100;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  // `pnpm dev` starts its own local MongoDB, so the lead form can be submitted end to end.
  webServer: {
    command: `pnpm dev --port ${PORT}`,
    // Tests submit real forms: never against the database or mail provider set in .env.local.
    env: {
      MONGODB_URI: 'mongodb://127.0.0.1:27018/',
      EMAIL_PROVIDER: 'console',
      RATE_LIMIT_STORE: 'memory',
    },
    url: `http://localhost:${PORT}/en`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
