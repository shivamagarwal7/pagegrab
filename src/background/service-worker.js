// PageGrabb Background Service Worker

import { StorageManager } from '../utils/storage.js';
import { ExportManager } from '../utils/export.js';

// Security: Input validation helpers
const SecurityUtils = {
  // Validate data URL format
  isValidDataUrl(str) {
    if (typeof str !== 'string') return false;
    return str.startsWith('data:image/') && str.includes(';base64,');
  },

  // Validate numeric bounds
  isValidBounds(bounds) {
    if (!bounds || typeof bounds !== 'object') return false;
    const { x, y, width, height } = bounds;
    return (
      typeof x === 'number' && isFinite(x) && x >= 0 &&
      typeof y === 'number' && isFinite(y) && y >= 0 &&
      typeof width === 'number' && isFinite(width) && width > 0 &&
      typeof height === 'number' && isFinite(height) && height > 0
    );
  },

  // Validate positive integer (for IDs, tabIds, etc.)
  isPositiveInt(val) {
    return typeof val === 'number' && Number.isInteger(val) && val > 0;
  },

  // Validate message type against allowed types
  isValidMessageType(type, allowedTypes) {
    return typeof type === 'string' && allowedTypes.includes(type);
  }
};

class BackgroundController {
  constructor() {
    this.storageManager = new StorageManager();
    this.exportManager = new ExportManager();
    this.creatingOffscreen = null;
    this.defaultSettings = {
      scrollDelay: 500,  // Chrome limits captureVisibleTab to 2 calls/sec (min 500ms)
      captureDelay: 0,
      hideFixed: true,
      autoSaveHistory: true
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

  async checkTabRestriction(tabId) {
    const tab = await chrome.tabs.get(tabId);
    if (this.isRestrictedUrl(tab.url)) {
      this.sendToPopup({
        type: 'RESTRICTED_PAGE',
        url: tab.url,
        message: 'This is a special browser page. Head over to any website and we\'ll be ready to grab it for you!'
      });
      return null;
    }
    return tab;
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
    // Security: Validate message type
    const validTypes = [
      'CAPTURE_VISIBLE', 'CAPTURE_FULL_PAGE', 'CAPTURE_REGION',
      'REGION_SELECTED', 'OPEN_EDITOR', 'SAVE_SCREENSHOT',
      'SAVE_TO_HISTORY', 'GET_HISTORY', 'DELETE_FROM_HISTORY'
    ];

    if (!SecurityUtils.isValidMessageType(message.type, validTypes)) {
      console.warn('Invalid message type:', message.type);
      return;
    }

    // Helper to validate optional tabId
    const validateTabId = (tabId) => {
      if (tabId && !SecurityUtils.isPositiveInt(tabId)) {
        throw new Error('Invalid tab ID');
      }
    };

    try {
      switch (message.type) {
        case 'CAPTURE_VISIBLE':
          validateTabId(message.tabId);
          await this.captureVisible(message.tabId);
          break;

        case 'CAPTURE_FULL_PAGE':
          validateTabId(message.tabId);
          await this.captureFullPage(message.tabId);
          break;

        case 'CAPTURE_REGION':
          validateTabId(message.tabId);
          await this.startRegionCapture(message.tabId);
          break;

        case 'REGION_SELECTED':
          // Get tabId from sender (content script) if not provided
          const regionTabId = message.tabId || sender.tab?.id;
          if (!regionTabId || !SecurityUtils.isPositiveInt(regionTabId)) {
            throw new Error('No valid tab ID available for region capture');
          }
          if (!SecurityUtils.isValidBounds(message.bounds)) {
            throw new Error('Invalid region bounds');
          }
          await this.captureRegion(regionTabId, message.bounds);
          break;

        case 'OPEN_EDITOR':
          if (!SecurityUtils.isValidDataUrl(message.imageData)) {
            throw new Error('Invalid image data');
          }
          await this.openEditor(message.imageData, message.metadata);
          break;

        case 'SAVE_SCREENSHOT':
          if (!SecurityUtils.isValidDataUrl(message.imageData)) {
            throw new Error('Invalid image data');
          }
          await this.saveScreenshot(message.imageData, message.format, message.filename);
          break;

        case 'SAVE_TO_HISTORY':
          if (!SecurityUtils.isValidDataUrl(message.imageData)) {
            throw new Error('Invalid image data');
          }
          await this.saveToHistory(message.imageData, message.metadata);
          sendResponse({ success: true });
          break;

        case 'GET_HISTORY':
          const limit = message.limit;
          const offset = message.offset;
          // Validate limit and offset if provided
          if (limit !== undefined && (!Number.isInteger(limit) || limit < 0 || limit > 1000)) {
            throw new Error('Invalid limit');
          }
          if (offset !== undefined && (!Number.isInteger(offset) || offset < 0)) {
            throw new Error('Invalid offset');
          }
          const history = await this.storageManager.getHistory(limit, offset);
          sendResponse({ history });
          break;

        case 'DELETE_FROM_HISTORY':
          if (!SecurityUtils.isPositiveInt(message.id)) {
            throw new Error('Invalid history ID');
          }
          await this.storageManager.deleteFromHistory(message.id);
          sendResponse({ success: true });
          break;
      }
    } catch (error) {
      console.error('Error handling message:', error);
      this.sendToPopup({ type: 'CAPTURE_ERROR', error: error.message });
    }
  }

  async handleCommand(command) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) return;

    const commandHandlers = {
      'capture-full-page': () => this.captureFullPage(tab.id),
      'capture-visible': () => this.captureVisible(tab.id),
      'capture-region': () => this.startRegionCapture(tab.id)
    };

    const handler = commandHandlers[command];
    if (handler) await handler();
  }

  async captureVisible(tabId) {
    try {
      const tab = await this.checkTabRestriction(tabId);
      if (!tab) return;

      // Load user settings for capture delay
      const settings = await this.getSettings();

      // Apply capture delay if set (gives user time to prepare screen)
      if (settings.captureDelay > 0) {
        this.sendToPopup({ type: 'CAPTURE_PROGRESS', progress: 10, status: `Starting in ${settings.captureDelay / 1000}s...` });
        await this.delay(settings.captureDelay);
      }

      this.sendToPopup({ type: 'CAPTURE_PROGRESS', progress: 50, status: 'Capturing...' });

      const dataUrl = await chrome.tabs.captureVisibleTab(null, { format: 'png' });
      const metadata = {
        url: tab.url,
        title: tab.title,
        captureType: 'visible',
        timestamp: Date.now()
      };

      // Auto-save to history if enabled
      if (settings.autoSaveHistory) {
        const thumbnail = await this.createThumbnail(dataUrl);
        await this.storageManager.saveToHistory(dataUrl, metadata, thumbnail);
      }

      this.sendToPopup({ type: 'CAPTURE_COMPLETE', imageData: dataUrl });
      await this.openEditor(dataUrl, metadata);
    } catch (error) {
      throw new Error(`Failed to capture visible area: ${error.message}`);
    }
  }

  async captureFullPage(tabId) {
    try {
      const tab = await this.checkTabRestriction(tabId);
      if (!tab) return;

      // Load user settings
      const settings = await this.getSettings();

      // Apply capture delay if set (gives user time to prepare screen)
      if (settings.captureDelay > 0) {
        this.sendToPopup({ type: 'CAPTURE_PROGRESS', progress: 5, status: `Starting in ${settings.captureDelay / 1000}s...` });
        await this.delay(settings.captureDelay);
      }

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
          style.id = 'pagegrabb-hide-fixed';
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

          // Scroll to top-left
          window.scrollTo(0, 0);
          document.documentElement.scrollTop = 0;
          document.documentElement.scrollLeft = 0;
          document.body.scrollTop = 0;
          document.body.scrollLeft = 0;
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
              window.scrollTo(x, y);
              document.documentElement.scrollTop = y;
              document.documentElement.scrollLeft = x;
              document.body.scrollTop = y;
              document.body.scrollLeft = x;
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
          const style = document.getElementById('pagegrabb-hide-fixed');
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

      // Auto-save to history if enabled
      if (settings.autoSaveHistory) {
        const thumbnail = await this.createThumbnail(stitchedImage);
        await this.storageManager.saveToHistory(stitchedImage, metadata, thumbnail);
      }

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
    const tab = await this.checkTabRestriction(tabId);
    if (!tab) return;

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
      // Load user settings
      const settings = await this.getSettings();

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

      // Auto-save to history if enabled
      if (settings.autoSaveHistory) {
        const thumbnail = await this.createThumbnail(croppedImage);
        await this.storageManager.saveToHistory(croppedImage, metadata, thumbnail);
      }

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

  async createThumbnail(dataUrl, maxSize = 200) {
    // Setup offscreen document using official Chrome pattern
    await this.setupOffscreenDocument();

    const result = await chrome.runtime.sendMessage({
      type: 'CREATE_THUMBNAIL',
      target: 'offscreen',
      imageData: dataUrl,
      maxSize
    });

    if (!result || !result.imageData) {
      throw new Error(result?.error || 'Failed to create thumbnail');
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

    const defaultFilename = filename || `pagegrabb-${Date.now()}.${format}`;

    await chrome.downloads.download({
      url,
      filename: defaultFilename,
      saveAs: true
    });

    // Cleanup
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async saveToHistory(imageData, metadata) {
    const thumbnail = await this.createThumbnail(imageData);
    await this.storageManager.saveToHistory(imageData, metadata, thumbnail);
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
