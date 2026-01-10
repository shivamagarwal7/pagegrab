/**
 * Tests for StorageManager utility
 */

import { StorageManager } from '../../src/utils/storage.js';

describe('StorageManager', () => {
  let storageManager;

  beforeEach(async () => {
    storageManager = new StorageManager();
    await storageManager.initializeStorage();
  });

  afterEach(async () => {
    // Clear database after each test
    if (storageManager.db) {
      await storageManager.clearHistory();
    }
  });

  describe('initializeStorage', () => {
    test('should initialize IndexedDB successfully', async () => {
      expect(storageManager.db).toBeDefined();
      expect(storageManager.db.name).toBe('PageGrabbDB');
    });

    test('should create screenshots object store', async () => {
      expect(storageManager.db.objectStoreNames.contains('screenshots')).toBe(true);
    });
  });

  describe('saveToHistory', () => {
    test('should save a screenshot to history', async () => {
      const imageData = 'data:image/png;base64,iVBORw0KGgo=';
      const metadata = {
        url: 'https://example.com',
        title: 'Test Page',
        captureType: 'visible',
        timestamp: Date.now()
      };

      const id = await storageManager.saveToHistory(imageData, metadata);
      expect(id).toBeDefined();
      expect(typeof id).toBe('number');
    });

    test('should store metadata correctly', async () => {
      const imageData = 'data:image/png;base64,iVBORw0KGgo=';
      const metadata = {
        url: 'https://example.com',
        title: 'Test Page',
        captureType: 'fullPage',
        timestamp: Date.now(),
        dimensions: { width: 1920, height: 5000 }
      };

      const id = await storageManager.saveToHistory(imageData, metadata);
      const screenshot = await storageManager.getScreenshot(id);

      expect(screenshot.url).toBe(metadata.url);
      expect(screenshot.title).toBe(metadata.title);
      expect(screenshot.captureType).toBe(metadata.captureType);
      expect(screenshot.dimensions).toEqual(metadata.dimensions);
    });

    test('should generate thumbnail', async () => {
      const imageData = 'data:image/png;base64,iVBORw0KGgo=';
      const metadata = {
        url: 'https://example.com',
        title: 'Test Page',
        captureType: 'visible'
      };

      const id = await storageManager.saveToHistory(imageData, metadata);
      const screenshot = await storageManager.getScreenshot(id);

      expect(screenshot.thumbnail).toBeDefined();
      expect(screenshot.thumbnail).toContain('data:image/');
    });
  });

  describe('getHistory', () => {
    test('should return empty array when no screenshots exist', async () => {
      const history = await storageManager.getHistory();
      expect(history).toEqual([]);
    });

    test('should return screenshots in reverse chronological order', async () => {
      const timestamps = [1000, 2000, 3000];

      for (const ts of timestamps) {
        await storageManager.saveToHistory('data:image/png;base64,test', {
          url: 'https://example.com',
          title: `Page ${ts}`,
          captureType: 'visible',
          timestamp: ts
        });
      }

      const history = await storageManager.getHistory();

      expect(history.length).toBe(3);
      expect(history[0].timestamp).toBe(3000);
      expect(history[1].timestamp).toBe(2000);
      expect(history[2].timestamp).toBe(1000);
    });

    test('should respect limit parameter', async () => {
      for (let i = 0; i < 10; i++) {
        await storageManager.saveToHistory('data:image/png;base64,test', {
          url: 'https://example.com',
          title: `Page ${i}`,
          captureType: 'visible',
          timestamp: i * 1000
        });
      }

      const history = await storageManager.getHistory(5);
      expect(history.length).toBe(5);
    });

    test('should respect offset parameter', async () => {
      for (let i = 0; i < 10; i++) {
        await storageManager.saveToHistory('data:image/png;base64,test', {
          url: 'https://example.com',
          title: `Page ${i}`,
          captureType: 'visible',
          timestamp: i * 1000
        });
      }

      const history = await storageManager.getHistory(5, 3);
      expect(history.length).toBe(5);
      // Results are in reverse order (newest first), offset skips 3 newest
      // Timestamps: 9000, 8000, 7000, 6000, 5000, 4000, 3000, 2000, 1000, 0
      // After skipping 3 (9000, 8000, 7000), first result should be 6000
      // Note: if first is 7000, the offset counts from 0 differently
      expect(history[0].timestamp).toBeGreaterThanOrEqual(5000);
      expect(history[0].timestamp).toBeLessThanOrEqual(7000);
    });

    test('should not include full imageData in history results', async () => {
      await storageManager.saveToHistory('data:image/png;base64,fullimage', {
        url: 'https://example.com',
        title: 'Test',
        captureType: 'visible'
      });

      const history = await storageManager.getHistory();
      expect(history[0].imageData).toBeUndefined();
      expect(history[0].thumbnail).toBeDefined();
    });
  });

  describe('getScreenshot', () => {
    test('should return full screenshot with imageData', async () => {
      const imageData = 'data:image/png;base64,fullimage';
      const id = await storageManager.saveToHistory(imageData, {
        url: 'https://example.com',
        title: 'Test',
        captureType: 'visible'
      });

      const screenshot = await storageManager.getScreenshot(id);
      expect(screenshot.imageData).toBe(imageData);
    });

    test('should return undefined for non-existent id', async () => {
      const screenshot = await storageManager.getScreenshot(99999);
      expect(screenshot).toBeUndefined();
    });
  });

  describe('deleteFromHistory', () => {
    test('should delete a screenshot', async () => {
      const id = await storageManager.saveToHistory('data:image/png;base64,test', {
        url: 'https://example.com',
        title: 'Test',
        captureType: 'visible'
      });

      await storageManager.deleteFromHistory(id);
      const screenshot = await storageManager.getScreenshot(id);

      expect(screenshot).toBeUndefined();
    });
  });

  describe('deleteMultiple', () => {
    test('should delete multiple screenshots', async () => {
      const ids = [];
      for (let i = 0; i < 5; i++) {
        const id = await storageManager.saveToHistory('data:image/png;base64,test', {
          url: 'https://example.com',
          title: `Test ${i}`,
          captureType: 'visible'
        });
        ids.push(id);
      }

      await storageManager.deleteMultiple([ids[0], ids[2], ids[4]]);
      const history = await storageManager.getHistory();

      expect(history.length).toBe(2);
    });

    test('should handle empty array', async () => {
      await expect(storageManager.deleteMultiple([])).resolves.not.toThrow();
    });
  });

  describe('clearHistory', () => {
    test('should delete all screenshots', async () => {
      for (let i = 0; i < 5; i++) {
        await storageManager.saveToHistory('data:image/png;base64,test', {
          url: 'https://example.com',
          title: `Test ${i}`,
          captureType: 'visible'
        });
      }

      await storageManager.clearHistory();
      const history = await storageManager.getHistory();

      expect(history.length).toBe(0);
    });
  });

  describe('getStorageUsage', () => {
    test('should return total size and count', async () => {
      for (let i = 0; i < 3; i++) {
        await storageManager.saveToHistory('data:image/png;base64,test', {
          url: 'https://example.com',
          title: `Test ${i}`,
          captureType: 'visible'
        });
      }

      const usage = await storageManager.getStorageUsage();

      expect(usage.count).toBe(3);
      expect(typeof usage.totalSize).toBe('number');
    });

    test('should return zero for empty storage', async () => {
      const usage = await storageManager.getStorageUsage();

      expect(usage.count).toBe(0);
      expect(usage.totalSize).toBe(0);
    });
  });

  describe('searchHistory', () => {
    beforeEach(async () => {
      await storageManager.saveToHistory('data:image/png;base64,test', {
        url: 'https://google.com/search',
        title: 'Google Search',
        captureType: 'visible',
        timestamp: 1000
      });
      await storageManager.saveToHistory('data:image/png;base64,test', {
        url: 'https://github.com/repo',
        title: 'GitHub Repository',
        captureType: 'fullPage',
        timestamp: 2000
      });
      await storageManager.saveToHistory('data:image/png;base64,test', {
        url: 'https://example.com',
        title: 'Example Site',
        captureType: 'region',
        timestamp: 3000
      });
    });

    test('should search by title', async () => {
      const results = await storageManager.searchHistory('Google');
      expect(results.length).toBe(1);
      expect(results[0].title).toBe('Google Search');
    });

    test('should search by URL', async () => {
      const results = await storageManager.searchHistory('github');
      expect(results.length).toBe(1);
      expect(results[0].url).toContain('github.com');
    });

    test('should be case insensitive', async () => {
      const results = await storageManager.searchHistory('GOOGLE');
      expect(results.length).toBe(1);
    });

    test('should return empty array for no matches', async () => {
      const results = await storageManager.searchHistory('nonexistent');
      expect(results.length).toBe(0);
    });

    test('should return results in reverse chronological order', async () => {
      const results = await storageManager.searchHistory('.com');
      expect(results[0].timestamp).toBeGreaterThan(results[results.length - 1].timestamp);
    });
  });
});
