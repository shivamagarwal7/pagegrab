// PageGrabb Settings Page

import { StorageManager } from '../utils/storage.js';
import { CloudManager } from '../utils/cloud.js';
import { ThemeManager } from '../utils/theme.js';

class SettingsController {
  constructor() {
    this.storageManager = new StorageManager();
    this.cloudManager = new CloudManager();
    this.settings = {};

    this.init();
  }

  async init() {
    try {
      await this.loadSettings();
    } catch (error) {
      console.error('Failed to load settings:', error);
    }

    try {
      await this.initTheme();
    } catch (error) {
      console.error('Failed to init theme:', error);
    }

    // Bind events first so UI is interactive even if storage fails
    this.bindEvents();
    this.updateUI();
    this.updateKeymap();

    try {
      await this.updateStorageInfo();
    } catch (error) {
      console.error('Failed to update storage info:', error);
    }

    // Check if already connected to Google Drive
    try {
      await this.checkDriveConnection();
    } catch (error) {
      console.error('Failed to check Drive connection:', error);
    }
  }

  async checkDriveConnection() {
    try {
      // Try to get auth token without user interaction
      const token = await new Promise((resolve, reject) => {
        chrome.identity.getAuthToken({ interactive: false }, (token) => {
          if (chrome.runtime.lastError || !token) {
            resolve(null);
          } else {
            resolve(token);
          }
        });
      });

      if (token) {
        // User is connected, update UI
        this.cloudManager.accessToken = token;
        const userInfo = await this.cloudManager.getUserInfo();
        document.getElementById('cloud-account').textContent = userInfo.email;
        document.getElementById('btn-connect-drive').textContent = 'Disconnect';
        document.getElementById('drive-folder-info').style.display = 'flex';
      }
    } catch (error) {
      // Not connected or error - leave as default
      console.log('Not connected to Drive:', error.message);
    }
  }

  async initTheme() {
    const preference = await ThemeManager.init();
    this.updateThemeButtons(preference);
  }

  updateThemeButtons(preference) {
    document.querySelectorAll('.theme-option').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.theme === preference);
    });
  }

  async setTheme(preference) {
    try {
      await ThemeManager.setPreference(preference);
    } catch (error) {
      console.error('Failed to set theme:', error);
    }
    this.updateThemeButtons(preference);
  }

  async loadSettings() {
    const defaults = {
      defaultFormat: 'png',
      jpegQuality: 90,
      autoSaveHistory: true,
      captureDelay: 0,
      scrollDelay: 500,
      hideFixed: true,
      autoCopyLink: true,
      maxHistory: 100
    };

    const result = await chrome.storage.local.get('settings');
    this.settings = { ...defaults, ...result.settings };
  }

  async saveSettings() {
    await chrome.storage.local.set({ settings: this.settings });
    this.showNotification('Settings saved!');
  }

  bindEvents() {
    // Theme options
    document.querySelectorAll('.theme-option').forEach(btn => {
      btn.addEventListener('click', () => {
        this.setTheme(btn.dataset.theme);
      });
    });

    // Format
    document.getElementById('default-format').addEventListener('change', (e) => {
      this.settings.defaultFormat = e.target.value;
    });

    // JPEG quality
    const jpegQuality = document.getElementById('jpeg-quality');
    jpegQuality.addEventListener('input', (e) => {
      this.settings.jpegQuality = parseInt(e.target.value);
      document.getElementById('jpeg-quality-value').textContent = e.target.value + '%';
    });

    // Auto-save history
    document.getElementById('auto-save-history').addEventListener('change', (e) => {
      this.settings.autoSaveHistory = e.target.checked;
    });

    // Capture delay
    document.getElementById('capture-delay').addEventListener('change', (e) => {
      this.settings.captureDelay = parseInt(e.target.value);
    });

    // Scroll delay
    document.getElementById('scroll-delay').addEventListener('change', (e) => {
      this.settings.scrollDelay = parseInt(e.target.value);
    });

    // Hide fixed elements
    document.getElementById('hide-fixed').addEventListener('change', (e) => {
      this.settings.hideFixed = e.target.checked;
    });

    // Google Drive connect/disconnect
    document.getElementById('btn-connect-drive').addEventListener('click', () => {
      this.toggleDriveConnection();
    });

    // Auto-copy link
    document.getElementById('auto-copy-link').addEventListener('change', (e) => {
      this.settings.autoCopyLink = e.target.checked;
    });

    // Max history - update display immediately when changed
    document.getElementById('max-history').addEventListener('change', (e) => {
      this.settings.maxHistory = parseInt(e.target.value);
      this.updateStorageInfo();
    });

    // Clear history
    document.getElementById('btn-clear-history').addEventListener('click', () => {
      this.clearHistory();
    });

    // Reset defaults
    document.getElementById('btn-reset').addEventListener('click', () => {
      this.resetDefaults();
    });

    // Save settings
    document.getElementById('btn-save').addEventListener('click', () => {
      this.saveSettings();
    });
  }

  updateUI() {
    document.getElementById('default-format').value = this.settings.defaultFormat;
    document.getElementById('jpeg-quality').value = this.settings.jpegQuality;
    document.getElementById('jpeg-quality-value').textContent = this.settings.jpegQuality + '%';
    document.getElementById('auto-save-history').checked = this.settings.autoSaveHistory;
    document.getElementById('capture-delay').value = this.settings.captureDelay;
    document.getElementById('scroll-delay').value = this.settings.scrollDelay;
    document.getElementById('hide-fixed').checked = this.settings.hideFixed;
    document.getElementById('auto-copy-link').checked = this.settings.autoCopyLink;
    document.getElementById('max-history').value = this.settings.maxHistory;
  }

  updateKeymap() {
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0 ||
                  navigator.userAgent.toUpperCase().indexOf('MAC') >= 0;

    if (isMac) {
      // Mac: Use symbols ⌥ (Option) and ⇧ (Shift)
      document.getElementById('key-fullpage').textContent = '⌥⇧F';
      document.getElementById('key-visible').textContent = '⌥⇧V';
      document.getElementById('key-region').textContent = '⌥⇧S';
    } else {
      // Windows/Linux: Use text labels
      document.getElementById('key-fullpage').textContent = 'Alt+Shift+F';
      document.getElementById('key-visible').textContent = 'Alt+Shift+V';
      document.getElementById('key-region').textContent = 'Alt+Shift+S';
    }
  }

  async toggleDriveConnection() {
    const btn = document.getElementById('btn-connect-drive');
    const isConnected = btn.textContent === 'Disconnect';

    if (isConnected) {
      await this.disconnectDrive();
    } else {
      await this.connectDrive();
    }
  }

  async connectDrive() {
    const btn = document.getElementById('btn-connect-drive');
    btn.textContent = 'Connecting...';
    btn.disabled = true;

    try {
      await this.cloudManager.authenticate();
      const userInfo = await this.cloudManager.getUserInfo();

      document.getElementById('cloud-account').textContent = userInfo.email;
      document.getElementById('drive-folder-info').style.display = 'flex';
      btn.textContent = 'Disconnect';
    } catch (error) {
      console.error('Drive connection failed:', error);
      document.getElementById('cloud-account').textContent = 'Connection failed';
      btn.textContent = 'Retry';
    }

    btn.disabled = false;
  }

  async disconnectDrive() {
    const btn = document.getElementById('btn-connect-drive');
    btn.textContent = 'Disconnecting...';
    btn.disabled = true;

    try {
      await this.cloudManager.revokeToken();
      document.getElementById('cloud-account').textContent = 'Not connected';
      document.getElementById('drive-folder-info').style.display = 'none';
      btn.textContent = 'Connect';
    } catch (error) {
      console.error('Drive disconnect failed:', error);
      btn.textContent = 'Disconnect';
    }

    btn.disabled = false;
  }

  async updateStorageInfo() {
    try {
      const { totalSize } = await this.storageManager.getStorageUsage();
      const maxBytes = this.settings.maxHistory * 1024 * 1024;

      document.getElementById('storage-used').textContent = this.formatFileSize(totalSize);
      document.getElementById('storage-limit').textContent = this.settings.maxHistory + ' MB';
      document.getElementById('storage-fill').style.width = `${(totalSize / maxBytes) * 100}%`;
    } catch (error) {
      console.error('Failed to get storage info:', error);
    }
  }

  async clearHistory() {
    if (confirm('Are you sure you want to delete all screenshots from history?')) {
      await this.storageManager.clearHistory();
      await this.updateStorageInfo();
      this.showNotification('History cleared!');
    }
  }

  async resetDefaults() {
    if (confirm('Reset all settings to default values?')) {
      this.settings = {
        defaultFormat: 'png',
        jpegQuality: 90,
        autoSaveHistory: true,
        captureDelay: 0,
        scrollDelay: 500,
        hideFixed: true,
        autoCopyLink: true,
        maxHistory: 100
      };

      this.updateUI();
      await this.saveSettings();
    }
  }

  showNotification(message) {
    // Simple notification - could be enhanced with toast component
    const btn = document.getElementById('btn-save');
    const originalText = btn.textContent;
    btn.textContent = message;
    setTimeout(() => {
      btn.textContent = originalText;
    }, 2000);
  }

  formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  new SettingsController();
});
