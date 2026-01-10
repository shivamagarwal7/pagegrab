// Jest setup file - mocks for Chrome extension APIs
import { jest, expect } from '@jest/globals';
import 'fake-indexeddb/auto';

// Polyfill structuredClone for Node.js < 17
if (typeof globalThis.structuredClone === 'undefined') {
  globalThis.structuredClone = (obj) => JSON.parse(JSON.stringify(obj));
}

// Custom matcher for endsWith
expect.extend({
  toEndWith(received, expected) {
    const pass = received.endsWith(expected);
    return {
      pass,
      message: () => `expected ${received} ${pass ? 'not ' : ''}to end with ${expected}`
    };
  }
});

// Mock Chrome APIs
global.chrome = {
  runtime: {
    id: 'test-extension-id',
    getURL: (path) => `chrome-extension://test-extension-id/${path}`,
    sendMessage: jest.fn().mockResolvedValue({}),
    onMessage: {
      addListener: jest.fn(),
      removeListener: jest.fn()
    },
    onInstalled: {
      addListener: jest.fn()
    },
    // Mock getContexts for offscreen document detection
    getContexts: jest.fn().mockResolvedValue([]),
    lastError: null
  },
  tabs: {
    query: jest.fn().mockResolvedValue([{ id: 1, url: 'https://example.com', title: 'Test Page' }]),
    captureVisibleTab: jest.fn().mockResolvedValue('data:image/png;base64,iVBORw0KGgo='),
    get: jest.fn().mockResolvedValue({ id: 1, url: 'https://example.com', title: 'Test Page' }),
    create: jest.fn().mockResolvedValue({ id: 2 })
  },
  storage: {
    local: {
      get: jest.fn().mockImplementation((keys) => {
        return Promise.resolve({});
      }),
      set: jest.fn().mockResolvedValue(undefined),
      remove: jest.fn().mockResolvedValue(undefined)
    }
  },
  scripting: {
    executeScript: jest.fn().mockResolvedValue([{ result: {} }]),
    insertCSS: jest.fn().mockResolvedValue(undefined)
  },
  downloads: {
    download: jest.fn().mockResolvedValue(1)
  },
  identity: {
    getAuthToken: jest.fn().mockImplementation(({ interactive }, callback) => {
      callback('mock-token-123');
    }),
    removeCachedAuthToken: jest.fn().mockImplementation(({ token }, callback) => {
      callback();
    })
  },
  commands: {
    onCommand: {
      addListener: jest.fn()
    }
  },
  offscreen: {
    createDocument: jest.fn().mockResolvedValue(undefined),
    closeDocument: jest.fn().mockResolvedValue(undefined),
    Reason: {
      BLOBS: 'BLOBS',
      AUDIO_PLAYBACK: 'AUDIO_PLAYBACK',
      DOM_SCRAPING: 'DOM_SCRAPING'
    }
  }
};

// Helper to simulate existing offscreen document
global.mockOffscreenDocumentExists = (exists = true) => {
  if (exists) {
    chrome.runtime.getContexts.mockResolvedValue([{
      contextType: 'OFFSCREEN_DOCUMENT',
      documentUrl: 'chrome-extension://test-extension-id/background/offscreen.html'
    }]);
  } else {
    chrome.runtime.getContexts.mockResolvedValue([]);
  }
};

// Mock URL.createObjectURL and revokeObjectURL
global.URL.createObjectURL = jest.fn(() => 'blob:mock-url');
global.URL.revokeObjectURL = jest.fn();

// Mock Image
class MockImage {
  constructor() {
    this.onload = null;
    this.onerror = null;
    this.src = '';
    setTimeout(() => {
      this.width = 100;
      this.height = 100;
      if (this.onload) this.onload();
    }, 0);
  }
}
global.Image = MockImage;

// Mock canvas
const mockContext = {
  fillRect: jest.fn(),
  clearRect: jest.fn(),
  drawImage: jest.fn(),
  getImageData: jest.fn(() => ({
    data: new Uint8ClampedArray(100 * 100 * 4)
  })),
  putImageData: jest.fn(),
  beginPath: jest.fn(),
  moveTo: jest.fn(),
  lineTo: jest.fn(),
  stroke: jest.fn(),
  fill: jest.fn(),
  rect: jest.fn(),
  ellipse: jest.fn(),
  arc: jest.fn(),
  closePath: jest.fn(),
  save: jest.fn(),
  restore: jest.fn(),
  scale: jest.fn(),
  translate: jest.fn(),
  rotate: jest.fn(),
  setLineDash: jest.fn(),
  fillText: jest.fn(),
  measureText: jest.fn(() => ({ width: 50 })),
  createLinearGradient: jest.fn(() => ({
    addColorStop: jest.fn()
  })),
  createRadialGradient: jest.fn(() => ({
    addColorStop: jest.fn()
  }))
};

HTMLCanvasElement.prototype.getContext = jest.fn(() => mockContext);
HTMLCanvasElement.prototype.toDataURL = jest.fn(() => 'data:image/png;base64,iVBORw0KGgo=');
HTMLCanvasElement.prototype.toBlob = jest.fn((callback) => {
  callback(new Blob(['mock-blob'], { type: 'image/png' }));
});

// Mock fetch for data URL conversion
global.fetch = jest.fn((url) => {
  if (url.startsWith('data:')) {
    return Promise.resolve({
      blob: () => Promise.resolve(new Blob(['mock-blob'], { type: 'image/png' }))
    });
  }
  return Promise.resolve({
    ok: true,
    json: () => Promise.resolve({}),
    blob: () => Promise.resolve(new Blob(['mock-blob']))
  });
});

// Mock clipboard
Object.assign(navigator, {
  clipboard: {
    write: jest.fn().mockResolvedValue(undefined),
    writeText: jest.fn().mockResolvedValue(undefined)
  }
});

// Mock ClipboardItem
global.ClipboardItem = class ClipboardItem {
  constructor(items) {
    this.items = items;
  }
};

// Console error suppression for expected errors in tests
const originalError = console.error;
console.error = (...args) => {
  if (args[0]?.includes?.('Expected error in test')) return;
  originalError.apply(console, args);
};

// Cleanup after each test
afterEach(() => {
  jest.clearAllMocks();
});
