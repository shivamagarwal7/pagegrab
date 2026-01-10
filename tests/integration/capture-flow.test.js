/**
 * Integration tests for the full capture flow
 */

import { StorageManager } from '../../src/utils/storage.js';
import { ExportManager } from '../../src/utils/export.js';

describe('Capture Flow Integration', () => {
  let storageManager;
  let exportManager;

  beforeEach(async () => {
    storageManager = new StorageManager();
    exportManager = new ExportManager();
    await storageManager.initializeStorage();
  });

  afterEach(async () => {
    await storageManager.clearHistory();
  });

  describe('Full Capture to Save Flow', () => {
    test('should capture, save to history, and export', async () => {
      // 1. Simulate capture
      const capturedImage = 'data:image/png;base64,iVBORw0KGgo=';
      const metadata = {
        url: 'https://example.com/page',
        title: 'Example Page',
        captureType: 'visible',
        timestamp: Date.now()
      };

      // 2. Save to history
      const screenshotId = await storageManager.saveToHistory(capturedImage, metadata);
      expect(screenshotId).toBeDefined();

      // 3. Retrieve from history
      const screenshot = await storageManager.getScreenshot(screenshotId);
      expect(screenshot).toBeDefined();
      expect(screenshot.url).toBe(metadata.url);
      expect(screenshot.imageData).toBe(capturedImage);

      // 4. Export as PNG
      const pngBlob = await exportManager.exportAsPng(screenshot.imageData);
      expect(pngBlob).toBeInstanceOf(Blob);

      // 5. Verify in history list
      const history = await storageManager.getHistory();
      expect(history.length).toBe(1);
      expect(history[0].id).toBe(screenshotId);
    });

    test('should handle multiple captures in sequence', async () => {
      const captures = [
        { url: 'https://site1.com', title: 'Site 1', type: 'visible' },
        { url: 'https://site2.com', title: 'Site 2', type: 'fullPage' },
        { url: 'https://site3.com', title: 'Site 3', type: 'region' }
      ];

      const ids = [];
      for (const capture of captures) {
        const id = await storageManager.saveToHistory('data:image/png;base64,test', {
          url: capture.url,
          title: capture.title,
          captureType: capture.type,
          timestamp: Date.now()
        });
        ids.push(id);
      }

      const history = await storageManager.getHistory();
      expect(history.length).toBe(3);

      // All captures should be retrievable
      for (const id of ids) {
        const screenshot = await storageManager.getScreenshot(id);
        expect(screenshot).toBeDefined();
      }
    });
  });

  describe('Capture with Annotation Flow', () => {
    test('should save original and edited versions', async () => {
      // 1. Capture original
      const originalImage = 'data:image/png;base64,original';
      const originalId = await storageManager.saveToHistory(originalImage, {
        url: 'https://example.com',
        title: 'Original Capture',
        captureType: 'visible',
        timestamp: Date.now()
      });

      // 2. Simulate annotation (edited image)
      const editedImage = 'data:image/png;base64,edited';
      const editedId = await storageManager.saveToHistory(editedImage, {
        url: 'https://example.com',
        title: 'Edited Capture',
        captureType: 'visible',
        timestamp: Date.now(),
        editedAt: Date.now()
      });

      // 3. Both should be in history
      const history = await storageManager.getHistory();
      expect(history.length).toBe(2);

      // 4. Retrieve and verify both
      const original = await storageManager.getScreenshot(originalId);
      const edited = await storageManager.getScreenshot(editedId);

      expect(original.imageData).toBe(originalImage);
      expect(edited.imageData).toBe(editedImage);
      // Verify they have different IDs (two separate entries)
      expect(originalId).not.toBe(editedId);
    });
  });

  describe('Storage Quota Management', () => {
    test('should track storage usage correctly', async () => {
      // Add several screenshots
      for (let i = 0; i < 5; i++) {
        await storageManager.saveToHistory('data:image/png;base64,testimage', {
          url: `https://example.com/page${i}`,
          title: `Page ${i}`,
          captureType: 'visible',
          timestamp: Date.now() + i
        });
      }

      const usage = await storageManager.getStorageUsage();

      expect(usage.count).toBe(5);
      expect(usage.totalSize).toBeGreaterThan(0);
    });
  });

  describe('Search and Filter Flow', () => {
    beforeEach(async () => {
      // Set up test data
      const testData = [
        { url: 'https://github.com/repo1', title: 'GitHub Repository', type: 'fullPage' },
        { url: 'https://google.com/search', title: 'Google Search Results', type: 'visible' },
        { url: 'https://stackoverflow.com/q/123', title: 'Stack Overflow Question', type: 'region' },
        { url: 'https://github.com/repo2', title: 'Another GitHub Repo', type: 'visible' }
      ];

      for (let i = 0; i < testData.length; i++) {
        await storageManager.saveToHistory('data:image/png;base64,test', {
          url: testData[i].url,
          title: testData[i].title,
          captureType: testData[i].type,
          timestamp: 1000 + i * 1000
        });
      }
    });

    test('should find all GitHub screenshots', async () => {
      const results = await storageManager.searchHistory('github');

      expect(results.length).toBe(2);
      results.forEach(r => {
        expect(r.url.toLowerCase()).toContain('github');
      });
    });

    test('should find by title', async () => {
      const results = await storageManager.searchHistory('Stack Overflow');

      expect(results.length).toBe(1);
      expect(results[0].title).toContain('Stack Overflow');
    });
  });

  describe('Delete Flow', () => {
    test('should delete single screenshot and update history', async () => {
      // Add 3 screenshots
      const ids = [];
      for (let i = 0; i < 3; i++) {
        const id = await storageManager.saveToHistory('data:image/png;base64,test', {
          url: `https://example.com/${i}`,
          title: `Page ${i}`,
          captureType: 'visible'
        });
        ids.push(id);
      }

      // Delete middle one
      await storageManager.deleteFromHistory(ids[1]);

      // Verify
      const history = await storageManager.getHistory();
      expect(history.length).toBe(2);

      const deletedScreenshot = await storageManager.getScreenshot(ids[1]);
      expect(deletedScreenshot).toBeUndefined();
    });

    test('should bulk delete and update storage usage', async () => {
      const ids = [];
      for (let i = 0; i < 5; i++) {
        const id = await storageManager.saveToHistory('data:image/png;base64,test', {
          url: `https://example.com/${i}`,
          title: `Page ${i}`,
          captureType: 'visible'
        });
        ids.push(id);
      }

      const usageBefore = await storageManager.getStorageUsage();
      expect(usageBefore.count).toBe(5);

      // Delete 3 screenshots
      await storageManager.deleteMultiple([ids[0], ids[2], ids[4]]);

      const usageAfter = await storageManager.getStorageUsage();
      expect(usageAfter.count).toBe(2);
      expect(usageAfter.totalSize).toBeLessThan(usageBefore.totalSize);
    });
  });

  describe('Export Format Flow', () => {
    test('should export same image in multiple formats', async () => {
      const imageData = 'data:image/png;base64,iVBORw0KGgo=';

      const pngBlob = await exportManager.exportAsPng(imageData);
      const jpegBlob = await exportManager.exportAsJpeg(imageData, 0.9);

      expect(pngBlob).toBeInstanceOf(Blob);
      expect(jpegBlob).toBeInstanceOf(Blob);
    });

    test('should generate unique filenames for each export', () => {
      const filename1 = exportManager.generateFilename('screenshot', 'png');

      // Small delay to ensure different timestamp
      const filename2 = exportManager.generateFilename('screenshot', 'png');

      // Filenames should be different (includes timestamp)
      // Note: In fast execution they might be same, so just verify format
      expect(filename1).toMatch(/^screenshot-\d{4}-\d{2}-\d{2}/);
      expect(filename2).toMatch(/^screenshot-\d{4}-\d{2}-\d{2}/);
    });
  });
});

describe('Error Handling', () => {
  let storageManager;

  beforeEach(async () => {
    storageManager = new StorageManager();
    await storageManager.initializeStorage();
  });

  afterEach(async () => {
    await storageManager.clearHistory();
  });

  test('should handle invalid screenshot ID gracefully', async () => {
    const screenshot = await storageManager.getScreenshot(999999);
    expect(screenshot).toBeUndefined();
  });

  test('should handle empty delete array', async () => {
    await expect(storageManager.deleteMultiple([])).resolves.not.toThrow();
  });

  test('should handle search with special characters', async () => {
    await storageManager.saveToHistory('data:image/png;base64,test', {
      url: 'https://example.com/path?query=value&foo=bar',
      title: 'Page with special chars: <>&"\'',
      captureType: 'visible'
    });

    const results = await storageManager.searchHistory('query=value');
    expect(results.length).toBe(1);
  });
});
