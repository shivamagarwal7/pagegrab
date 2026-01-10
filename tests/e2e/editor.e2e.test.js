/**
 * E2E Tests: Editor
 *
 * Tests the screenshot editor functionality.
 */

import { openEditor, setStorageData } from './setup/extension-loader.js';

// Sample test image (1x1 red pixel PNG as base64)
const TEST_IMAGE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';

describe('Editor E2E Tests', () => {
  let browser;
  let extensionId;

  beforeAll(() => {
    browser = global.__BROWSER__;
    extensionId = global.__EXTENSION_ID__;
  });

  describe('Editor Initialization', () => {
    test('should load editor page', async () => {
      const editor = await openEditor(browser, extensionId);

      // Check canvas exists
      const canvas = await editor.$('#editor-canvas');
      expect(canvas).not.toBeNull();

      // Check toolbar exists
      const toolbar = await editor.$('.editor-toolbar');
      expect(toolbar).not.toBeNull();

      await editor.close();
    });

    test('should load image from pending edit storage', async () => {
      // Set up pending edit data
      await setStorageData(browser, extensionId, {
        pendingEdit: {
          imageData: TEST_IMAGE,
          metadata: {
            url: 'https://example.com',
            title: 'Test Page',
            timestamp: Date.now()
          }
        }
      });

      const editor = await openEditor(browser, extensionId);

      // Wait for image to load
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Check that canvas has been initialized
      const canvasWidth = await editor.evaluate(() => {
        const canvas = document.getElementById('editor-canvas');
        return canvas ? canvas.width : 0;
      });

      expect(canvasWidth).toBeGreaterThan(0);

      await editor.close();
    });
  });

  describe('Tool Selection', () => {
    test('should have select tool active by default', async () => {
      const editor = await openEditor(browser, extensionId);

      const isActive = await editor.evaluate(() => {
        const selectBtn = document.querySelector('[data-tool="select"]');
        return selectBtn ? selectBtn.classList.contains('active') : false;
      });

      expect(isActive).toBe(true);

      await editor.close();
    });

    test('should switch tools on click', async () => {
      const editor = await openEditor(browser, extensionId);

      // Click pen tool
      await editor.click('[data-tool="pen"]');

      const isPenActive = await editor.evaluate(() => {
        const penBtn = document.querySelector('[data-tool="pen"]');
        return penBtn ? penBtn.classList.contains('active') : false;
      });

      expect(isPenActive).toBe(true);

      await editor.close();
    });

    test('should switch tools via keyboard shortcuts', async () => {
      const editor = await openEditor(browser, extensionId);

      // Press 'p' for pen tool
      await editor.keyboard.press('p');

      const isPenActive = await editor.evaluate(() => {
        const penBtn = document.querySelector('[data-tool="pen"]');
        return penBtn ? penBtn.classList.contains('active') : false;
      });

      expect(isPenActive).toBe(true);

      // Press 'r' for rectangle tool
      await editor.keyboard.press('r');

      const isRectActive = await editor.evaluate(() => {
        const dropdown = document.getElementById('shape-dropdown');
        const trigger = document.getElementById('shape-trigger');
        return trigger ? trigger.classList.contains('active') : false;
      });

      expect(isRectActive).toBe(true);

      await editor.close();
    });
  });

  describe('Shape Dropdown', () => {
    test('should open shape menu on click', async () => {
      const editor = await openEditor(browser, extensionId);

      // Click shape trigger
      await editor.click('#shape-trigger');

      const isOpen = await editor.evaluate(() => {
        const dropdown = document.getElementById('shape-dropdown');
        return dropdown ? dropdown.classList.contains('open') : false;
      });

      expect(isOpen).toBe(true);

      await editor.close();
    });

    test('should select shape from menu', async () => {
      const editor = await openEditor(browser, extensionId);

      // Open dropdown
      await editor.click('#shape-trigger');

      // Wait for animation
      await new Promise(resolve => setTimeout(resolve, 100));

      // Click arrow option
      await editor.click('[data-tool="arrow"]');

      // Check dropdown closed
      const isOpen = await editor.evaluate(() => {
        const dropdown = document.getElementById('shape-dropdown');
        return dropdown ? dropdown.classList.contains('open') : false;
      });

      expect(isOpen).toBe(false);

      await editor.close();
    });
  });

  describe('Color Controls', () => {
    test('should update stroke color', async () => {
      const editor = await openEditor(browser, extensionId);

      // Get initial color
      const initialColor = await editor.evaluate(() => {
        const picker = document.getElementById('stroke-color');
        return picker ? picker.value : '';
      });

      // Set new color via JavaScript (color picker automation is tricky)
      await editor.evaluate(() => {
        const picker = document.getElementById('stroke-color');
        if (picker) {
          picker.value = '#00ff00';
          picker.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });

      const newColor = await editor.evaluate(() => {
        const picker = document.getElementById('stroke-color');
        return picker ? picker.value : '';
      });

      expect(newColor).toBe('#00ff00');

      await editor.close();
    });
  });

  describe('Undo/Redo', () => {
    test('should have undo button disabled initially', async () => {
      const editor = await openEditor(browser, extensionId);

      const isDisabled = await editor.evaluate(() => {
        const btn = document.getElementById('btn-undo');
        return btn ? btn.disabled : true;
      });

      expect(isDisabled).toBe(true);

      await editor.close();
    });

    test('should enable undo after drawing operation', async () => {
      // Set up with image
      await setStorageData(browser, extensionId, {
        pendingEdit: {
          imageData: TEST_IMAGE,
          metadata: { url: 'test', title: 'Test', timestamp: Date.now() }
        }
      });

      const editor = await openEditor(browser, extensionId);
      await new Promise(resolve => setTimeout(resolve, 500));

      // Select pen tool
      await editor.click('[data-tool="pen"]');

      // Draw on canvas
      const canvas = await editor.$('#editor-canvas');
      const box = await canvas.boundingBox();

      await editor.mouse.move(box.x + 50, box.y + 50);
      await editor.mouse.down();
      await editor.mouse.move(box.x + 100, box.y + 100);
      await editor.mouse.up();

      // Wait for state to be saved
      await new Promise(resolve => setTimeout(resolve, 200));

      const isDisabled = await editor.evaluate(() => {
        const btn = document.getElementById('btn-undo');
        return btn ? btn.disabled : true;
      });

      expect(isDisabled).toBe(false);

      await editor.close();
    });
  });

  describe('Save Dialog', () => {
    test('should open save modal on save button click', async () => {
      const editor = await openEditor(browser, extensionId);

      await editor.click('#btn-save');

      const isVisible = await editor.evaluate(() => {
        const modal = document.getElementById('save-modal');
        return modal ? modal.classList.contains('active') ||
               getComputedStyle(modal).display !== 'none' : false;
      });

      expect(isVisible).toBe(true);

      await editor.close();
    });

    test('should close save modal on cancel', async () => {
      const editor = await openEditor(browser, extensionId);

      await editor.click('#btn-save');
      await new Promise(resolve => setTimeout(resolve, 100));

      await editor.click('#save-cancel');

      const isVisible = await editor.evaluate(() => {
        const modal = document.getElementById('save-modal');
        return modal ? modal.classList.contains('active') : false;
      });

      expect(isVisible).toBe(false);

      await editor.close();
    });
  });

  describe('Footer Status', () => {
    test('should display image dimensions', async () => {
      await setStorageData(browser, extensionId, {
        pendingEdit: {
          imageData: TEST_IMAGE,
          metadata: { url: 'test', title: 'Test', timestamp: Date.now() }
        }
      });

      const editor = await openEditor(browser, extensionId);
      await new Promise(resolve => setTimeout(resolve, 500));

      const dimensions = await editor.evaluate(() => {
        const el = document.getElementById('image-dimensions');
        return el ? el.textContent : '';
      });

      // Should show dimensions like "1 x 1" for our 1px test image
      expect(dimensions).toMatch(/\d+\s*x\s*\d+/);

      await editor.close();
    });
  });
});
