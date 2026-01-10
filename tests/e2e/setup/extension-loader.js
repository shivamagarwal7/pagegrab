/**
 * Chrome Extension E2E Test Loader
 *
 * Handles loading the PageGrabb extension in Puppeteer/Playwright
 * and provides utilities for extension testing.
 */

import puppeteer from 'puppeteer';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXTENSION_PATH = path.resolve(__dirname, '../../../dist');

/**
 * Launch browser with extension loaded
 */
export async function launchBrowserWithExtension(options = {}) {
  const {
    headless = false, // Extensions require visible browser
    slowMo = 0,
    devtools = false,
    viewport = { width: 1280, height: 720 }
  } = options;

  const browser = await puppeteer.launch({
    headless,
    slowMo,
    devtools,
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
      '--no-sandbox',
      '--disable-setuid-sandbox',
      `--window-size=${viewport.width},${viewport.height}`
    ]
  });

  // Wait for extension to load
  await new Promise(resolve => setTimeout(resolve, 1000));

  return browser;
}

/**
 * Get extension ID from service worker target (Manifest V3)
 */
export async function getExtensionId(browser) {
  const targets = await browser.targets();

  // For Manifest V3, find the service worker
  const extensionTarget = targets.find(target => {
    return target.type() === 'service_worker' &&
           target.url().startsWith('chrome-extension://');
  });

  if (!extensionTarget) {
    // Fallback: check for background page (Manifest V2 compat)
    const backgroundTarget = targets.find(target => {
      return target.type() === 'background_page' &&
             target.url().startsWith('chrome-extension://');
    });

    if (backgroundTarget) {
      return backgroundTarget.url().split('/')[2];
    }

    throw new Error('Could not find extension. Make sure dist/ is built.');
  }

  return extensionTarget.url().split('/')[2];
}

/**
 * Open extension popup in a new page
 * Note: Popup cannot be opened in its actual popup window via automation,
 * so we open it as a regular page.
 */
export async function openPopup(browser, extensionId) {
  const page = await browser.newPage();
  await page.goto(`chrome-extension://${extensionId}/popup/popup.html`, {
    waitUntil: 'networkidle0'
  });
  return page;
}

/**
 * Open extension settings page
 */
export async function openSettings(browser, extensionId) {
  const page = await browser.newPage();
  await page.goto(`chrome-extension://${extensionId}/popup/settings.html`, {
    waitUntil: 'networkidle0'
  });
  return page;
}

/**
 * Open extension history page
 */
export async function openHistory(browser, extensionId) {
  const page = await browser.newPage();
  await page.goto(`chrome-extension://${extensionId}/history/history.html`, {
    waitUntil: 'networkidle0'
  });
  return page;
}

/**
 * Open extension editor page
 */
export async function openEditor(browser, extensionId) {
  const page = await browser.newPage();
  await page.goto(`chrome-extension://${extensionId}/editor/editor.html`, {
    waitUntil: 'networkidle0'
  });
  return page;
}

/**
 * Open a test page for capturing
 */
export async function openTestPage(browser, url = 'https://example.com') {
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: 'networkidle0' });
  return page;
}

/**
 * Wait for editor to open after capture
 */
export async function waitForEditorOpen(browser, extensionId, timeout = 10000) {
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    const pages = await browser.pages();
    const editorPage = pages.find(page =>
      page.url().includes(`chrome-extension://${extensionId}/editor/editor.html`)
    );

    if (editorPage) {
      await editorPage.waitForSelector('#editor-canvas', { timeout: 5000 });
      return editorPage;
    }

    await new Promise(resolve => setTimeout(resolve, 100));
  }

  throw new Error('Editor did not open within timeout');
}

/**
 * Simulate capturing visible area via popup
 */
export async function captureVisible(browser, extensionId, testPageUrl) {
  // Open test page
  const testPage = await openTestPage(browser, testPageUrl);

  // Open popup (simulated)
  const popup = await openPopup(browser, extensionId);

  // Click capture visible button
  await popup.click('#capture-visible');

  // Wait for editor to open
  const editor = await waitForEditorOpen(browser, extensionId);

  // Close popup
  await popup.close();

  return { testPage, editor };
}

/**
 * Get service worker for extension
 */
export async function getServiceWorker(browser, extensionId) {
  const targets = await browser.targets();
  const swTarget = targets.find(target =>
    target.type() === 'service_worker' &&
    target.url().includes(extensionId)
  );

  if (!swTarget) {
    throw new Error('Service worker not found');
  }

  return await swTarget.worker();
}

/**
 * Clear extension storage
 */
export async function clearStorage(browser, extensionId) {
  const sw = await getServiceWorker(browser, extensionId);
  await sw.evaluate(() => {
    return new Promise((resolve) => {
      chrome.storage.local.clear(() => resolve());
    });
  });
}

/**
 * Get extension storage data
 */
export async function getStorageData(browser, extensionId, keys = null) {
  const sw = await getServiceWorker(browser, extensionId);
  return await sw.evaluate((keys) => {
    return new Promise((resolve) => {
      chrome.storage.local.get(keys, (data) => resolve(data));
    });
  }, keys);
}

/**
 * Set extension storage data
 */
export async function setStorageData(browser, extensionId, data) {
  const sw = await getServiceWorker(browser, extensionId);
  await sw.evaluate((data) => {
    return new Promise((resolve) => {
      chrome.storage.local.set(data, () => resolve());
    });
  }, data);
}

export default {
  launchBrowserWithExtension,
  getExtensionId,
  openPopup,
  openSettings,
  openHistory,
  openEditor,
  openTestPage,
  waitForEditorOpen,
  captureVisible,
  getServiceWorker,
  clearStorage,
  getStorageData,
  setStorageData
};
