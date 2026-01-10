// PageGrab Settings Page

import { StorageManager } from '../utils/storage.js';
import { CloudManager } from '../utils/cloud.js';

class SettingsController {
  constructor() {
    this.storageManager = new StorageManager();
    this.cloudManager = new CloudManager();
    this.settings = {};

    this.init();
  }

  async init() {
    await this.loadSettings();
    await this.updateStorageInfo();
    this.bindEvents();
    this.updateUI();
  }

  async loadSettings() {
    const defaults = {
      defaultFormat: 'png',
      jpegQuality: 90,
      autoSaveHistory: true,
      captureDelay: 0,
      scrollDelay: 500,
      hideFixed: true,
      driveFolder: '',
      autoCopyLink: true,
      maxHistory: 500
    };

    const result = await chrome.storage.local.get('settings');
    this.settings = { ...defaults, ...result.settings };
  }

  async saveSettings() {
    await chrome.storage.local.set({ settings: this.settings });
    this.showNotification('Settings saved!');
  }

  bindEvents() {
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

    // Google Drive connect
    document.getElementById('btn-connect-drive').addEventListener('click', () => {
      this.connectDrive();
    });

    // Auto-copy link
    document.getElementById('auto-copy-link').addEventListener('change', (e) => {
      this.settings.autoCopyLink = e.target.checked;
    });

    // Max history
    document.getElementById('max-history').addEventListener('change', (e) => {
      this.settings.maxHistory = parseInt(e.target.value);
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

  async connectDrive() {
    const btn = document.getElementById('btn-connect-drive');
    btn.textContent = 'Connecting...';
    btn.disabled = true;

    try {
      await this.cloudManager.authenticate();
      const userInfo = await this.cloudManager.getUserInfo();

      document.getElementById('cloud-account').textContent = userInfo.email;
      btn.textContent = 'Disconnect';

      // Load folders
      await this.loadDriveFolders();
    } catch (error) {
      console.error('Drive connection failed:', error);
      document.getElementById('cloud-account').textContent = 'Connection failed';
      btn.textContent = 'Retry';
    }

    btn.disabled = false;
  }

  async loadDriveFolders() {
    try {
      const folders = await this.cloudManager.listFolders();
      const select = document.getElementById('drive-folder');
      select.disabled = false;

      // Clear and add options
      select.innerHTML = '<option value="">Root folder</option>';
      folders.forEach(folder => {
        const option = document.createElement('option');
        option.value = folder.id;
        option.textContent = folder.name;
        select.appendChild(option);
      });

      select.value = this.settings.driveFolder;
    } catch (error) {
      console.error('Failed to load folders:', error);
    }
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
        driveFolder: '',
        autoCopyLink: true,
        maxHistory: 500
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
