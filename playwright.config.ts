import { defineConfig, devices } from '@playwright/test'

// Smoke test against the production build, so a dependency bump that breaks the
// app (a blank render, a runtime error on load) fails CI before it merges.
// The GitHub Pages build is the one claimants use, and pages.yml builds it under
// the repository name. Testing under the same base catches asset paths that only
// break there. Keep this in step with pages.yml's --base.
const BASE = '/work-search-log/'
const url = `http://localhost:4173${BASE}`

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: url },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // CI has already built the app under BASE one step earlier, so only serve it there.
    command: process.env.CI
      ? `npm run preview -- --base=${BASE}`
      : `npm run build -- --base=${BASE} && npm run preview -- --base=${BASE}`,
    url,
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
  },
})
