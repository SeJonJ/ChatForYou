const { test: base, expect } = require('@playwright/test');
const { configureRuntime } = require('./configure-runtime');

const test = base.extend({
  context: async ({ context }, use) => {
    await configureRuntime(context);
    await use(context);
  }
});

module.exports = { test, expect, configureRuntime };
