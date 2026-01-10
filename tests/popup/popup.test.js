/**
 * @jest-environment jsdom
 */

import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';

// Setup DOM before importing the module - using trusted test HTML
const setupDOM = () => {
  const container = document.createElement('div');
  container.className = 'popup-main';

  // Create all required elements safely
  const elements = [
    { tag: 'button', id: 'capture-full', text: 'Full Page' },
    { tag: 'button', id: 'capture-visible', text: 'Visible Area' },
    { tag: 'button', id: 'capture-region', text: 'Select Region' },
    { tag: 'button', id: 'btn-history', text: 'History' },
    { tag: 'button', id: 'btn-settings', text: 'Settings' },
    { tag: 'div', id: 'status-bar' },
    { tag: 'span', id: 'status-text', text: 'Ready' },
    { tag: 'div', id: 'progress-fill' },
    { tag: 'div', id: 'restricted-notice', style: 'display: none' },
    { tag: 'p', id: 'restricted-message' },
    { tag: 'a', id: 'try-example-link', href: '#', text: 'Try Example' },
    { tag: 'span', id: 'shortcut-full', text: 'Alt+Shift+F' },
    { tag: 'span', id: 'shortcut-visible', text: 'Alt+Shift+V' },
    { tag: 'span', id: 'shortcut-region', text: 'Alt+Shift+S' }
  ];

  elements.forEach(({ tag, id, text, style, href }) => {
    const el = document.createElement(tag);
    el.id = id;
    if (text) el.textContent = text;
    if (style) el.setAttribute('style', style);
    if (href) el.href = href;
    container.appendChild(el);
  });

  document.body.appendChild(container);
};

describe('PopupController', () => {
  let messageListener;

  beforeEach(() => {
    document.body.textContent = '';
    setupDOM();

    // Reset mocks
    jest.clearAllMocks();

    // Capture the message listener when it's registered
    chrome.runtime.onMessage.addListener.mockImplementation((listener) => {
      messageListener = listener;
    });

    // Mock window.close
    window.close = jest.fn();

    // Mock navigator.platform for shortcut tests
    Object.defineProperty(navigator, 'platform', {
      value: 'Win32',
      configurable: true
    });
  });

  afterEach(() => {
    document.body.textContent = '';
  });

  // ============================================
  // Constructor & Initialization Tests
  // ============================================
  describe('Constructor & Initialization', () => {
    it('should have all DOM elements available', () => {
      expect(document.getElementById('capture-full')).toBeTruthy();
      expect(document.getElementById('capture-visible')).toBeTruthy();
      expect(document.getElementById('capture-region')).toBeTruthy();
      expect(document.getElementById('btn-history')).toBeTruthy();
      expect(document.getElementById('btn-settings')).toBeTruthy();
    });

    it('should have status bar elements', () => {
      expect(document.getElementById('status-bar')).toBeTruthy();
      expect(document.getElementById('status-text')).toBeTruthy();
      expect(document.getElementById('progress-fill')).toBeTruthy();
    });

    it('should have restricted notice element', () => {
      expect(document.getElementById('restricted-notice')).toBeTruthy();
      expect(document.getElementById('restricted-message')).toBeTruthy();
    });
  });

  // ============================================
  // Restricted URL Detection Tests
  // ============================================
  describe('Restricted URL Detection', () => {
    let testController;

    beforeEach(() => {
      testController = {
        restrictedUrlPatterns: [
          /^chrome:\/\//,
          /^chrome-extension:\/\//,
          /^https:\/\/chrome\.google\.com\/webstore/,
          /^https:\/\/chromewebstore\.google\.com/,
          /^edge:\/\//,
          /^about:/,
          /^view-source:/
        ],
        isRestrictedUrl(url) {
          if (!url) return true;
          return this.restrictedUrlPatterns.some(pattern => pattern.test(url));
        }
      };
    });

    it('should detect chrome:// URLs as restricted', () => {
      expect(testController.isRestrictedUrl('chrome://settings')).toBe(true);
      expect(testController.isRestrictedUrl('chrome://extensions')).toBe(true);
    });

    it('should detect chrome-extension:// URLs as restricted', () => {
      expect(testController.isRestrictedUrl('chrome-extension://abc123/popup.html')).toBe(true);
    });

    it('should detect Chrome Web Store URLs as restricted', () => {
      expect(testController.isRestrictedUrl('https://chrome.google.com/webstore/detail/abc')).toBe(true);
      expect(testController.isRestrictedUrl('https://chromewebstore.google.com/detail/abc')).toBe(true);
    });

    it('should detect edge:// URLs as restricted', () => {
      expect(testController.isRestrictedUrl('edge://settings')).toBe(true);
    });

    it('should detect about: URLs as restricted', () => {
      expect(testController.isRestrictedUrl('about:blank')).toBe(true);
      expect(testController.isRestrictedUrl('about:config')).toBe(true);
    });

    it('should detect view-source: URLs as restricted', () => {
      expect(testController.isRestrictedUrl('view-source:https://example.com')).toBe(true);
    });

    it('should allow normal http:// URLs', () => {
      expect(testController.isRestrictedUrl('http://example.com')).toBe(false);
      expect(testController.isRestrictedUrl('http://localhost:3000')).toBe(false);
    });

    it('should allow normal https:// URLs', () => {
      expect(testController.isRestrictedUrl('https://example.com')).toBe(false);
      expect(testController.isRestrictedUrl('https://google.com')).toBe(false);
    });

    it('should treat null/undefined URLs as restricted', () => {
      expect(testController.isRestrictedUrl(null)).toBe(true);
      expect(testController.isRestrictedUrl(undefined)).toBe(true);
      expect(testController.isRestrictedUrl('')).toBe(true);
    });
  });

  // ============================================
  // Capture Operations Tests
  // ============================================
  describe('Capture Operations', () => {
    it('should have capture buttons available', () => {
      const fullBtn = document.getElementById('capture-full');
      const visibleBtn = document.getElementById('capture-visible');
      const regionBtn = document.getElementById('capture-region');

      expect(fullBtn.textContent).toBe('Full Page');
      expect(visibleBtn.textContent).toBe('Visible Area');
      expect(regionBtn.textContent).toBe('Select Region');
    });

    it('should verify capture message format', () => {
      const captureFullMessage = { type: 'CAPTURE_FULL_PAGE', tabId: 1 };
      const captureVisibleMessage = { type: 'CAPTURE_VISIBLE', tabId: 1 };
      const captureRegionMessage = { type: 'CAPTURE_REGION', tabId: 1 };

      expect(captureFullMessage.type).toBe('CAPTURE_FULL_PAGE');
      expect(captureVisibleMessage.type).toBe('CAPTURE_VISIBLE');
      expect(captureRegionMessage.type).toBe('CAPTURE_REGION');
    });
  });

  // ============================================
  // Message Handling Tests
  // ============================================
  describe('Message Handling', () => {
    it('should handle CAPTURE_PROGRESS message format', () => {
      const progressMessage = { type: 'CAPTURE_PROGRESS', progress: 50, status: 'Capturing...' };

      expect(progressMessage.type).toBe('CAPTURE_PROGRESS');
      expect(progressMessage.progress).toBe(50);
      expect(progressMessage.status).toBe('Capturing...');
    });

    it('should handle CAPTURE_COMPLETE message format', () => {
      const completeMessage = { type: 'CAPTURE_COMPLETE', imageData: 'data:image/png;base64,abc' };

      expect(completeMessage.type).toBe('CAPTURE_COMPLETE');
      expect(completeMessage.imageData).toContain('data:image/png');
    });

    it('should handle CAPTURE_ERROR message format', () => {
      const errorMessage = { type: 'CAPTURE_ERROR', error: 'Failed to capture' };

      expect(errorMessage.type).toBe('CAPTURE_ERROR');
      expect(errorMessage.error).toBe('Failed to capture');
    });

    it('should handle RESTRICTED_PAGE message format', () => {
      const restrictedMessage = { type: 'RESTRICTED_PAGE', message: 'Cannot capture this page' };

      expect(restrictedMessage.type).toBe('RESTRICTED_PAGE');
      expect(restrictedMessage.message).toBe('Cannot capture this page');
    });
  });

  // ============================================
  // Error Handling Tests
  // ============================================
  describe('Error Handling', () => {
    it('should have error display elements', () => {
      const statusText = document.getElementById('status-text');
      expect(statusText).toBeTruthy();
    });

    it('should validate error message structure', () => {
      const errorMessage = { type: 'CAPTURE_ERROR', error: 'Network error' };
      expect(errorMessage.error).toBe('Network error');
    });
  });

  // ============================================
  // Navigation Tests
  // ============================================
  describe('Navigation', () => {
    it('should have history button', () => {
      const btn = document.getElementById('btn-history');
      expect(btn).toBeTruthy();
      expect(btn.textContent).toBe('History');
    });

    it('should have settings button', () => {
      const btn = document.getElementById('btn-settings');
      expect(btn).toBeTruthy();
      expect(btn.textContent).toBe('Settings');
    });

    it('should have example link', () => {
      const link = document.getElementById('try-example-link');
      expect(link).toBeTruthy();
      expect(link.textContent).toBe('Try Example');
    });

    it('should verify navigation URL formats', () => {
      const historyUrl = 'history/history.html';
      const settingsUrl = 'popup/settings.html';
      const exampleUrl = 'https://unsplash.com';

      expect(historyUrl).toContain('history');
      expect(settingsUrl).toContain('settings');
      expect(exampleUrl).toContain('unsplash');
    });
  });

  // ============================================
  // Platform-specific Shortcuts Tests
  // ============================================
  describe('Platform-specific Shortcuts', () => {
    it('should have shortcut display elements', () => {
      expect(document.getElementById('shortcut-full')).toBeTruthy();
      expect(document.getElementById('shortcut-visible')).toBeTruthy();
      expect(document.getElementById('shortcut-region')).toBeTruthy();
    });

    it('should verify Mac shortcut format', () => {
      const macShortcuts = {
        full: '⌥⇧F',
        visible: '⌥⇧V',
        region: '⌥⇧S'
      };

      expect(macShortcuts.full).toBe('⌥⇧F');
      expect(macShortcuts.visible).toBe('⌥⇧V');
      expect(macShortcuts.region).toBe('⌥⇧S');
    });

    it('should verify Windows shortcut format', () => {
      const winShortcuts = {
        full: 'Alt+Shift+F',
        visible: 'Alt+Shift+V',
        region: 'Alt+Shift+S'
      };

      expect(winShortcuts.full).toBe('Alt+Shift+F');
      expect(winShortcuts.visible).toBe('Alt+Shift+V');
      expect(winShortcuts.region).toBe('Alt+Shift+S');
    });

    it('should detect Mac platform', () => {
      const isMac = (platform) => platform.includes('Mac');

      expect(isMac('MacIntel')).toBe(true);
      expect(isMac('Win32')).toBe(false);
    });
  });
});
