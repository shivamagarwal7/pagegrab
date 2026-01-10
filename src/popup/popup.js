// PageGrabb Popup Script

import { ThemeManager } from '../utils/theme.js';

class PopupController {
  constructor() {
    this.captureFullBtn = document.getElementById('capture-full');
    this.captureVisibleBtn = document.getElementById('capture-visible');
    this.captureRegionBtn = document.getElementById('capture-region');
    this.historyBtn = document.getElementById('btn-history');
    this.settingsBtn = document.getElementById('btn-settings');
    this.statusBar = document.getElementById('status-bar');
    this.statusText = document.getElementById('status-text');
    this.progressFill = document.getElementById('progress-fill');
    this.restrictedNotice = document.getElementById('restricted-notice');
    this.restrictedMessage = document.getElementById('restricted-message');
    this.tryExampleLink = document.getElementById('try-example-link');
    this.popupMain = document.querySelector('.popup-main');

    // URLs where script injection is not allowed
    this.restrictedUrlPatterns = [
      /^chrome:\/\//,
      /^chrome-extension:\/\//,
      /^https:\/\/chrome\.google\.com\/webstore/,
      /^https:\/\/chromewebstore\.google\.com/,
      /^edge:\/\//,
      /^about:/,
      /^view-source:/
    ];

    this.init();
  }

  isRestrictedUrl(url) {
    if (!url) return true;
    return this.restrictedUrlPatterns.some(pattern => pattern.test(url));
  }

  init() {
    this.captureFullBtn.addEventListener('click', () => this.captureFullPage());
    this.captureVisibleBtn.addEventListener('click', () => this.captureVisible());
    this.captureRegionBtn.addEventListener('click', () => this.captureRegion());
    this.historyBtn.addEventListener('click', () => this.openHistory());
    this.settingsBtn.addEventListener('click', () => this.openSettings());
    this.tryExampleLink.addEventListener('click', (e) => this.openExamplePage(e));

    // Set platform-specific keyboard shortcuts
    this.updateShortcuts();

    // Check if current tab is restricted on popup open
    this.checkCurrentTab();

    // Listen for progress updates from background
    chrome.runtime.onMessage.addListener((message, _sender, _sendResponse) => {
      if (message.type === 'CAPTURE_PROGRESS') {
        this.updateProgress(message.progress, message.status);
      } else if (message.type === 'CAPTURE_COMPLETE') {
        this.onCaptureComplete(message.imageData);
      } else if (message.type === 'CAPTURE_ERROR') {
        this.onCaptureError(message.error);
      } else if (message.type === 'RESTRICTED_PAGE') {
        this.showRestrictedNotice(message.message);
      }
    });
  }

  async checkCurrentTab() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab && this.isRestrictedUrl(tab.url)) {
        this.showRestrictedNotice("This is a special browser page. Head over to any website and we'll be ready to grab it for you!");
      }
    } catch (error) {
      console.error('Error checking tab:', error);
    }
  }

  updateShortcuts() {
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0 ||
                  navigator.userAgent.toUpperCase().indexOf('MAC') >= 0;

    if (isMac) {
      document.getElementById('shortcut-full').textContent = '⌥⇧F';
      document.getElementById('shortcut-visible').textContent = '⌥⇧V';
      document.getElementById('shortcut-region').textContent = '⌥⇧S';
    }
    // Windows/Linux keeps the default Alt+Shift+X format from HTML
  }

  showRestrictedNotice(message) {
    this.setCapturing(false);
    this.restrictedMessage.textContent = message;
    this.restrictedNotice.style.display = 'flex';
    this.popupMain.classList.add('restricted');
  }

  async captureFullPage() {
    this.setCapturing(true, 'Capturing full page...');
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      chrome.runtime.sendMessage({
        type: 'CAPTURE_FULL_PAGE',
        tabId: tab.id
      });
    } catch (error) {
      this.onCaptureError(error.message);
    }
  }

  async captureVisible() {
    this.setCapturing(true, 'Capturing visible area...');
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      chrome.runtime.sendMessage({
        type: 'CAPTURE_VISIBLE',
        tabId: tab.id
      });
    } catch (error) {
      this.onCaptureError(error.message);
    }
  }

  async captureRegion() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      // Check if page is restricted before closing popup
      if (this.isRestrictedUrl(tab.url)) {
        this.showRestrictedNotice("This is a special browser page. Head over to any website and we'll be ready to grab it for you!");
        return;
      }

      // Close popup and inject selector
      chrome.runtime.sendMessage({
        type: 'CAPTURE_REGION',
        tabId: tab.id
      });
      window.close();
    } catch (error) {
      this.onCaptureError(error.message);
    }
  }

  openHistory() {
    chrome.tabs.create({ url: chrome.runtime.getURL('history/history.html') });
    window.close();
  }

  openSettings() {
    chrome.tabs.create({ url: chrome.runtime.getURL('popup/settings.html') });
    window.close();
  }

  openExamplePage(e) {
    e.preventDefault();
    // Open Unsplash - beautiful high-quality photography
    chrome.tabs.create({ url: 'https://unsplash.com' });
    window.close();
  }

  setCapturing(isCapturing, statusMessage = '') {
    const buttons = [this.captureFullBtn, this.captureVisibleBtn, this.captureRegionBtn];
    buttons.forEach(btn => btn.disabled = isCapturing);

    if (isCapturing) {
      this.statusBar.classList.add('active', 'capturing');
      this.statusText.textContent = statusMessage;
      this.progressFill.style.width = '0%';
    } else {
      this.statusBar.classList.remove('capturing');
    }
  }

  updateProgress(progress, status) {
    this.progressFill.style.width = `${progress}%`;
    if (status) {
      this.statusText.textContent = status;
    }
  }

  onCaptureComplete(_imageData) {
    this.setCapturing(false);
    this.statusBar.classList.add('active');
    this.statusText.textContent = 'Capture complete!';
    this.progressFill.style.width = '100%';

    // Editor is opened by service worker, just close popup
    setTimeout(() => window.close(), 500);
  }

  onCaptureError(error) {
    this.setCapturing(false);
    this.statusBar.classList.add('active');
    this.statusText.textContent = `Error: ${error}`;
    this.statusText.style.color = '#e94560';

    setTimeout(() => {
      this.statusBar.classList.remove('active');
      this.statusText.style.color = '';
    }, 3000);
  }
}

// Initialize popup
document.addEventListener('DOMContentLoaded', () => {
  ThemeManager.init();
  new PopupController();
});
