/*
 * Playwright e2e for map Resources.
 *
 * Env:
 *   PLAYWRIGHT_BASE_URL   default http://127.0.0.1:3000
 *   E2E_EDITOR_EMAIL / E2E_EDITOR_PASSWORD
 *   E2E_VIEWER_EMAIL / E2E_VIEWER_PASSWORD
 *   E2E_PROJECT_ID        project both users can open
 *   E2E_SECOND_PROJECT_ID second project both users can open
 */

import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: "list",
  timeout: 60_000,
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: process.env.PLAYWRIGHT_SKIP_WEBSERVER
    ? undefined
    : {
        command: "npm run dev",
        url: baseURL,
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
