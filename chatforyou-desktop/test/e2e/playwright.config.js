const path = require('path');
const { defineConfig } = require('@playwright/test');
const { frontendRoot, baseURL } = require('../../../nodejs-frontend/test/e2e/support/runtime');

const runLabel = process.env.E2E_BASELINE === '1' ? 'baseline' : 'after';
const runId = process.env.E2E_RUN_ID || String(Date.now());
const artifactDir = path.resolve(__dirname, '../../../.test-temp/feat_162_frontend_desktop_security_update', runLabel, 'desktop', 'runs', runId);

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: '*.spec.js',
  workers: 1,
  retries: 0,
  fullyParallel: false,
  timeout: 45000,
  outputDir: path.join(artifactDir, 'results'),
  reporter: [['list'], ['json', { outputFile: path.join(artifactDir, 'report.json') }]],
  use: { trace: 'off', video: 'off', screenshot: 'only-on-failure' },
  webServer: {
    command: 'node server.js',
    cwd: frontendRoot,
    url: baseURL,
    reuseExistingServer: true,
    timeout: 15000
  }
});
