import { defineConfig, devices } from '@playwright/test';

/**
 * E2E runs against a real running stack (frontend + backend + Postgres), no
 * mocking. Point BASE_URL at the dev server (default) or the docker-compose one.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
