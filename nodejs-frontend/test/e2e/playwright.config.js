const path = require('path');
const { defineConfig } = require('@playwright/test');
const { frontendRoot, baseURL, artifactDir, captureArgs } = require('./support/runtime');

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: '*.spec.js',
  workers: 1,
  retries: 0,
  fullyParallel: false,
  timeout: 60000,
  expect: { timeout: 10000 },
  outputDir: path.join(artifactDir, 'results'),
  reporter: [['list'], ['json', { outputFile: path.join(artifactDir, 'report.json') }]],
  use: {
    browserName: 'chromium',
    baseURL,
    viewport: { width: 1280, height: 900 },
    permissions: ['camera', 'microphone'],
    launchOptions: { args: captureArgs },
    trace: 'off',
    video: 'off',
    screenshot: 'off'
  },
  webServer: {
    command: 'node server.js',
    cwd: frontendRoot,
    url: baseURL,
    reuseExistingServer: true,
    timeout: 15000
  }
});
