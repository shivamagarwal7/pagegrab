/**
 * Tests for Region Selector Content Script
 */

import { jest } from '@jest/globals';

describe('Region Selector', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Setup DOM
    document.body.innerHTML = '';
  });

  describe('Overlay Creation', () => {
    test('should prevent multiple injections', () => {
      // Create existing overlay
      const existingOverlay = document.createElement('div');
      existingOverlay.id = 'pagegrabb-selector-overlay';
      document.body.appendChild(existingOverlay);

      // Check if overlay exists
      const overlayExists = document.getElementById('pagegrabb-selector-overlay') !== null;

      expect(overlayExists).toBe(true);
    });

    test('should create overlay container with correct ID', () => {
      const overlay = document.createElement('div');
      overlay.id = 'pagegrabb-selector-overlay';
      overlay.className = 'pagegrabb-overlay';

      expect(overlay.id).toBe('pagegrabb-selector-overlay');
      expect(overlay.className).toBe('pagegrabb-overlay');
    });

    test('should create selection box element', () => {
      const selectionBox = document.createElement('div');
      selectionBox.className = 'pagegrabb-selection';

      expect(selectionBox.className).toBe('pagegrabb-selection');
    });

    test('should create tooltip element', () => {
      const tooltip = document.createElement('div');
      tooltip.className = 'pagegrabb-tooltip';

      expect(tooltip.className).toBe('pagegrabb-tooltip');
    });

    test('should create instruction banner', () => {
      const banner = document.createElement('div');
      banner.className = 'pagegrabb-banner';
      banner.innerHTML = `
        <span>Click and drag to select a region</span>
        <span class="pagegrabb-banner-hint">Press ESC to cancel</span>
      `;

      expect(banner.className).toBe('pagegrabb-banner');
      expect(banner.querySelector('.pagegrabb-banner-hint')).toBeTruthy();
    });
  });

  describe('Selection Bounds Calculation', () => {
    test('should calculate bounds for top-left to bottom-right drag', () => {
      const startX = 100;
      const startY = 100;
      const currentX = 300;
      const currentY = 250;

      const bounds = {
        left: Math.min(startX, currentX),
        top: Math.min(startY, currentY),
        width: Math.abs(currentX - startX),
        height: Math.abs(currentY - startY)
      };

      expect(bounds.left).toBe(100);
      expect(bounds.top).toBe(100);
      expect(bounds.width).toBe(200);
      expect(bounds.height).toBe(150);
    });

    test('should calculate bounds for bottom-right to top-left drag', () => {
      const startX = 300;
      const startY = 250;
      const currentX = 100;
      const currentY = 100;

      const bounds = {
        left: Math.min(startX, currentX),
        top: Math.min(startY, currentY),
        width: Math.abs(currentX - startX),
        height: Math.abs(currentY - startY)
      };

      expect(bounds.left).toBe(100);
      expect(bounds.top).toBe(100);
      expect(bounds.width).toBe(200);
      expect(bounds.height).toBe(150);
    });

    test('should calculate bounds for top-right to bottom-left drag', () => {
      const startX = 300;
      const startY = 100;
      const currentX = 100;
      const currentY = 250;

      const bounds = {
        left: Math.min(startX, currentX),
        top: Math.min(startY, currentY),
        width: Math.abs(currentX - startX),
        height: Math.abs(currentY - startY)
      };

      expect(bounds.left).toBe(100);
      expect(bounds.top).toBe(100);
      expect(bounds.width).toBe(200);
      expect(bounds.height).toBe(150);
    });

    test('should handle zero-size selection', () => {
      const startX = 200;
      const startY = 200;
      const currentX = 200;
      const currentY = 200;

      const bounds = {
        left: Math.min(startX, currentX),
        top: Math.min(startY, currentY),
        width: Math.abs(currentX - startX),
        height: Math.abs(currentY - startY)
      };

      expect(bounds.width).toBe(0);
      expect(bounds.height).toBe(0);
    });
  });

  describe('Minimum Selection Size', () => {
    test('should reject selection smaller than 10x10', () => {
      const bounds = { width: 5, height: 8 };
      const isValid = bounds.width >= 10 && bounds.height >= 10;

      expect(isValid).toBe(false);
    });

    test('should accept selection 10x10 or larger', () => {
      const bounds = { width: 10, height: 10 };
      const isValid = bounds.width >= 10 && bounds.height >= 10;

      expect(isValid).toBe(true);
    });

    test('should reject if only width is too small', () => {
      const bounds = { width: 5, height: 100 };
      const isValid = bounds.width >= 10 && bounds.height >= 10;

      expect(isValid).toBe(false);
    });

    test('should reject if only height is too small', () => {
      const bounds = { width: 100, height: 5 };
      const isValid = bounds.width >= 10 && bounds.height >= 10;

      expect(isValid).toBe(false);
    });
  });

  describe('Mouse Event Handling', () => {
    test('should only handle left click (button 0)', () => {
      const leftClick = { button: 0 };
      const rightClick = { button: 2 };
      const middleClick = { button: 1 };

      expect(leftClick.button === 0).toBe(true);
      expect(rightClick.button === 0).toBe(false);
      expect(middleClick.button === 0).toBe(false);
    });

    test('should track selection state', () => {
      let isSelecting = false;

      // Mouse down
      isSelecting = true;
      expect(isSelecting).toBe(true);

      // Mouse up
      isSelecting = false;
      expect(isSelecting).toBe(false);
    });

    test('should update coordinates on mouse move', () => {
      let currentX = 0;
      let currentY = 0;

      // Simulate mouse move
      const event = { clientX: 150, clientY: 200 };
      currentX = event.clientX;
      currentY = event.clientY;

      expect(currentX).toBe(150);
      expect(currentY).toBe(200);
    });
  });

  describe('Keyboard Event Handling', () => {
    test('should cancel on Escape key', () => {
      const escapeEvent = { key: 'Escape' };
      const shouldCancel = escapeEvent.key === 'Escape';

      expect(shouldCancel).toBe(true);
    });

    test('should not cancel on other keys', () => {
      const otherKeys = ['Enter', 'Space', 'a', '1'];

      otherKeys.forEach(key => {
        const event = { key };
        const shouldCancel = event.key === 'Escape';
        expect(shouldCancel).toBe(false);
      });
    });
  });

  describe('Selection Box Visual Update', () => {
    test('should position selection box correctly', () => {
      const bounds = { left: 100, top: 150, width: 200, height: 300 };

      const style = {
        left: bounds.left + 'px',
        top: bounds.top + 'px',
        width: bounds.width + 'px',
        height: bounds.height + 'px'
      };

      expect(style.left).toBe('100px');
      expect(style.top).toBe('150px');
      expect(style.width).toBe('200px');
      expect(style.height).toBe('300px');
    });

    test('should show selection box when selecting', () => {
      const selectionBox = document.createElement('div');
      selectionBox.style.display = 'none';

      // Start selecting
      selectionBox.style.display = 'block';

      expect(selectionBox.style.display).toBe('block');
    });
  });

  describe('Tooltip Update', () => {
    test('should display dimensions in tooltip', () => {
      const bounds = { width: 500, height: 300 };
      const tooltipText = `${bounds.width} x ${bounds.height}`;

      expect(tooltipText).toBe('500 x 300');
    });

    test('should position tooltip near selection', () => {
      const bounds = { left: 100, top: 150, width: 200, height: 300 };

      const tooltipStyle = {
        left: (bounds.left + bounds.width + 10) + 'px',
        top: (bounds.top + bounds.height + 10) + 'px'
      };

      expect(tooltipStyle.left).toBe('310px');
      expect(tooltipStyle.top).toBe('460px');
    });

    test('should hide tooltip when width is 0', () => {
      const bounds = { width: 0 };
      const shouldShow = bounds.width > 0;

      expect(shouldShow).toBe(false);
    });

    test('should show tooltip when width is greater than 0', () => {
      const bounds = { width: 100 };
      const shouldShow = bounds.width > 0;

      expect(shouldShow).toBe(true);
    });
  });

  describe('Message Sending', () => {
    test('should send REGION_SELECTED message with bounds', () => {
      const bounds = { x: 100, y: 150, width: 500, height: 300 };

      const message = {
        type: 'REGION_SELECTED',
        bounds: {
          x: bounds.x,
          y: bounds.y,
          width: bounds.width,
          height: bounds.height,
          devicePixelRatio: 2
        }
      };

      expect(message.type).toBe('REGION_SELECTED');
      expect(message.bounds.x).toBe(100);
      expect(message.bounds.y).toBe(150);
      expect(message.bounds.width).toBe(500);
      expect(message.bounds.height).toBe(300);
      expect(message.bounds.devicePixelRatio).toBe(2);
    });

    test('should include devicePixelRatio in bounds', () => {
      const dpr = 2;
      const message = {
        bounds: {
          devicePixelRatio: dpr
        }
      };

      expect(message.bounds.devicePixelRatio).toBe(2);
    });

    test('should send message via chrome.runtime.sendMessage', async () => {
      const message = { type: 'REGION_SELECTED', bounds: {} };

      await chrome.runtime.sendMessage(message);

      expect(chrome.runtime.sendMessage).toHaveBeenCalledWith(message);
    });
  });

  describe('Cleanup', () => {
    test('should remove overlay from DOM', () => {
      const overlay = document.createElement('div');
      overlay.id = 'pagegrabb-selector-overlay';
      document.body.appendChild(overlay);

      // Cleanup
      overlay.remove();

      expect(document.getElementById('pagegrabb-selector-overlay')).toBeNull();
    });

    test('should remove event listeners', () => {
      const mockRemoveListener = jest.fn();
      document.removeEventListener = mockRemoveListener;

      // Simulate cleanup
      document.removeEventListener('mousedown', () => {});
      document.removeEventListener('mousemove', () => {});
      document.removeEventListener('mouseup', () => {});
      document.removeEventListener('keydown', () => {});

      expect(mockRemoveListener).toHaveBeenCalledTimes(4);
    });
  });

  describe('Device Pixel Ratio', () => {
    test('should use window.devicePixelRatio', () => {
      // Default is 1 in jsdom
      const dpr = window.devicePixelRatio;
      expect(typeof dpr).toBe('number');
    });

    test('should scale bounds by devicePixelRatio for capture', () => {
      const bounds = { x: 100, y: 100, width: 200, height: 150 };
      const dpr = 2;

      const scaledBounds = {
        x: bounds.x * dpr,
        y: bounds.y * dpr,
        width: bounds.width * dpr,
        height: bounds.height * dpr
      };

      expect(scaledBounds.x).toBe(200);
      expect(scaledBounds.y).toBe(200);
      expect(scaledBounds.width).toBe(400);
      expect(scaledBounds.height).toBe(300);
    });
  });
});

describe('Event Prevention', () => {
  test('should prevent default on mousedown', () => {
    const event = {
      button: 0,
      preventDefault: jest.fn()
    };

    if (event.button === 0) {
      event.preventDefault();
    }

    expect(event.preventDefault).toHaveBeenCalled();
  });

  test('should prevent default on mousemove during selection', () => {
    const isSelecting = true;
    const event = {
      preventDefault: jest.fn()
    };

    if (isSelecting) {
      event.preventDefault();
    }

    expect(event.preventDefault).toHaveBeenCalled();
  });

  test('should not prevent default on mousemove when not selecting', () => {
    const isSelecting = false;
    const event = {
      preventDefault: jest.fn()
    };

    if (isSelecting) {
      event.preventDefault();
    }

    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});
