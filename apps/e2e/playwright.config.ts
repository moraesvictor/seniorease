import { defineConfig, devices } from "@playwright/test";

const ci = Boolean(process.env.CI);

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: ci,
  retries: 0,
  workers: Number(process.env.E2E_WORKERS ?? 4),
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: ci ? [["github"], ["list"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never" }]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: process.env.E2E_WEB_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
