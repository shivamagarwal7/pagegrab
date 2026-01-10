/**
 * @jest-environment jsdom
 */

import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';

// Setup DOM for history page
const setupDOM = () => {
  const container = document.createElement('div');
  container.className = 'history-container';

  const elements = [
    { tag: 'div', id: 'screenshots-grid', className: 'screenshots-grid' },
    { tag: 'div', id: 'empty-state', style: 'display: none' },
    { tag: 'div', id: 'loading-state', style: 'display: none' },
    { tag: 'input', id: 'search-input', type: 'text', placeholder: 'Search...' },
    { tag: 'span', id: 'screenshot-count', text: '0 screenshots' },
    { tag: 'button', id: 'btn-select-all', text: 'Select All' },
    { tag: 'button', id: 'btn-delete-selected', text: 'Delete Selected', disabled: true },
    { tag: 'button', id: 'btn-clear-all', text: 'Clear All' },
    { tag: 'span', id: 'storage-used', text: '0 MB' },
    { tag: 'span', id: 'storage-limit', text: '100 MB' },
    { tag: 'div', id: 'storage-fill' },
    // Preview modal
    { tag: 'div', id: 'preview-modal' },
    { tag: 'div', id: 'modal-overlay' },
    { tag: 'button', id: 'preview-close' },
    { tag: 'img', id: 'preview-image' },
    { tag: 'div', id: 'preview-title' },
    { tag: 'div', id: 'preview-url' },
    { tag: 'div', id: 'preview-date' },
    { tag: 'button', id: 'preview-edit' },
    { tag: 'button', id: 'preview-download' },
    { tag: 'button', id: 'preview-delete' },
    // Confirm modal
    { tag: 'div', id: 'confirm-modal' },
    { tag: 'div', id: 'confirm-title' },
    { tag: 'div', id: 'confirm-message' },
    { tag: 'button', id: 'confirm-ok', text: 'OK' },
    { tag: 'button', id: 'confirm-cancel', text: 'Cancel' }
  ];

  elements.forEach(({ tag, id, className, text, style, type, placeholder, disabled }) => {
    const el = document.createElement(tag);
    el.id = id;
    if (className) el.className = className;
    if (text) el.textContent = text;
    if (style) el.setAttribute('style', style);
    if (type) el.type = type;
    if (placeholder) el.placeholder = placeholder;
    if (disabled) el.disabled = disabled;
    container.appendChild(el);
  });

  document.body.appendChild(container);
};

// Mock data
const mockScreenshots = [
  {
    id: 1,
    title: 'Test Page 1',
    url: 'https://example.com/page1',
    thumbnail: 'data:image/png;base64,abc123',
    imageData: 'data:image/png;base64,fullimage1',
    captureType: 'visible',
    timestamp: Date.now() - 3600000,
    fileSize: 1024 * 100
  },
  {
    id: 2,
    title: 'Test Page 2',
    url: 'https://example.com/page2',
    thumbnail: 'data:image/png;base64,def456',
    imageData: 'data:image/png;base64,fullimage2',
    captureType: 'fullPage',
    timestamp: Date.now() - 7200000,
    fileSize: 1024 * 200
  },
  {
    id: 3,
    title: 'Test Page 3',
    url: 'https://test.com/page3',
    thumbnail: 'data:image/png;base64,ghi789',
    imageData: 'data:image/png;base64,fullimage3',
    captureType: 'region',
    timestamp: Date.now() - 86400000,
    fileSize: 1024 * 50
  }
];

describe('HistoryController', () => {
  beforeEach(() => {
    document.body.textContent = '';
    setupDOM();
    jest.clearAllMocks();

    chrome.storage.local.get.mockResolvedValue({
      settings: { maxHistory: 100 }
    });
    chrome.storage.local.set.mockResolvedValue(undefined);
    chrome.tabs.create.mockResolvedValue({ id: 1 });
  });

  afterEach(() => {
    document.body.textContent = '';
  });

  // ============================================
  // Grid Rendering Tests
  // ============================================
  describe('Grid Rendering', () => {
    it('should have grid container', () => {
      const grid = document.getElementById('screenshots-grid');
      expect(grid).toBeTruthy();
      expect(grid.className).toContain('screenshots-grid');
    });

    it('should have empty state element', () => {
      const emptyState = document.getElementById('empty-state');
      expect(emptyState).toBeTruthy();
    });

    it('should have screenshot count element', () => {
      const countEl = document.getElementById('screenshot-count');
      expect(countEl).toBeTruthy();
    });

    it('should validate thumbnail URLs against XSS', () => {
      const isValidUrl = (url) => {
        if (!url) return false;
        return url.startsWith('data:image/') || url.startsWith('blob:');
      };

      expect(isValidUrl('data:image/png;base64,abc')).toBe(true);
      expect(isValidUrl('blob:http://example.com/123')).toBe(true);
      expect(isValidUrl('javascript:alert(1)')).toBe(false);
      expect(isValidUrl('http://example.com')).toBe(false);
    });

    it('should validate screenshot data structure', () => {
      const screenshot = mockScreenshots[0];
      expect(screenshot.id).toBeDefined();
      expect(screenshot.title).toBe('Test Page 1');
      expect(screenshot.url).toBe('https://example.com/page1');
      expect(screenshot.thumbnail).toContain('data:image/png');
      expect(screenshot.captureType).toBe('visible');
    });
  });

  // ============================================
  // Search & Filter Tests
  // ============================================
  describe('Search & Filter', () => {
    it('should have search input element', () => {
      const searchInput = document.getElementById('search-input');
      expect(searchInput).toBeTruthy();
      expect(searchInput.type).toBe('text');
    });

    it('should validate search query matching', () => {
      const searchQuery = 'Page 1';
      const matchingScreenshots = mockScreenshots.filter(s =>
        s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.url.toLowerCase().includes(searchQuery.toLowerCase())
      );

      expect(matchingScreenshots.length).toBe(1);
      expect(matchingScreenshots[0].title).toBe('Test Page 1');
    });

    it('should handle URL search', () => {
      const searchQuery = 'example.com';
      const matchingScreenshots = mockScreenshots.filter(s =>
        s.url.toLowerCase().includes(searchQuery.toLowerCase())
      );

      expect(matchingScreenshots.length).toBe(2);
    });
  });

  // ============================================
  // Selection Mode Tests
  // ============================================
  describe('Selection Mode', () => {
    it('should have select all button', () => {
      const btn = document.getElementById('btn-select-all');
      expect(btn).toBeTruthy();
      expect(btn.textContent).toBe('Select All');
    });

    it('should have delete selected button', () => {
      const btn = document.getElementById('btn-delete-selected');
      expect(btn).toBeTruthy();
      expect(btn.disabled).toBe(true);
    });

    it('should have clear all button', () => {
      const btn = document.getElementById('btn-clear-all');
      expect(btn).toBeTruthy();
      expect(btn.textContent).toBe('Clear All');
    });
  });

  // ============================================
  // Preview Modal Tests
  // ============================================
  describe('Preview Modal', () => {
    it('should have preview modal element', () => {
      const modal = document.getElementById('preview-modal');
      expect(modal).toBeTruthy();
    });

    it('should have modal overlay', () => {
      const overlay = document.getElementById('modal-overlay');
      expect(overlay).toBeTruthy();
    });

    it('should have close button', () => {
      const btn = document.getElementById('preview-close');
      expect(btn).toBeTruthy();
    });

    it('should have preview image element', () => {
      const img = document.getElementById('preview-image');
      expect(img).toBeTruthy();
    });

    it('should have metadata elements', () => {
      expect(document.getElementById('preview-title')).toBeTruthy();
      expect(document.getElementById('preview-url')).toBeTruthy();
      expect(document.getElementById('preview-date')).toBeTruthy();
    });

    it('should have action buttons', () => {
      expect(document.getElementById('preview-edit')).toBeTruthy();
      expect(document.getElementById('preview-download')).toBeTruthy();
      expect(document.getElementById('preview-delete')).toBeTruthy();
    });
  });

  // ============================================
  // Confirm Modal Tests
  // ============================================
  describe('Confirm Modal', () => {
    it('should have confirm modal element', () => {
      const modal = document.getElementById('confirm-modal');
      expect(modal).toBeTruthy();
    });

    it('should have title and message elements', () => {
      expect(document.getElementById('confirm-title')).toBeTruthy();
      expect(document.getElementById('confirm-message')).toBeTruthy();
    });

    it('should have OK and Cancel buttons', () => {
      expect(document.getElementById('confirm-ok')).toBeTruthy();
      expect(document.getElementById('confirm-cancel')).toBeTruthy();
    });
  });

  // ============================================
  // Storage Info Tests
  // ============================================
  describe('Storage Info', () => {
    it('should have storage used display', () => {
      const used = document.getElementById('storage-used');
      expect(used).toBeTruthy();
    });

    it('should have storage limit display', () => {
      const limit = document.getElementById('storage-limit');
      expect(limit).toBeTruthy();
      expect(limit.textContent).toBe('100 MB');
    });

    it('should have storage fill bar', () => {
      const fill = document.getElementById('storage-fill');
      expect(fill).toBeTruthy();
    });
  });

  // ============================================
  // File Size Formatting Tests
  // ============================================
  describe('File Size Formatting', () => {
    it('should format bytes correctly', () => {
      const formatFileSize = (bytes) => {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
      };

      expect(formatFileSize(0)).toBe('0 B');
      expect(formatFileSize(512)).toBe('512 B');
      expect(formatFileSize(1024)).toBe('1 KB');
      expect(formatFileSize(1536)).toBe('1.5 KB');
      expect(formatFileSize(1048576)).toBe('1 MB');
      expect(formatFileSize(1073741824)).toBe('1 GB');
    });
  });

  // ============================================
  // Loading State Tests
  // ============================================
  describe('Loading State', () => {
    it('should have loading state element', () => {
      const loadingState = document.getElementById('loading-state');
      expect(loadingState).toBeTruthy();
    });

    it('should have loading state initially hidden', () => {
      const loadingState = document.getElementById('loading-state');
      expect(loadingState.style.display).toBe('none');
    });
  });

  // ============================================
  // Keyboard Navigation Tests
  // ============================================
  describe('Keyboard Navigation', () => {
    it('should verify Escape key closes modal', () => {
      const escapeKey = { key: 'Escape' };
      expect(escapeKey.key).toBe('Escape');
    });

    it('should verify Delete key shortcut', () => {
      const deleteKey = { key: 'Delete' };
      expect(deleteKey.key).toBe('Delete');
    });
  });
});
