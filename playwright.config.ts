import { defineConfig, devices } from '@playwright/test';

const port = 3010;

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    locale: 'en-GB',
    trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  projects: [
    { name: 'desktop', use: devices['Desktop Chrome'] },
    { name: 'phone', use: devices['Pixel 7'] },
  ],
  webServer: {
    command: 'npm start',
    url: `http://localhost:${port}/health`,
    env: {
      PORT: String(port),
      BOOKINGS_PER_MINUTE: '1000',
      DATABASE_URL: process.env.E2E_DATABASE_URL ?? 'postgresql://localhost/marea_e2e',
    },
  },
});
