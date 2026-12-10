
import { defineConfig, devices } from '@playwright/test'

const baseURL = process.env.CHECKOUT_E2E_BASE_URL || 'http://localhost:5173'

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: 'client-checkout-real.spec.mjs',

  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list']],

  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          slowMo: 1000,
        },
      },
    },
  ],

  webServer: {
    command: 'npm run dev -- --host 127.0.0.1',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      VITE_API_PROXY_TARGET:
        process.env.CHECKOUT_E2E_API_TARGET || 'http://localhost:8080',

      VITE_KEYCLOAK_PROXY_TARGET:
        process.env.CHECKOUT_E2E_KEYCLOAK_TARGET || 'http://localhost:8180',
    },
  },
})
