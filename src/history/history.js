// PageGrabb History Page

import { StorageManager } from '../utils/storage.js';
import { ExportManager } from '../utils/export.js';
import { ThemeManager } from '../utils/theme.js';

class HistoryController {
  constructor() {
    this.storageManager = new StorageManager();
    this.exportManager = new ExportManager();

    this.screenshots = [];
    this.selectedIds = new Set();
    this.currentPreview = null;
    this.settings = { maxHistory: 100 };

    this.grid = document.getElementById('screenshots-grid');
    this.emptyState = document.getElementById('empty-state');
    this.loadingState = document.getElementById('loading-state');
    this.searchInput = document.getElementById('search-input');

    this.init();
  }

  async init() {
    await this.loadSettings();
    await this.loadScreenshots();
    await this.updateStorageInfo();
    this.bindEvents();
  }

  async loadSettings() {
    const defaults = { maxHistory: 100 };
    const result = await chrome.storage.local.get('settings');
    this.settings = { ...defaults, ...result.settings };
  }

  async loadScreenshots() {
    this.showLoading(true);

    try {
      this.screenshots = await this.storageManager.getHistory(100);
      this.renderScreenshots(this.screenshots);
    } catch (error) {
      console.error('Failed to load screenshots:', error);
    }

    this.showLoading(false);
  }

  renderScreenshots(screenshots) {
    this.grid.innerHTML = '';

    if (screenshots.length === 0) {
      this.emptyState.style.display = 'flex';
      this.grid.style.display = 'none';
    } else {
      this.emptyState.style.display = 'none';
      this.grid.style.display = 'grid';

      screenshots.forEach(screenshot => {
        const card = this.createScreenshotCard(screenshot);
        this.grid.appendChild(card);
      });
    }

    document.getElementById('screenshot-count').textContent =
      `${screenshots.length} screenshot${screenshots.length !== 1 ? 's' : ''}`;
  }

  createScreenshotCard(screenshot) {
    const card = document.createElement('div');
    card.className = 'screenshot-card';
    card.dataset.id = screenshot.id;

    const date = new Date(screenshot.timestamp);
    const formattedDate = date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
    const fileSize = this.formatFileSize(screenshot.fileSize);

    // Use DOM methods instead of innerHTML to prevent XSS
    const checkbox = document.createElement('div');
    checkbox.className = 'card-checkbox';
    checkbox.dataset.id = screenshot.id;

    const img = document.createElement('img');
    img.className = 'card-thumbnail';
    img.loading = 'lazy';
    // Validate thumbnail is a data URL to prevent javascript: URLs
    if (screenshot.thumbnail && screenshot.thumbnail.startsWith('data:image/')) {
      img.src = screenshot.thumbnail;
    }
    img.alt = screenshot.title || 'Screenshot'; // Safe: alt is set via property, not attribute

    const info = document.createElement('div');
    info.className = 'card-info';

    const title = document.createElement('div');
    title.className = 'card-title';
    title.textContent = screenshot.title || 'Untitled'; // Safe: textContent auto-escapes

    const url = document.createElement('div');
    url.className = 'card-url';
    url.textContent = screenshot.url || ''; // Safe: textContent auto-escapes

    const meta = document.createElement('div');
    meta.className = 'card-meta';

    const typeSpan = document.createElement('span');
    typeSpan.className = 'card-type';
    // Validate captureType is one of expected values
    const validTypes = ['visible', 'fullPage', 'region'];
    typeSpan.textContent = validTypes.includes(screenshot.captureType)
      ? screenshot.captureType
      : 'unknown';

    const dateSpan = document.createElement('span');
    dateSpan.textContent = formattedDate;

    const sizeSpan = document.createElement('span');
    sizeSpan.textContent = fileSize;

    meta.appendChild(typeSpan);
    meta.appendChild(dateSpan);
    meta.appendChild(sizeSpan);

    info.appendChild(title);
    info.appendChild(url);
    info.appendChild(meta);

    card.appendChild(checkbox);
    card.appendChild(img);
    card.appendChild(info);

    return card;
  }

  bindEvents() {
    // Search
    this.searchInput.addEventListener('input', (e) => {
      this.handleSearch(e.target.value);
    });

    // Grid clicks
    this.grid.addEventListener('click', (e) => {
      const checkbox = e.target.closest('.card-checkbox');
      if (checkbox) {
        this.toggleSelection(parseInt(checkbox.dataset.id));
        return;
      }

      const thumbnail = e.target.closest('.card-thumbnail');
      if (thumbnail) {
        const card = thumbnail.closest('.screenshot-card');
        this.openPreview(parseInt(card.dataset.id));
      }
    });

    // Select all
    document.getElementById('btn-select-all').addEventListener('click', () => {
      this.toggleSelectAll();
    });

    // Delete selected
    document.getElementById('btn-delete-selected').addEventListener('click', () => {
      this.showConfirmDialog(
        'Delete Selected',
        `Are you sure you want to delete ${this.selectedIds.size} screenshot(s)?`,
        () => this.deleteSelected()
      );
    });

    // Clear all
    document.getElementById('btn-clear-all').addEventListener('click', () => {
      this.showConfirmDialog(
        'Clear All History',
        'Are you sure you want to delete all screenshots? This cannot be undone.',
        () => this.clearAll()
      );
    });

    // Preview modal
    document.getElementById('modal-overlay').addEventListener('click', () => this.closePreview());
    document.getElementById('preview-close').addEventListener('click', () => this.closePreview());
    document.getElementById('preview-edit').addEventListener('click', () => this.editPreview());
    document.getElementById('preview-download').addEventListener('click', () => this.downloadPreview());
    document.getElementById('preview-delete').addEventListener('click', () => {
      this.showConfirmDialog(
        'Delete Screenshot',
        'Are you sure you want to delete this screenshot?',
        () => this.deletePreview()
      );
    });

    // Confirm dialog
    document.getElementById('confirm-cancel').addEventListener('click', () => this.hideConfirmDialog());

    // Keyboard
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closePreview();
        this.hideConfirmDialog();
      }
    });
  }

  async handleSearch(query) {
    if (!query.trim()) {
      this.renderScreenshots(this.screenshots);
      return;
    }

    const results = await this.storageManager.searchHistory(query);
    this.renderScreenshots(results);
  }

  toggleSelection(id) {
    const card = this.grid.querySelector(`[data-id="${id}"]`);
    const checkbox = card.querySelector('.card-checkbox');

    if (this.selectedIds.has(id)) {
      this.selectedIds.delete(id);
      card.classList.remove('selected');
      checkbox.classList.remove('checked');
    } else {
      this.selectedIds.add(id);
      card.classList.add('selected');
      checkbox.classList.add('checked');
    }

    this.updateDeleteButton();
  }

  toggleSelectAll() {
    const allSelected = this.selectedIds.size === this.screenshots.length;

    this.screenshots.forEach(screenshot => {
      const card = this.grid.querySelector(`[data-id="${screenshot.id}"]`);
      const checkbox = card.querySelector('.card-checkbox');

      if (allSelected) {
        this.selectedIds.delete(screenshot.id);
        card.classList.remove('selected');
        checkbox.classList.remove('checked');
      } else {
        this.selectedIds.add(screenshot.id);
        card.classList.add('selected');
        checkbox.classList.add('checked');
      }
    });

    this.updateDeleteButton();
  }

  updateDeleteButton() {
    const btn = document.getElementById('btn-delete-selected');
    btn.disabled = this.selectedIds.size === 0;
  }

  async deleteSelected() {
    const ids = Array.from(this.selectedIds);
    await this.storageManager.deleteMultiple(ids);

    this.selectedIds.clear();
    this.updateDeleteButton();
    await this.loadScreenshots();
    await this.updateStorageInfo();
    this.hideConfirmDialog();
  }

  async clearAll() {
    await this.storageManager.clearHistory();
    this.selectedIds.clear();
    await this.loadScreenshots();
    await this.updateStorageInfo();
    this.hideConfirmDialog();
  }

  async openPreview(id) {
    const screenshot = await this.storageManager.getScreenshot(id);
    if (!screenshot) return;

    this.currentPreview = screenshot;

    const modal = document.getElementById('preview-modal');
    const image = document.getElementById('preview-image');
    const title = document.getElementById('preview-title');
    const url = document.getElementById('preview-url');
    const date = document.getElementById('preview-date');

    image.src = screenshot.imageData;
    title.textContent = screenshot.title;
    url.textContent = screenshot.url;

    const dateObj = new Date(screenshot.timestamp);
    date.textContent = dateObj.toLocaleString();

    modal.classList.add('active');
  }

  closePreview() {
    document.getElementById('preview-modal').classList.remove('active');
    this.currentPreview = null;
  }

  async editPreview() {
    if (!this.currentPreview) return;

    await chrome.storage.local.set({
      pendingEdit: {
        imageData: this.currentPreview.imageData,
        metadata: {
          url: this.currentPreview.url,
          title: this.currentPreview.title,
          captureType: this.currentPreview.captureType,
          timestamp: this.currentPreview.timestamp
        }
      }
    });

    chrome.tabs.create({ url: chrome.runtime.getURL('editor/editor.html') });
  }

  async downloadPreview() {
    if (!this.currentPreview) return;

    const blob = await this.exportManager.exportAsPng(this.currentPreview.imageData);
    const filename = this.exportManager.generateFilename('pagegrabb', 'png');
    this.exportManager.downloadBlob(blob, filename);
  }

  async deletePreview() {
    if (!this.currentPreview) return;

    await this.storageManager.deleteFromHistory(this.currentPreview.id);
    this.closePreview();
    await this.loadScreenshots();
    await this.updateStorageInfo();
    this.hideConfirmDialog();
  }

  showConfirmDialog(title, message, onConfirm) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    document.getElementById('confirm-modal').classList.add('active');

    const confirmBtn = document.getElementById('confirm-ok');
    const newBtn = confirmBtn.cloneNode(true);
    confirmBtn.parentNode.replaceChild(newBtn, confirmBtn);
    newBtn.addEventListener('click', onConfirm);
  }

  hideConfirmDialog() {
    document.getElementById('confirm-modal').classList.remove('active');
  }

  async updateStorageInfo() {
    const { totalSize } = await this.storageManager.getStorageUsage();
    const maxSizeMB = this.settings.maxHistory || 500;
    const maxSize = maxSizeMB * 1024 * 1024;

    document.getElementById('storage-used').textContent = this.formatFileSize(totalSize);
    document.getElementById('storage-limit').textContent = maxSizeMB >= 1000 ? '1 GB' : maxSizeMB + ' MB';
    document.getElementById('storage-fill').style.width = `${(totalSize / maxSize) * 100}%`;
  }

  showLoading(show) {
    this.loadingState.style.display = show ? 'flex' : 'none';
    if (show) {
      this.grid.style.display = 'none';
      this.emptyState.style.display = 'none';
    }
  }

  formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  ThemeManager.init();
  new HistoryController();
});
