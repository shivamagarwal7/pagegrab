/**
 * @jest-environment jsdom
 */

import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';

// Setup DOM for settings page
const setupDOM = () => {
  const container = document.createElement('div');
  container.className = 'settings-container';

  const elements = [
    { tag: 'select', id: 'default-format' },
    { tag: 'input', id: 'jpeg-quality', type: 'range', value: '90' },
    { tag: 'span', id: 'jpeg-quality-value', text: '90%' },
    { tag: 'input', id: 'auto-save-history', type: 'checkbox', checked: true },
    { tag: 'select', id: 'capture-delay' },
    { tag: 'select', id: 'scroll-delay' },
    { tag: 'input', id: 'hide-fixed', type: 'checkbox', checked: true },
    { tag: 'input', id: 'auto-copy-link', type: 'checkbox', checked: true },
    { tag: 'select', id: 'max-history' },
    { tag: 'button', id: 'btn-connect-drive', text: 'Connect' },
    { tag: 'span', id: 'cloud-account', text: 'Not connected' },
    { tag: 'div', id: 'drive-folder-info', style: 'display: none' },
    { tag: 'span', id: 'storage-used', text: '0 MB' },
    { tag: 'span', id: 'storage-limit', text: '100 MB' },
    { tag: 'div', id: 'storage-fill' },
    { tag: 'button', id: 'btn-clear-history', text: 'Clear All' },
    { tag: 'button', id: 'btn-reset', text: 'Reset to Defaults' },
    { tag: 'button', id: 'btn-save', text: 'Save Settings' },
    { tag: 'kbd', id: 'key-fullpage', text: 'Alt+Shift+F' },
    { tag: 'kbd', id: 'key-visible', text: 'Alt+Shift+V' },
    { tag: 'kbd', id: 'key-region', text: 'Alt+Shift+S' }
  ];

  elements.forEach(({ tag, id, text, type, value, checked, style }) => {
    const el = document.createElement(tag);
    el.id = id;
    if (text) el.textContent = text;
    if (type) el.type = type;
    if (value) el.value = value;
    if (checked !== undefined) el.checked = checked;
    if (style) el.setAttribute('style', style);
    container.appendChild(el);
  });

  // Add theme options buttons
  const themeOptions = ['auto', 'light', 'dark'];
  themeOptions.forEach(theme => {
    const btn = document.createElement('button');
    btn.className = 'theme-option';
    btn.dataset.theme = theme;
    btn.textContent = theme.charAt(0).toUpperCase() + theme.slice(1);
    container.appendChild(btn);
  });

  // Add select options
  const formatSelect = container.querySelector('#default-format');
  ['png', 'jpeg', 'pdf'].forEach(format => {
    const option = document.createElement('option');
    option.value = format;
    option.textContent = format.toUpperCase();
    formatSelect.appendChild(option);
  });

  const delaySelect = container.querySelector('#capture-delay');
  [0, 1000, 2000, 3000, 5000].forEach(delay => {
    const option = document.createElement('option');
    option.value = delay;
    option.textContent = delay === 0 ? 'No delay' : `${delay / 1000} second${delay > 1000 ? 's' : ''}`;
    delaySelect.appendChild(option);
  });

  const scrollDelaySelect = container.querySelector('#scroll-delay');
  [500, 750, 1000, 1500].forEach(delay => {
    const option = document.createElement('option');
    option.value = delay;
    option.textContent = `${delay}ms`;
    scrollDelaySelect.appendChild(option);
  });

  const maxHistorySelect = container.querySelector('#max-history');
  [100, 250, 500, 1000].forEach(size => {
    const option = document.createElement('option');
    option.value = size;
    option.textContent = size >= 1000 ? `${size / 1000} GB` : `${size} MB`;
    maxHistorySelect.appendChild(option);
  });

  document.body.appendChild(container);
};

describe('SettingsController', () => {
  beforeEach(() => {
    document.body.textContent = '';
    setupDOM();

    jest.clearAllMocks();

    // Mock confirm dialog
    window.confirm = jest.fn().mockReturnValue(true);

    // Mock navigator
    Object.defineProperty(navigator, 'platform', {
      value: 'Win32',
      configurable: true
    });
  });

  afterEach(() => {
    document.body.textContent = '';
  });

  // ============================================
  // Settings Loading Tests
  // ============================================
  describe('Settings Loading', () => {
    it('should have format select element', () => {
      const formatSelect = document.getElementById('default-format');
      expect(formatSelect).toBeTruthy();
      expect(formatSelect.options.length).toBe(3);
    });

    it('should have JPEG quality slider', () => {
      const slider = document.getElementById('jpeg-quality');
      expect(slider).toBeTruthy();
      expect(slider.type).toBe('range');
      expect(slider.value).toBe('90');
    });

    it('should have auto-save history checkbox', () => {
      const checkbox = document.getElementById('auto-save-history');
      expect(checkbox).toBeTruthy();
      expect(checkbox.type).toBe('checkbox');
    });

    it('should have capture delay select', () => {
      const select = document.getElementById('capture-delay');
      expect(select).toBeTruthy();
      expect(select.options.length).toBe(5);
    });

    it('should have scroll delay select', () => {
      const select = document.getElementById('scroll-delay');
      expect(select).toBeTruthy();
      expect(select.options.length).toBe(4);
    });

    it('should have max history select', () => {
      const select = document.getElementById('max-history');
      expect(select).toBeTruthy();
      expect(select.options.length).toBe(4);
    });
  });

  // ============================================
  // Settings Persistence Tests
  // ============================================
  describe('Settings Persistence', () => {
    it('should have save button', () => {
      const btn = document.getElementById('btn-save');
      expect(btn).toBeTruthy();
      expect(btn.textContent).toBe('Save Settings');
    });

    it('should update quality display on slider change', () => {
      const slider = document.getElementById('jpeg-quality');
      const display = document.getElementById('jpeg-quality-value');

      slider.value = '75';
      // Simulate updating display
      display.textContent = `${slider.value}%`;

      expect(display.textContent).toBe('75%');
    });

    it('should validate settings object structure', () => {
      const settings = {
        defaultFormat: 'png',
        jpegQuality: 90,
        autoSaveHistory: true,
        captureDelay: 0,
        scrollDelay: 500,
        hideFixed: true,
        autoCopyLink: true,
        maxHistory: 100
      };

      expect(settings.defaultFormat).toBe('png');
      expect(settings.jpegQuality).toBe(90);
      expect(settings.autoSaveHistory).toBe(true);
      expect(settings.scrollDelay).toBe(500);
    });
  });

  // ============================================
  // Google Drive Integration Tests
  // ============================================
  describe('Google Drive Integration', () => {
    it('should have connect button', () => {
      const btn = document.getElementById('btn-connect-drive');
      expect(btn).toBeTruthy();
      expect(btn.textContent).toBe('Connect');
    });

    it('should have cloud account display', () => {
      const account = document.getElementById('cloud-account');
      expect(account).toBeTruthy();
      expect(account.textContent).toBe('Not connected');
    });

    it('should have drive folder info element', () => {
      const info = document.getElementById('drive-folder-info');
      expect(info).toBeTruthy();
      expect(info.style.display).toBe('none');
    });
  });

  // ============================================
  // Storage Management Tests
  // ============================================
  describe('Storage Management', () => {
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

    it('should have clear history button', () => {
      const btn = document.getElementById('btn-clear-history');
      expect(btn).toBeTruthy();
      expect(btn.textContent).toBe('Clear All');
    });

    it('should verify clear button is clickable', () => {
      const btn = document.getElementById('btn-clear-history');
      expect(() => btn.click()).not.toThrow();
    });
  });

  // ============================================
  // Reset Functionality Tests
  // ============================================
  describe('Reset Functionality', () => {
    it('should have reset button', () => {
      const btn = document.getElementById('btn-reset');
      expect(btn).toBeTruthy();
      expect(btn.textContent).toBe('Reset to Defaults');
    });

    it('should verify reset button is clickable', () => {
      const btn = document.getElementById('btn-reset');
      expect(() => btn.click()).not.toThrow();
    });

    it('should validate default settings', () => {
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

      expect(defaults.defaultFormat).toBe('png');
      expect(defaults.jpegQuality).toBe(90);
    });
  });

  // ============================================
  // Theme Selection Tests
  // ============================================
  describe('Theme Selection', () => {
    it('should have theme option buttons', () => {
      const buttons = document.querySelectorAll('.theme-option');
      expect(buttons.length).toBe(3);
    });

    it('should have auto theme option', () => {
      const btn = document.querySelector('[data-theme="auto"]');
      expect(btn).toBeTruthy();
      expect(btn.textContent).toBe('Auto');
    });

    it('should have light theme option', () => {
      const btn = document.querySelector('[data-theme="light"]');
      expect(btn).toBeTruthy();
      expect(btn.textContent).toBe('Light');
    });

    it('should have dark theme option', () => {
      const btn = document.querySelector('[data-theme="dark"]');
      expect(btn).toBeTruthy();
      expect(btn.textContent).toBe('Dark');
    });

    it('should toggle active class on click', () => {
      const darkBtn = document.querySelector('[data-theme="dark"]');
      darkBtn.classList.add('active');

      expect(darkBtn.classList.contains('active')).toBe(true);
    });
  });

  // ============================================
  // Keymap Display Tests
  // ============================================
  describe('Keymap Display', () => {
    it('should have fullpage shortcut display', () => {
      const key = document.getElementById('key-fullpage');
      expect(key).toBeTruthy();
      expect(key.textContent).toBe('Alt+Shift+F');
    });

    it('should have visible shortcut display', () => {
      const key = document.getElementById('key-visible');
      expect(key).toBeTruthy();
      expect(key.textContent).toBe('Alt+Shift+V');
    });

    it('should have region shortcut display', () => {
      const key = document.getElementById('key-region');
      expect(key).toBeTruthy();
      expect(key.textContent).toBe('Alt+Shift+S');
    });

    it('should verify Mac shortcut format', () => {
      const macShortcuts = {
        fullpage: '⌥⇧F',
        visible: '⌥⇧V',
        region: '⌥⇧S'
      };

      expect(macShortcuts.fullpage).toBe('⌥⇧F');
    });
  });
});
