import { defineConfig, devices } from '@playwright/test'

// The evaluator starts the UI and API itself, so there is deliberately no `webServer` here.
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1, // tests share one warehouse; serial execution keeps them deterministic
  retries: 0,
  outputDir: 'playwright-artifacts',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    ['json', { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || 'test-results/results.json' }],
  ],
  use: {
    baseURL: process.env.UI_BASE_URL || process.env.BASE_URL || 'http://127.0.0.1:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, grepInvert: /@mobile/ },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
  ],
})
