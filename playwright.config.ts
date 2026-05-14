import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '.env') });

const isCI = process.env.CI === 'true';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 4 : undefined,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },

  reporter: [
    ['html', { outputFolder: 'reports/html', open: isCI ? 'never' : 'on-failure' }],
    ['json', { outputFile: 'reports/json/results.json' }],
    ['list'],
    ...(isCI ? [['github', {}] as const] : []),
  ],

  use: {
    baseURL: process.env.BASE_URL || 'https://todomvc.com/examples/react/dist/',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'on-first-retry',
    actionTimeout: parseInt(process.env.ACTION_TIMEOUT || '15000'),
    navigationTimeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000'),
  },

  projects: [
    // === WEB TESTING PROJECTS ===
    {
      name: 'web-chromium',
      testDir: './tests/web',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'web-firefox',
      testDir: './tests/web',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'web-webkit',
      testDir: './tests/web',
      use: { ...devices['Desktop Safari'] },
    },
    {
      name: 'web-mobile-chrome',
      testDir: './tests/web',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'web-mobile-safari',
      testDir: './tests/web',
      use: { ...devices['iPhone 13'] },
    },

    // === API TESTING PROJECT ===
    {
      name: 'api',
      testDir: './tests/api',
      use: {
        baseURL: process.env.API_BASE_URL || 'https://jsonplaceholder.typicode.com',
        extraHTTPHeaders: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
      },
    },
  ],
});
