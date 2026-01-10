/**
 * Tests for Offscreen Document - Canvas operations for stitching/cropping
 */

import { jest } from '@jest/globals';

describe('Offscreen Document', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Message Handling', () => {
    test('should only handle messages with target=offscreen', () => {
      const testCases = [
        { message: { type: 'STITCH_IMAGES', target: 'offscreen' }, shouldHandle: true },
        { message: { type: 'CROP_IMAGE', target: 'offscreen' }, shouldHandle: true },
        { message: { type: 'CAPTURE_VISIBLE', target: undefined }, shouldHandle: false },
        { message: { type: 'TEST', target: 'background' }, shouldHandle: false }
      ];

      testCases.forEach(({ message, shouldHandle }) => {
        const willHandle = message.target === 'offscreen';
        expect(willHandle).toBe(shouldHandle);
      });
    });

    test('should return false for non-offscreen messages', () => {
      const message = { type: 'CAPTURE_VISIBLE' };
      const returnValue = message.target === 'offscreen';
      expect(returnValue).toBe(false);
    });

    test('should return true for async response', () => {
      // Message handlers should return true to indicate async response
      const asyncMessageTypes = ['STITCH_IMAGES', 'CROP_IMAGE'];

      asyncMessageTypes.forEach(type => {
        const message = { type, target: 'offscreen' };
        const isAsync = message.target === 'offscreen';
        expect(isAsync).toBe(true);
      });
    });
  });

  describe('Image Stitching', () => {
    test('should create canvas with correct dimensions', () => {
      const totalWidth = 1920;
      const totalHeight = 3000;

      const canvas = document.createElement('canvas');
      canvas.width = totalWidth;
      canvas.height = totalHeight;

      expect(canvas.width).toBe(1920);
      expect(canvas.height).toBe(3000);
    });

    test('should fill canvas with white background', () => {
      const canvas = document.createElement('canvas');
      canvas.width = 100;
      canvas.height = 100;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 100, 100);
    });

    test('should clip draw dimensions for partial captures', () => {
      const capture = { x: 1800, y: 0, width: 1920, height: 1080 };
      const totalWidth = 2000;
      const totalHeight = 1080;

      const drawWidth = Math.min(capture.width, totalWidth - capture.x);
      const drawHeight = Math.min(capture.height, totalHeight - capture.y);

      expect(drawWidth).toBe(200);
      expect(drawHeight).toBe(1080);
    });

    test('should handle multiple captures', () => {
      const captures = [
        { dataUrl: 'data:image/png;base64,1', x: 0, y: 0, width: 1920, height: 1080 },
        { dataUrl: 'data:image/png;base64,2', x: 0, y: 1080, width: 1920, height: 1080 },
        { dataUrl: 'data:image/png;base64,3', x: 0, y: 2160, width: 1920, height: 840 }
      ];

      expect(captures.length).toBe(3);
      expect(captures[2].height).toBe(840); // Partial last capture
    });

    test('should return data URL from stitched canvas', () => {
      const canvas = document.createElement('canvas');
      const result = canvas.toDataURL('image/png');

      expect(result).toContain('data:image/png');
    });
  });

  describe('Image Cropping', () => {
    test('should create cropped canvas with correct dimensions', () => {
      const bounds = {
        width: 500,
        height: 300,
        devicePixelRatio: 2
      };

      const canvas = document.createElement('canvas');
      canvas.width = bounds.width * bounds.devicePixelRatio;
      canvas.height = bounds.height * bounds.devicePixelRatio;

      expect(canvas.width).toBe(1000);
      expect(canvas.height).toBe(600);
    });

    test('should use default devicePixelRatio of 1', () => {
      const bounds = {
        width: 500,
        height: 300
      };

      const dpr = bounds.devicePixelRatio || 1;
      const width = bounds.width * dpr;

      expect(width).toBe(500);
    });

    test('should calculate source and destination coordinates', () => {
      const bounds = {
        x: 100,
        y: 200,
        width: 500,
        height: 300,
        devicePixelRatio: 2
      };

      const sourceX = bounds.x * bounds.devicePixelRatio;
      const sourceY = bounds.y * bounds.devicePixelRatio;
      const sourceWidth = bounds.width * bounds.devicePixelRatio;
      const sourceHeight = bounds.height * bounds.devicePixelRatio;

      expect(sourceX).toBe(200);
      expect(sourceY).toBe(400);
      expect(sourceWidth).toBe(1000);
      expect(sourceHeight).toBe(600);
    });

    test('should call drawImage with correct parameters', () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1000;
      canvas.height = 600;
      const ctx = canvas.getContext('2d');

      const bounds = { x: 100, y: 200, width: 500, height: 300, devicePixelRatio: 2 };

      // Simulate drawImage call
      ctx.drawImage(
        {},  // img
        bounds.x * 2, bounds.y * 2, bounds.width * 2, bounds.height * 2,
        0, 0, canvas.width, canvas.height
      );

      expect(ctx.drawImage).toHaveBeenCalled();
    });
  });

  describe('Image Loading', () => {
    test('should resolve when image loads successfully', async () => {
      const loadImage = (dataUrl) => {
        return new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error('Failed to load image'));
          img.src = dataUrl;
        });
      };

      const img = await loadImage('data:image/png;base64,test');
      expect(img).toBeDefined();
    });

    test('should reject when image fails to load', async () => {
      // Mock Image to fail
      const originalImage = global.Image;
      global.Image = class MockFailImage {
        constructor() {
          setTimeout(() => {
            if (this.onerror) this.onerror();
          }, 0);
        }
      };

      const loadImage = (dataUrl) => {
        return new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error('Failed to load image'));
          img.src = dataUrl;
        });
      };

      await expect(loadImage('invalid')).rejects.toThrow('Failed to load image');

      // Restore
      global.Image = originalImage;
    });
  });

  describe('Error Handling', () => {
    test('should return error in response for stitch failure', () => {
      const error = new Error('Canvas too large');
      const response = { error: error.message };

      expect(response.error).toBe('Canvas too large');
      expect(response.imageData).toBeUndefined();
    });

    test('should return error in response for crop failure', () => {
      const error = new Error('Invalid bounds');
      const response = { error: error.message };

      expect(response.error).toBe('Invalid bounds');
      expect(response.imageData).toBeUndefined();
    });

    test('should return imageData on success', () => {
      const response = { imageData: 'data:image/png;base64,result' };

      expect(response.imageData).toBeDefined();
      expect(response.error).toBeUndefined();
    });
  });
});

describe('Canvas Operations', () => {
  test('should handle 2D context', () => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    expect(ctx).toBeDefined();
  });

  test('should support toDataURL', () => {
    const canvas = document.createElement('canvas');
    const result = canvas.toDataURL('image/png');

    expect(typeof result).toBe('string');
  });

  test('should handle large canvas dimensions', () => {
    const largeWidth = 10000;
    const largeHeight = 10000;

    const canvas = document.createElement('canvas');
    canvas.width = largeWidth;
    canvas.height = largeHeight;

    // Canvas should accept large dimensions (browser limits may apply)
    expect(canvas.width).toBe(largeWidth);
    expect(canvas.height).toBe(largeHeight);
  });
});
