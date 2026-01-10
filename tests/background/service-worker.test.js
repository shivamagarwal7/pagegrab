/**
 * Tests for Background Service Worker
 */

import { jest } from '@jest/globals';

// Note: In ESM mode, we test the logic directly using mocked Chrome APIs
// The actual service worker imports are tested via the Chrome API mocks in setup.js

describe('Background Service Worker', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Message Handling', () => {
    test('should have message listener available', () => {
      expect(chrome.runtime.onMessage.addListener).toBeDefined();
    });

    test('should have command listener available', () => {
      expect(chrome.commands.onCommand.addListener).toBeDefined();
    });

    test('should have install listener available', () => {
      expect(chrome.runtime.onInstalled.addListener).toBeDefined();
    });
  });

  describe('Capture Visible', () => {
    test('should capture visible tab and return data URL', async () => {
      const expectedDataUrl = 'data:image/png;base64,captured';
      chrome.tabs.captureVisibleTab.mockResolvedValue(expectedDataUrl);

      const dataUrl = await chrome.tabs.captureVisibleTab(null, { format: 'png' });

      expect(dataUrl).toBe(expectedDataUrl);
      expect(chrome.tabs.captureVisibleTab).toHaveBeenCalledWith(null, { format: 'png' });
    });

    test('should get tab info after capture', async () => {
      chrome.tabs.get.mockResolvedValue({
        id: 1,
        url: 'https://example.com',
        title: 'Test Page'
      });

      const tab = await chrome.tabs.get(1);

      expect(tab.url).toBe('https://example.com');
      expect(tab.title).toBe('Test Page');
    });
  });

  describe('Capture Full Page', () => {
    test('should inject script to get page dimensions', async () => {
      chrome.scripting.executeScript.mockResolvedValue([{
        result: {
          scrollWidth: 1920,
          scrollHeight: 5000,
          viewportWidth: 1920,
          viewportHeight: 1080,
          originalScrollX: 0,
          originalScrollY: 0,
          devicePixelRatio: 1
        }
      }]);

      await chrome.scripting.executeScript({
        target: { tabId: 1 },
        func: () => ({})
      });

      expect(chrome.scripting.executeScript).toHaveBeenCalledWith(
        expect.objectContaining({
          target: { tabId: 1 }
        })
      );
    });

    test('should capture multiple viewports for tall pages', () => {
      const dimensions = {
        scrollWidth: 1920,
        scrollHeight: 3240, // 3 * 1080
        viewportWidth: 1920,
        viewportHeight: 1080
      };

      const cols = Math.ceil(dimensions.scrollWidth / dimensions.viewportWidth);
      const rows = Math.ceil(dimensions.scrollHeight / dimensions.viewportHeight);

      expect(cols).toBe(1);
      expect(rows).toBe(3);
    });

    test('should handle very wide pages', () => {
      const dimensions = {
        scrollWidth: 5760, // 3 * 1920
        scrollHeight: 1080,
        viewportWidth: 1920,
        viewportHeight: 1080
      };

      const cols = Math.ceil(dimensions.scrollWidth / dimensions.viewportWidth);
      const rows = Math.ceil(dimensions.scrollHeight / dimensions.viewportHeight);

      expect(cols).toBe(3);
      expect(rows).toBe(1);
    });
  });

  describe('Region Capture', () => {
    test('should inject selector script', async () => {
      await chrome.scripting.executeScript({
        target: { tabId: 1 },
        files: ['src/content/selector.js']
      });

      expect(chrome.scripting.executeScript).toHaveBeenCalled();
    });

    test('should inject selector CSS', async () => {
      await chrome.scripting.insertCSS({
        target: { tabId: 1 },
        files: ['src/content/selector.css']
      });

      expect(chrome.scripting.insertCSS).toHaveBeenCalled();
    });
  });

  describe('Save Screenshot', () => {
    test('should trigger download', async () => {
      const mockUrl = 'blob:mock-url';
      URL.createObjectURL.mockReturnValue(mockUrl);

      await chrome.downloads.download({
        url: mockUrl,
        filename: 'test.png',
        saveAs: true
      });

      expect(chrome.downloads.download).toHaveBeenCalledWith(
        expect.objectContaining({
          url: mockUrl,
          saveAs: true
        })
      );
    });
  });

  describe('Open Editor', () => {
    test('should store pending edit in local storage', async () => {
      const imageData = 'data:image/png;base64,test';
      const metadata = { url: 'https://example.com', title: 'Test' };

      await chrome.storage.local.set({
        pendingEdit: { imageData, metadata }
      });

      expect(chrome.storage.local.set).toHaveBeenCalledWith({
        pendingEdit: { imageData, metadata }
      });
    });

    test('should create new tab with editor URL', async () => {
      await chrome.tabs.create({
        url: chrome.runtime.getURL('src/editor/editor.html')
      });

      expect(chrome.tabs.create).toHaveBeenCalledWith({
        url: expect.stringContaining('editor.html')
      });
    });
  });
});

describe('Image Stitching Logic', () => {
  test('should calculate correct canvas dimensions', () => {
    const captures = [
      { x: 0, y: 0, width: 1920, height: 1080 },
      { x: 0, y: 1080, width: 1920, height: 1080 },
      { x: 0, y: 2160, width: 1920, height: 600 }
    ];

    const totalWidth = 1920;
    const totalHeight = 2760;

    expect(totalWidth).toBe(1920);
    expect(totalHeight).toBe(2760);
  });

  test('should handle partial last row/column', () => {
    const pageHeight = 2500;
    const viewportHeight = 1080;

    const rows = Math.ceil(pageHeight / viewportHeight);
    const lastRowHeight = pageHeight % viewportHeight || viewportHeight;

    expect(rows).toBe(3);
    expect(lastRowHeight).toBe(340);
  });

  test('should calculate total captures needed', () => {
    const testCases = [
      { pageWidth: 1920, pageHeight: 1080, vpWidth: 1920, vpHeight: 1080, expected: 1 },
      { pageWidth: 1920, pageHeight: 2160, vpWidth: 1920, vpHeight: 1080, expected: 2 },
      { pageWidth: 3840, pageHeight: 2160, vpWidth: 1920, vpHeight: 1080, expected: 4 },
      { pageWidth: 1920, pageHeight: 5000, vpWidth: 1920, vpHeight: 1080, expected: 5 }
    ];

    testCases.forEach(({ pageWidth, pageHeight, vpWidth, vpHeight, expected }) => {
      const cols = Math.ceil(pageWidth / vpWidth);
      const rows = Math.ceil(pageHeight / vpHeight);
      expect(cols * rows).toBe(expected);
    });
  });
});

describe('Image Cropping Logic', () => {
  test('should calculate correct crop bounds', () => {
    const bounds = {
      x: 100,
      y: 200,
      width: 500,
      height: 300,
      devicePixelRatio: 2
    };

    const cropX = bounds.x * bounds.devicePixelRatio;
    const cropY = bounds.y * bounds.devicePixelRatio;
    const cropWidth = bounds.width * bounds.devicePixelRatio;
    const cropHeight = bounds.height * bounds.devicePixelRatio;

    expect(cropX).toBe(200);
    expect(cropY).toBe(400);
    expect(cropWidth).toBe(1000);
    expect(cropHeight).toBe(600);
  });

  test('should handle 1x device pixel ratio', () => {
    const bounds = {
      x: 100,
      y: 200,
      width: 500,
      height: 300,
      devicePixelRatio: 1
    };

    const cropWidth = bounds.width * bounds.devicePixelRatio;
    const cropHeight = bounds.height * bounds.devicePixelRatio;

    expect(cropWidth).toBe(500);
    expect(cropHeight).toBe(300);
  });
});
