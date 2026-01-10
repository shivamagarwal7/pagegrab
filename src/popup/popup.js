// PageGrab Popup Script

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

    this.init();
  }

  init() {
    this.captureFullBtn.addEventListener('click', () => this.captureFullPage());
    this.captureVisibleBtn.addEventListener('click', () => this.captureVisible());
    this.captureRegionBtn.addEventListener('click', () => this.captureRegion());
    this.historyBtn.addEventListener('click', () => this.openHistory());
    this.settingsBtn.addEventListener('click', () => this.openSettings());

    // Listen for progress updates from background
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === 'CAPTURE_PROGRESS') {
        this.updateProgress(message.progress, message.status);
      } else if (message.type === 'CAPTURE_COMPLETE') {
        this.onCaptureComplete(message.imageData);
      } else if (message.type === 'CAPTURE_ERROR') {
        this.onCaptureError(message.error);
      }
    });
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

  onCaptureComplete(imageData) {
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
  new PopupController();
});
