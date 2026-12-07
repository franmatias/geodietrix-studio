import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.GEODIETRIX_TEST_PORT ?? 4175)
const baseURL = `http://localhost:${port}/${process.env.GITHUB_ACTIONS ? 'geodietrix-studio/' : ''}`
export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL, reducedMotion: 'reduce', trace: 'retain-on-failure' },
  webServer: {
    command: `npm run preview -- --host localhost --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], launchOptions: process.env.GEODIETRIX_CHROMIUM
      ? { executablePath: process.env.GEODIETRIX_CHROMIUM } : undefined } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit-ipad', use: { ...devices['iPad Pro 11'] } },
    { name: 'edge', use: { ...devices['Desktop Edge'], channel: 'msedge' } },
  ],
})
