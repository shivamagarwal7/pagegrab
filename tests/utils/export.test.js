/**
 * Tests for ExportManager utility
 */

import { jest } from '@jest/globals';
import { ExportManager } from '../../src/utils/export.js';

describe('ExportManager', () => {
  let exportManager;
  const testImageData = 'data:image/png;base64,iVBORw0KGgo=';

  beforeEach(() => {
    exportManager = new ExportManager();
  });

  describe('dataUrlToBlob', () => {
    test('should convert data URL to blob', async () => {
      const blob = await exportManager.dataUrlToBlob(testImageData);

      expect(blob).toBeInstanceOf(Blob);
    });

    test('should handle PNG format', async () => {
      const blob = await exportManager.dataUrlToBlob(testImageData, 'png');

      expect(blob).toBeInstanceOf(Blob);
    });

    test('should convert to JPEG format', async () => {
      const blob = await exportManager.dataUrlToBlob(testImageData, 'jpeg');

      expect(blob).toBeInstanceOf(Blob);
    });
  });

  describe('convertFormat', () => {
    test('should convert PNG to JPEG', async () => {
      const result = await exportManager.convertFormat(testImageData, 'jpeg');

      expect(result).toContain('data:image/');
    });

    test('should accept quality parameter', async () => {
      const highQuality = await exportManager.convertFormat(testImageData, 'jpeg', 1.0);
      const lowQuality = await exportManager.convertFormat(testImageData, 'jpeg', 0.5);

      expect(highQuality).toBeDefined();
      expect(lowQuality).toBeDefined();
    });
  });

  describe('exportAsPng', () => {
    test('should return a blob', async () => {
      const blob = await exportManager.exportAsPng(testImageData);

      expect(blob).toBeInstanceOf(Blob);
    });
  });

  describe('exportAsJpeg', () => {
    test('should return a blob', async () => {
      const blob = await exportManager.exportAsJpeg(testImageData);

      expect(blob).toBeInstanceOf(Blob);
    });

    test('should accept quality parameter', async () => {
      const blob = await exportManager.exportAsJpeg(testImageData, 0.8);

      expect(blob).toBeInstanceOf(Blob);
    });
  });

  describe('copyToClipboard', () => {
    test('should call clipboard API', async () => {
      const result = await exportManager.copyToClipboard(testImageData);

      expect(navigator.clipboard.write).toHaveBeenCalled();
      expect(result).toBe(true);
    });

    test('should return false on clipboard error', async () => {
      navigator.clipboard.write.mockRejectedValueOnce(new Error('Clipboard error'));

      const result = await exportManager.copyToClipboard(testImageData);

      expect(result).toBe(false);
    });
  });

  describe('generateFilename', () => {
    test('should generate filename with timestamp', () => {
      const filename = exportManager.generateFilename('screenshot', 'png');

      expect(filename).toMatch(/^screenshot-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.png$/);
    });

    test('should use default prefix and format', () => {
      const filename = exportManager.generateFilename();

      expect(filename).toContain('screenshot');
      expect(filename).toEndWith('.png');
    });

    test('should respect custom prefix', () => {
      const filename = exportManager.generateFilename('pagegrabb', 'jpeg');

      expect(filename).toContain('pagegrabb');
      expect(filename).toEndWith('.jpeg');
    });
  });

  describe('downloadBlob', () => {
    test('should create download link and trigger click', () => {
      const mockClick = jest.fn();
      const mockRemoveChild = jest.fn();

      jest.spyOn(document, 'createElement').mockReturnValue({
        href: '',
        download: '',
        click: mockClick,
        style: {}
      });
      jest.spyOn(document.body, 'appendChild').mockReturnValue();
      jest.spyOn(document.body, 'removeChild').mockImplementation(mockRemoveChild);

      const blob = new Blob(['test'], { type: 'image/png' });
      exportManager.downloadBlob(blob, 'test.png');

      expect(mockClick).toHaveBeenCalled();
    });
  });
});

describe('ExportManager - PDF Export', () => {
  let exportManager;
  const testImageData = 'data:image/png;base64,iVBORw0KGgo=';

  beforeEach(() => {
    exportManager = new ExportManager();

    // Mock jsPDF
    global.jspdf = {
      jsPDF: class {
        constructor() {
          this.pages = 1;
        }
        addImage() {}
        addPage() { this.pages++; }
        output(type) {
          if (type === 'blob') {
            return new Blob(['pdf-content'], { type: 'application/pdf' });
          }
          return 'pdf-data';
        }
      }
    };
    exportManager.jsPdfLoaded = true;
  });

  describe('exportAsPdf', () => {
    test('should return a PDF blob', async () => {
      const blob = await exportManager.exportAsPdf(testImageData);

      expect(blob).toBeInstanceOf(Blob);
    });

    test('should accept title option', async () => {
      const blob = await exportManager.exportAsPdf(testImageData, { title: 'Test PDF' });

      expect(blob).toBeInstanceOf(Blob);
    });

    test('should accept orientation option', () => {
      // Test orientation parameter handling
      const orientations = ['landscape', 'portrait', 'auto'];
      orientations.forEach(orientation => {
        expect(() => {
          exportManager.exportAsPdf(testImageData, { orientation });
        }).not.toThrow();
      });
    });
  });
});
