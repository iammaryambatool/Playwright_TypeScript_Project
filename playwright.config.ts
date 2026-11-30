import { defineConfig, devices } from "@playwright/test";
import "dotenv/config";

const isCI = !!process.env.CI;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: isCI, // fail CI if someone leaves test.only in the code
  retries: isCI ? 2 : 0, // retry only in CI, so flakiness stays visible locally
  workers: isCI ? 2 : undefined,
  reporter: [
    ["list"],
    ["html", { open: "never" }],
    // Raw results for Allure (turned into a website with `allure generate`)
    [
      "allure-playwright",
      {
        resultsDir: "allure-results",
        environmentInfo: { framework: "Playwright", language: "TypeScript", browser: "Chromium" },
      },
    ],
  ],

  use: {
    // Traces record everything typed (passwords) and every request header (tokens).
    // CI publishes a public report, so traces are off there; locally they help debugging.
    trace: isCI ? "off" : "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
