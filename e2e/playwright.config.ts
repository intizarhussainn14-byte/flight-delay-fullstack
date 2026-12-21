import { defineConfig } from '@playwright/test';

const python = process.env.PYTHON ?? 'python';
const php = process.env.PHP ?? 'php';
const gateway = (port: number) => `"${php}" -S 127.0.0.1:${port} gateway/public/index.php`;

// Set E2E_BASE_URL to test an application that is already running, such as Docker Compose.
const runningApp = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: './tests',
  // The first prediction with each model has to load it.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: runningApp ?? 'http://localhost:4200',
    // Uses the installed Chrome, so no browser download is needed.
    channel: 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: runningApp ? undefined : [
    {
      name: 'Flask',
      command: `"${python}" backend/app.py`,
      cwd: '..',
      url: 'http://127.0.0.1:5000/research/health',
    },
    {
      name: 'Gateway',
      command: gateway(8000),
      cwd: '..',
      env: { FLASK_API_URL: 'http://127.0.0.1:5000' },
      port: 8000,
    },
    {
      // A real gateway whose Flask service is down.
      name: 'Gateway without Flask',
      command: gateway(8001),
      cwd: '..',
      env: { FLASK_API_URL: 'http://127.0.0.1:9' },
      port: 8001,
    },
    {
      name: 'Angular',
      command: 'npx ng serve --port 4200',
      cwd: '../frontend',
      env: { NG_CLI_ANALYTICS: 'false', GATEWAY_TARGET: 'http://127.0.0.1:8000' },
      url: 'http://localhost:4200',
      timeout: 180_000,
    },
  ],
});
