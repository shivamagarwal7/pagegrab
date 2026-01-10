/**
 * E2E Test Setup
 *
 * Global setup and teardown for E2E tests.
 */

import {
  launchBrowserWithExtension,
  getExtensionId,
  clearStorage
} from './extension-loader.js';

// Global browser instance
let browser = null;
let extensionId = null;

/**
 * Launch browser before all tests
 */
beforeAll(async () => {
  console.log('Launching browser with extension...');

  browser = await launchBrowserWithExtension({
    headless: false,
    slowMo: 50 // Slow down for visibility
  });

  extensionId = await getExtensionId(browser);
  console.log(`Extension loaded with ID: ${extensionId}`);

  // Make available globally
  global.__BROWSER__ = browser;
  global.__EXTENSION_ID__ = extensionId;
});

/**
 * Clean up after all tests
 */
afterAll(async () => {
  if (browser) {
    await browser.close();
  }
});

/**
 * Clear storage before each test for isolation
 */
beforeEach(async () => {
  if (browser && extensionId) {
    await clearStorage(browser, extensionId);
  }
});

/**
 * Close extra pages after each test
 */
afterEach(async () => {
  if (browser) {
    const pages = await browser.pages();
    // Keep only the first page (blank page)
    for (let i = 1; i < pages.length; i++) {
      await pages[i].close();
    }
  }
});

// Helper to get browser in tests
export function getBrowser() {
  return global.__BROWSER__;
}

export function getExtId() {
  return global.__EXTENSION_ID__;
}
