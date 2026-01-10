// PageGrab Background Service Worker

import { StorageManager } from '../utils/storage.js';
import { ExportManager } from '../utils/export.js';

class BackgroundController {
  constructor() {
    this.storageManager = new StorageManager();
    this.exportManager = new ExportManager();
    this.creatingOffscreen = null;
    this.defaultSettings = {
      scrollDelay: 500,  // Chrome limits captureVisibleTab to 2 calls/sec (min 500ms)
      captureDelay: 0,
      hideFixed: true
    };
    // URLs where script injection is not allowed
    this.restrictedUrlPatterns = [
      /^chrome:\/\//,
      /^chrome-extension:\/\//,
      /^https:\/\/chrome\.google\.com\/webstore/,
      /^https:\/\/chromewebstore\.google\.com/,
      /^edge:\/\//,
      /^about:/,
      /^view-source:/,
      /^file:\/\//  // File URLs may also have restrictions
    ];
    this.init();
  }

  isRestrictedUrl(url) {
    if (!url) return true;
    return this.restrictedUrlPatterns.some(pattern => pattern.test(url));
  }

  async getSettings() {
    const result = await chrome.storage.local.get('settings');
    return { ...this.defaultSettings, ...result.settings };
  }

  // Official Chrome pattern for offscreen document setup
  async setupOffscreenDocument() {
    const offscreenUrl = chrome.runtime.getURL('background/offscreen.html');

    // Check if offscreen document already exists
    const existingContexts = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
      documentUrls: [offscreenUrl]
    });

    if (existingContexts.length > 0) {
      return; // Already exists
    }

    // Avoid race conditions with creating promise
    if (this.creatingOffscreen) {
      await this.creatingOffscreen;
    } else {
      this.creatingOffscreen = chrome.offscreen.createDocument({
        url: 'background/offscreen.html',
        reasons: ['BLOBS'],
        justification: 'Canvas operations for stitching/cropping screenshots'
      });
      await this.creatingOffscreen;
      this.creatingOffscreen = null;
    }
  }

  init() {
    // Listen for messages from popup and content scripts
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      // Let offscreen document handle its own messages
      if (message.target === 'offscreen') {
        return false;
      }
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep message channel open for async responses
    });

    // Listen for keyboard shortcuts
    chrome.commands.onCommand.addListener((command) => {
      this.handleCommand(command);
    });

    // Initialize storage on install
    chrome.runtime.onInstalled.addListener(() => {
      this.storageManager.initializeStorage();
    });
  }

  async handleMessage(message, sender, sendResponse) {
    try {
      switch (message.type) {
        case 'CAPTURE_VISIBLE':
          await this.captureVisible(message.tabId);
          break;
        case 'CAPTURE_FULL_PAGE':
          await this.captureFullPage(message.tabId);
          break;
        case 'CAPTURE_REGION':
          await this.startRegionCapture(message.tabId);
          break;
        case 'REGION_SELECTED':
          // Get tabId from sender (content script) if not provided
          const regionTabId = message.tabId || sender.tab?.id;
          if (!regionTabId) {
            throw new Error('No tab ID available for region capture');
          }
          await this.captureRegion(regionTabId, message.bounds);
          break;
        case 'OPEN_EDITOR':
          await this.openEditor(message.imageData, message.metadata);
          break;
        case 'SAVE_SCREENSHOT':
          await this.saveScreenshot(message.imageData, message.format, message.filename);
          break;
        case 'SAVE_TO_HISTORY':
          await this.saveToHistory(message.imageData, message.metadata);
          sendResponse({ success: true });
          break;
        case 'GET_HISTORY':
          const history = await this.storageManager.getHistory(message.limit, message.offset);
          sendResponse({ history });
          break;
        case 'DELETE_FROM_HISTORY':
          await this.storageManager.deleteFromHistory(message.id);
          sendResponse({ success: true });
          break;
        default:
          console.warn('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Error handling message:', error);
      this.sendToPopup({ type: 'CAPTURE_ERROR', error: error.message });
    }
  }

  async handleCommand(command) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) return;

    switch (command) {
      case 'capture-full-page':
        await this.captureFullPage(tab.id);
        break;
      case 'capture-visible':
        await this.captureVisible(tab.id);
        break;
      case 'capture-region':
        await this.startRegionCapture(tab.id);
        break;
    }
  }

  async captureVisible(tabId) {
    try {
      // Check if page is restricted
      const tab = await chrome.tabs.get(tabId);
      if (this.isRestrictedUrl(tab.url)) {
        this.sendToPopup({
          type: 'RESTRICTED_PAGE',
          url: tab.url,
          message: 'This is a special browser page. Head over to any website and we\'ll be ready to grab it for you!'
        });
        return;
      }

      this.sendToPopup({ type: 'CAPTURE_PROGRESS', progress: 50, status: 'Capturing...' });

      const dataUrl = await chrome.tabs.captureVisibleTab(null, { format: 'png' });
      const metadata = {
        url: tab.url,
        title: tab.title,
        captureType: 'visible',
        timestamp: Date.now()
      };

      this.sendToPopup({ type: 'CAPTURE_COMPLETE', imageData: dataUrl });
      await this.openEditor(dataUrl, metadata);
    } catch (error) {
      throw new Error(`Failed to capture visible area: ${error.message}`);
    }
  }

  async captureFullPage(tabId) {
    try {
      // Check if page is restricted
      const tab = await chrome.tabs.get(tabId);
      if (this.isRestrictedUrl(tab.url)) {
        this.sendToPopup({
          type: 'RESTRICTED_PAGE',
          url: tab.url,
          message: 'This is a special browser page. Head over to any website and we\'ll be ready to grab it for you!'
        });
        return;
      }

      // Load user settings
      const settings = await this.getSettings();

      // Inject content script to get page dimensions
      const [{ result: dimensions }] = await chrome.scripting.executeScript({
        target: { tabId },
        func: () => ({
          scrollWidth: Math.max(
            document.documentElement.scrollWidth,
            document.body.scrollWidth
          ),
          scrollHeight: Math.max(
            document.documentElement.scrollHeight,
            document.body.scrollHeight
          ),
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
          originalScrollX: window.scrollX,
          originalScrollY: window.scrollY,
          devicePixelRatio: window.devicePixelRatio
        })
      });

      const { scrollWidth, scrollHeight, viewportWidth, viewportHeight, originalScrollX, originalScrollY, devicePixelRatio } = dimensions;

      // Calculate number of captures needed
      const cols = Math.ceil(scrollWidth / viewportWidth);
      const rows = Math.ceil(scrollHeight / viewportHeight);
      const totalCaptures = cols * rows;

      // Hide fixed elements and scrollbar, prepare for capture
      await chrome.scripting.executeScript({
        target: { tabId },
        func: () => {
          const style = document.createElement('style');
          style.id = 'pagegrab-hide-fixed';
          style.textContent = `
            *, html, body {
              scroll-behavior: auto !important;
            }
            /* Hide all scrollbars */
            *::-webkit-scrollbar {
              width: 0 !important;
              height: 0 !important;
              display: none !important;
            }
            *, html, body {
              scrollbar-width: none !important;
              -ms-overflow-style: none !important;
            }
            /* Convert fixed/sticky elements to absolute */
            [style*="position: fixed"],
            [style*="position:fixed"],
            [style*="position: sticky"],
            [style*="position:sticky"] {
              position: absolute !important;
            }
          `;
          document.head.appendChild(style);

          // Helper function to scroll - handles both window and element scrolling
          window.__pageGrabScroll = (x, y) => {
            // Try all scroll methods to ensure it works
            window.scrollTo(x, y);
            document.documentElement.scrollTop = y;
            document.documentElement.scrollLeft = x;
            document.body.scrollTop = y;
            document.body.scrollLeft = x;
          };

          // Scroll to top-left
          window.__pageGrabScroll(0, 0);
        }
      });

      // Wait for scroll and style to apply
      await this.delay(settings.scrollDelay);

      const captures = [];
      let captureCount = 0;

      // Capture each viewport section
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const scrollX = col * viewportWidth;
          const scrollY = row * viewportHeight;

          // Scroll to position
          await chrome.scripting.executeScript({
            target: { tabId },
            func: (x, y) => {
              window.__pageGrabScroll(x, y);
            },
            args: [scrollX, scrollY]
          });

          // Wait for scroll and content to render
          // Chrome limits captureVisibleTab to 2 calls/second (MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND)
          await this.delay(settings.scrollDelay);

          // Get actual scroll position (may differ from requested)
          const [{ result: actualPos }] = await chrome.scripting.executeScript({
            target: { tabId },
            func: () => ({
              x: window.scrollX || document.documentElement.scrollLeft || document.body.scrollLeft || 0,
              y: window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0
            })
          });

          // Capture visible area
          const dataUrl = await chrome.tabs.captureVisibleTab(null, { format: 'png' });

          captures.push({
            dataUrl,
            x: actualPos.x * devicePixelRatio,
            y: actualPos.y * devicePixelRatio,
            width: viewportWidth * devicePixelRatio,
            height: viewportHeight * devicePixelRatio
          });

          captureCount++;
          const progress = Math.round((captureCount / totalCaptures) * 90);
          this.sendToPopup({
            type: 'CAPTURE_PROGRESS',
            progress,
            status: `Capturing section ${captureCount}/${totalCaptures}...`
          });
        }
      }

      // Restore original scroll position and remove style
      await chrome.scripting.executeScript({
        target: { tabId },
        func: (x, y) => {
          window.scrollTo(x, y);
          const style = document.getElementById('pagegrab-hide-fixed');
          if (style) style.remove();
        },
        args: [originalScrollX, originalScrollY]
      });

      // Stitch images together
      this.sendToPopup({ type: 'CAPTURE_PROGRESS', progress: 95, status: 'Stitching images...' });

      const stitchedImage = await this.stitchImages(
        captures,
        scrollWidth * devicePixelRatio,
        scrollHeight * devicePixelRatio
      );

      // Tab was already fetched at the start for restriction check
      const metadata = {
        url: tab.url,
        title: tab.title,
        captureType: 'fullPage',
        timestamp: Date.now(),
        dimensions: { width: scrollWidth, height: scrollHeight }
      };

      this.sendToPopup({ type: 'CAPTURE_COMPLETE', imageData: stitchedImage });
      await this.openEditor(stitchedImage, metadata);
    } catch (error) {
      throw new Error(`Failed to capture full page: ${error.message}`);
    }
  }

  async stitchImages(captures, totalWidth, totalHeight) {
    // Setup offscreen document using official Chrome pattern
    await this.setupOffscreenDocument();

    // Send captures to offscreen document for stitching
    const result = await chrome.runtime.sendMessage({
      type: 'STITCH_IMAGES',
      target: 'offscreen',
      captures,
      totalWidth,
      totalHeight
    });

    // Don't close offscreen document - let it persist for reuse
    // It will be cleaned up when service worker suspends

    if (!result || !result.imageData) {
      throw new Error(result?.error || 'Failed to stitch images - no response from offscreen document');
    }

    return result.imageData;
  }

  async startRegionCapture(tabId) {
    // Check if page is restricted
    const tab = await chrome.tabs.get(tabId);
    if (this.isRestrictedUrl(tab.url)) {
      this.sendToPopup({
        type: 'RESTRICTED_PAGE',
        url: tab.url,
        message: 'This is a special browser page. Head over to any website and we\'ll be ready to grab it for you!'
      });
      return;
    }

    // Inject the selector script
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content/selector.js']
    });

    await chrome.scripting.insertCSS({
      target: { tabId },
      files: ['content/selector.css']
    });
  }

  async captureRegion(tabId, bounds) {
    try {
      // Capture visible area first
      const dataUrl = await chrome.tabs.captureVisibleTab(null, { format: 'png' });

      // Crop to selection bounds
      const croppedImage = await this.cropImage(dataUrl, bounds);

      const tab = await chrome.tabs.get(tabId);
      const metadata = {
        url: tab.url,
        title: tab.title,
        captureType: 'region',
        timestamp: Date.now(),
        bounds
      };

      await this.openEditor(croppedImage, metadata);
    } catch (error) {
      throw new Error(`Failed to capture region: ${error.message}`);
    }
  }

  async cropImage(dataUrl, bounds) {
    // Setup offscreen document using official Chrome pattern
    await this.setupOffscreenDocument();

    const result = await chrome.runtime.sendMessage({
      type: 'CROP_IMAGE',
      target: 'offscreen',
      imageData: dataUrl,
      bounds
    });

    // Don't close offscreen document - let it persist for reuse

    if (!result || !result.imageData) {
      throw new Error(result?.error || 'Failed to crop image - no response from offscreen document');
    }

    return result.imageData;
  }

  async openEditor(imageData, metadata = {}) {
    // Store image data temporarily
    await chrome.storage.local.set({
      pendingEdit: { imageData, metadata }
    });

    // Open editor in new tab
    chrome.tabs.create({
      url: chrome.runtime.getURL('editor/editor.html')
    });
  }

  async saveScreenshot(imageData, format = 'png', filename) {
    const blob = await this.exportManager.dataUrlToBlob(imageData, format);
    const url = URL.createObjectURL(blob);

    const defaultFilename = filename || `pagegrab-${Date.now()}.${format}`;

    await chrome.downloads.download({
      url,
      filename: defaultFilename,
      saveAs: true
    });

    // Cleanup
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async saveToHistory(imageData, metadata) {
    await this.storageManager.saveToHistory(imageData, metadata);
  }

  sendToPopup(message) {
    chrome.runtime.sendMessage(message).catch(() => {
      // Popup might be closed
    });
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Initialize background controller
new BackgroundController();
