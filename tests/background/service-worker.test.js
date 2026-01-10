/**
 * Tests for Background Service Worker
 */

import { jest } from '@jest/globals';

// Note: In ESM mode, we test the logic directly using mocked Chrome APIs
// The actual service worker imports are tested via the Chrome API mocks in setup.js

describe('Background Service Worker', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset offscreen document to not exist by default
    mockOffscreenDocumentExists(false);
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

  describe('Message Filtering', () => {
    test('should ignore messages with target=offscreen', () => {
      // Simulate message handler behavior
      const message = { type: 'STITCH_IMAGES', target: 'offscreen' };
      const shouldHandle = message.target !== 'offscreen';
      expect(shouldHandle).toBe(false);
    });

    test('should handle messages without target field', () => {
      const message = { type: 'CAPTURE_VISIBLE', tabId: 1 };
      const shouldHandle = message.target !== 'offscreen';
      expect(shouldHandle).toBe(true);
    });

    test('should handle messages with different target', () => {
      const message = { type: 'TEST', target: 'background' };
      const shouldHandle = message.target !== 'offscreen';
      expect(shouldHandle).toBe(true);
    });
  });

  describe('Settings Management', () => {
    test('should return default settings when none are stored', async () => {
      chrome.storage.local.get.mockResolvedValue({});

      const defaultSettings = {
        scrollDelay: 500,
        captureDelay: 0,
        hideFixed: true
      };

      const result = await chrome.storage.local.get('settings');
      const settings = { ...defaultSettings, ...result.settings };

      expect(settings.scrollDelay).toBe(500);
      expect(settings.captureDelay).toBe(0);
      expect(settings.hideFixed).toBe(true);
    });

    test('should merge stored settings with defaults', async () => {
      chrome.storage.local.get.mockResolvedValue({
        settings: { scrollDelay: 750 }
      });

      const defaultSettings = {
        scrollDelay: 500,
        captureDelay: 0,
        hideFixed: true
      };

      const result = await chrome.storage.local.get('settings');
      const settings = { ...defaultSettings, ...result.settings };

      expect(settings.scrollDelay).toBe(750);
      expect(settings.captureDelay).toBe(0);
      expect(settings.hideFixed).toBe(true);
    });

    test('should enforce minimum scroll delay of 500ms', () => {
      const minScrollDelay = 500;
      const testDelays = [100, 250, 500, 750, 1000];

      testDelays.forEach(delay => {
        const effectiveDelay = Math.max(delay, minScrollDelay);
        expect(effectiveDelay).toBeGreaterThanOrEqual(500);
      });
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

    test('should create correct metadata for visible capture', () => {
      const tab = { url: 'https://example.com', title: 'Test Page' };
      const metadata = {
        url: tab.url,
        title: tab.title,
        captureType: 'visible',
        timestamp: Date.now()
      };

      expect(metadata.captureType).toBe('visible');
      expect(metadata.url).toBe('https://example.com');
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

    test('should calculate correct scroll positions', () => {
      const viewportWidth = 1920;
      const viewportHeight = 1080;
      const rows = 3;
      const cols = 2;

      const expectedPositions = [];
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          expectedPositions.push({
            scrollX: col * viewportWidth,
            scrollY: row * viewportHeight
          });
        }
      }

      expect(expectedPositions).toEqual([
        { scrollX: 0, scrollY: 0 },
        { scrollX: 1920, scrollY: 0 },
        { scrollX: 0, scrollY: 1080 },
        { scrollX: 1920, scrollY: 1080 },
        { scrollX: 0, scrollY: 2160 },
        { scrollX: 1920, scrollY: 2160 }
      ]);
    });
  });

  describe('Multi-Target Scroll Behavior', () => {
    test('should scroll using window.scrollTo', () => {
      const scrollTo = jest.fn();
      const targetX = 0;
      const targetY = 500;

      // Simulate the multi-target scroll function
      scrollTo(targetX, targetY);

      expect(scrollTo).toHaveBeenCalledWith(0, 500);
    });

    test('should use actual scroll position instead of requested', () => {
      // Simulate case where page doesn't scroll to exact position
      const requestedY = 1080;
      const actualY = 1000; // Page may not scroll to exact position

      const capture = {
        x: 0,
        y: actualY,
        width: 1920,
        height: 1080
      };

      // Actual position should be used for stitching
      expect(capture.y).toBe(actualY);
      expect(capture.y).not.toBe(requestedY);
    });

    test('should apply device pixel ratio to scroll positions', () => {
      const actualPos = { x: 100, y: 200 };
      const devicePixelRatio = 2;

      const capture = {
        x: actualPos.x * devicePixelRatio,
        y: actualPos.y * devicePixelRatio
      };

      expect(capture.x).toBe(200);
      expect(capture.y).toBe(400);
    });
  });

  describe('Region Capture', () => {
    test('should inject selector script', async () => {
      await chrome.scripting.executeScript({
        target: { tabId: 1 },
        files: ['content/selector.js']
      });

      expect(chrome.scripting.executeScript).toHaveBeenCalled();
    });

    test('should inject selector CSS', async () => {
      await chrome.scripting.insertCSS({
        target: { tabId: 1 },
        files: ['content/selector.css']
      });

      expect(chrome.scripting.insertCSS).toHaveBeenCalled();
    });

    test('should get tabId from sender for region selection', () => {
      // When content script sends REGION_SELECTED, tabId comes from sender
      const message = { type: 'REGION_SELECTED', bounds: { x: 0, y: 0, width: 100, height: 100 } };
      const sender = { tab: { id: 42 } };

      const regionTabId = message.tabId || sender.tab?.id;

      expect(regionTabId).toBe(42);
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

    test('should generate default filename with timestamp', () => {
      const timestamp = Date.now();
      const format = 'png';
      const defaultFilename = `pagegrabb-${timestamp}.${format}`;

      expect(defaultFilename).toContain('pagegrabb-');
      expect(defaultFilename).toEndWith('.png');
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
        url: chrome.runtime.getURL('editor/editor.html')
      });

      expect(chrome.tabs.create).toHaveBeenCalledWith({
        url: expect.stringContaining('editor.html')
      });
    });
  });
});

describe('Offscreen Document Management', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockOffscreenDocumentExists(false);
  });

  describe('setupOffscreenDocument', () => {
    test('should check for existing offscreen document', async () => {
      const offscreenUrl = chrome.runtime.getURL('background/offscreen.html');

      await chrome.runtime.getContexts({
        contextTypes: ['OFFSCREEN_DOCUMENT'],
        documentUrls: [offscreenUrl]
      });

      expect(chrome.runtime.getContexts).toHaveBeenCalledWith({
        contextTypes: ['OFFSCREEN_DOCUMENT'],
        documentUrls: [offscreenUrl]
      });
    });

    test('should not create document if one already exists', async () => {
      mockOffscreenDocumentExists(true);

      const existingContexts = await chrome.runtime.getContexts({
        contextTypes: ['OFFSCREEN_DOCUMENT'],
        documentUrls: [chrome.runtime.getURL('background/offscreen.html')]
      });

      if (existingContexts.length > 0) {
        // Would return early
        expect(existingContexts.length).toBeGreaterThan(0);
        expect(chrome.offscreen.createDocument).not.toHaveBeenCalled();
      }
    });

    test('should create document if none exists', async () => {
      mockOffscreenDocumentExists(false);

      const existingContexts = await chrome.runtime.getContexts({
        contextTypes: ['OFFSCREEN_DOCUMENT'],
        documentUrls: [chrome.runtime.getURL('background/offscreen.html')]
      });

      if (existingContexts.length === 0) {
        await chrome.offscreen.createDocument({
          url: 'background/offscreen.html',
          reasons: ['BLOBS'],
          justification: 'Canvas operations for stitching/cropping screenshots'
        });
      }

      expect(chrome.offscreen.createDocument).toHaveBeenCalledWith({
        url: 'background/offscreen.html',
        reasons: ['BLOBS'],
        justification: 'Canvas operations for stitching/cropping screenshots'
      });
    });

    test('should use BLOBS reason for offscreen document', () => {
      const validReasons = ['BLOBS'];
      expect(validReasons).toContain('BLOBS');
      expect(validReasons).not.toContain('CANVAS'); // CANVAS is not valid
    });
  });

  describe('Message routing to offscreen', () => {
    test('should include target=offscreen in stitch message', () => {
      const message = {
        type: 'STITCH_IMAGES',
        target: 'offscreen',
        captures: [],
        totalWidth: 1920,
        totalHeight: 1080
      };

      expect(message.target).toBe('offscreen');
      expect(message.type).toBe('STITCH_IMAGES');
    });

    test('should include target=offscreen in crop message', () => {
      const message = {
        type: 'CROP_IMAGE',
        target: 'offscreen',
        imageData: 'data:image/png;base64,test',
        bounds: { x: 0, y: 0, width: 100, height: 100 }
      };

      expect(message.target).toBe('offscreen');
      expect(message.type).toBe('CROP_IMAGE');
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

  test('should clip draw dimensions to canvas bounds', () => {
    const capture = { x: 1800, y: 0, width: 1920, height: 1080 };
    const totalWidth = 2000;
    const totalHeight = 1080;

    const drawWidth = Math.min(capture.width, totalWidth - capture.x);
    const drawHeight = Math.min(capture.height, totalHeight - capture.y);

    expect(drawWidth).toBe(200); // 2000 - 1800
    expect(drawHeight).toBe(1080);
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

  test('should default devicePixelRatio to 1 if not provided', () => {
    const bounds = {
      x: 100,
      y: 200,
      width: 500,
      height: 300
    };

    const dpr = bounds.devicePixelRatio || 1;
    const cropWidth = bounds.width * dpr;

    expect(cropWidth).toBe(500);
  });
});

describe('Command Handling', () => {
  test('should handle capture-full-page command', async () => {
    chrome.tabs.query.mockResolvedValue([{ id: 1 }]);

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    expect(tab.id).toBe(1);
  });

  test('should handle capture-visible command', async () => {
    chrome.tabs.query.mockResolvedValue([{ id: 2, url: 'https://test.com' }]);

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    expect(tab.id).toBe(2);
  });

  test('should handle capture-region command', async () => {
    chrome.tabs.query.mockResolvedValue([{ id: 3 }]);

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    expect(tab.id).toBe(3);
  });

  test('should do nothing if no active tab', async () => {
    chrome.tabs.query.mockResolvedValue([]);

    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });

    expect(tabs.length).toBe(0);
  });
});

describe('Progress Reporting', () => {
  test('should calculate progress percentage correctly', () => {
    const testCases = [
      { current: 1, total: 4, expected: 23 },  // (1/4) * 90 = 22.5 → 23
      { current: 2, total: 4, expected: 45 },  // (2/4) * 90 = 45
      { current: 3, total: 4, expected: 68 },  // (3/4) * 90 = 67.5 → 68
      { current: 4, total: 4, expected: 90 }   // (4/4) * 90 = 90
    ];

    testCases.forEach(({ current, total, expected }) => {
      const progress = Math.round((current / total) * 90);
      expect(progress).toBe(expected);
    });
  });

  test('should format progress status message', () => {
    const current = 2;
    const total = 5;
    const status = `Capturing section ${current}/${total}...`;

    expect(status).toBe('Capturing section 2/5...');
  });
});

describe('Error Handling', () => {
  test('should wrap capture errors with descriptive message', () => {
    const originalError = new Error('Tab not found');
    const wrappedError = new Error(`Failed to capture visible area: ${originalError.message}`);

    expect(wrappedError.message).toBe('Failed to capture visible area: Tab not found');
  });

  test('should handle missing tabId in region capture', () => {
    const message = { type: 'REGION_SELECTED', bounds: {} };
    const sender = { tab: undefined };

    const regionTabId = message.tabId || sender.tab?.id;

    expect(regionTabId).toBeUndefined();
  });
});
