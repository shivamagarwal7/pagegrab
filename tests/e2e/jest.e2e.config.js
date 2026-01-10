/**
 * Jest configuration for E2E tests
 *
 * Runs separately from unit tests with longer timeouts
 * and real browser via Puppeteer.
 */

export default {
  testEnvironment: 'node', // Not jsdom - we use real browser
  testMatch: ['**/tests/e2e/**/*.e2e.test.js'],
  testTimeout: 60000, // 60 seconds for E2E tests
  maxWorkers: 1, // Run serially to avoid browser conflicts
  setupFilesAfterEnv: ['./setup/e2e-setup.js'],
  transform: {},
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1'
  },
  verbose: true,
  bail: false, // Continue on failures to see all results
  reporters: [
    'default',
    ['jest-html-reporters', {
      publicPath: './coverage/e2e',
      filename: 'e2e-report.html',
      expand: true
    }]
  ]
};
