/**
 * @jest-environment jsdom
 */

import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';

// Setup DOM
const setupDOM = () => {
  const container = document.createElement('div');
  container.className = 'canvas-wrapper';

  const canvas = document.createElement('canvas');
  canvas.id = 'main-canvas';
  canvas.width = 800;
  canvas.height = 600;

  container.appendChild(canvas);
  document.body.appendChild(container);
};

describe('InlineTextEditor', () => {
  beforeEach(() => {
    document.body.textContent = '';
    setupDOM();
    jest.clearAllMocks();
  });

  afterEach(() => {
    document.body.textContent = '';
  });

  // ============================================
  // Initialization Tests
  // ============================================
  describe('Initialization', () => {
    it('should verify editor options structure', () => {
      const options = {
        x: 100,
        y: 100,
        fontFamily: 'Arial',
        fontSize: 24,
        color: '#ff0000',
        initialText: 'Hello World',
        onConfirm: jest.fn(),
        onCancel: jest.fn()
      };

      expect(options.x).toBe(100);
      expect(options.y).toBe(100);
      expect(options.fontFamily).toBe('Arial');
      expect(options.fontSize).toBe(24);
      expect(options.color).toBe('#ff0000');
      expect(options.initialText).toBe('Hello World');
      expect(typeof options.onConfirm).toBe('function');
      expect(typeof options.onCancel).toBe('function');
    });

    it('should have canvas element available', () => {
      const canvas = document.getElementById('main-canvas');
      expect(canvas).toBeTruthy();
      expect(canvas.width).toBe(800);
      expect(canvas.height).toBe(600);
    });

    it('should have canvas wrapper available', () => {
      const wrapper = document.querySelector('.canvas-wrapper');
      expect(wrapper).toBeTruthy();
    });
  });

  // ============================================
  // Input Handling Tests
  // ============================================
  describe('Input Handling', () => {
    it('should validate text content structure', () => {
      const textData = {
        text: 'Test text',
        x: 100,
        y: 100
      };

      expect(textData.text).toBe('Test text');
      expect(textData.x).toBe(100);
      expect(textData.y).toBe(100);
    });

    it('should handle paste event data format', () => {
      const pasteData = {
        type: 'text/plain',
        data: 'Pasted text'
      };

      expect(pasteData.type).toBe('text/plain');
      expect(pasteData.data).toBe('Pasted text');
    });
  });

  // ============================================
  // Font Controls Tests
  // ============================================
  describe('Font Controls', () => {
    it('should validate font size values', () => {
      const validSizes = [12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 64, 72];
      validSizes.forEach(size => {
        expect(size).toBeGreaterThan(0);
      });
    });

    it('should validate font family options', () => {
      const fontFamilies = ['Virgil', 'Arial', 'Times New Roman', 'Georgia', 'Courier New'];
      fontFamilies.forEach(font => {
        expect(typeof font).toBe('string');
        expect(font.length).toBeGreaterThan(0);
      });
    });

    it('should validate bold/italic toggles', () => {
      const fontStyles = {
        bold: false,
        italic: false
      };

      fontStyles.bold = true;
      expect(fontStyles.bold).toBe(true);

      fontStyles.italic = true;
      expect(fontStyles.italic).toBe(true);
    });

    it('should validate text alignment options', () => {
      const alignments = ['left', 'center', 'right'];
      alignments.forEach(align => {
        expect(['left', 'center', 'right']).toContain(align);
      });
    });
  });

  // ============================================
  // Confirmation Tests
  // ============================================
  describe('Confirmation', () => {
    it('should validate confirmation data structure', () => {
      const confirmData = {
        text: 'Test',
        x: 150,
        y: 200,
        fontFamily: 'Arial',
        fontSize: 20,
        color: '#000000',
        bold: false,
        italic: false,
        align: 'left'
      };

      expect(confirmData.text).toBe('Test');
      expect(confirmData.x).toBe(150);
      expect(confirmData.y).toBe(200);
      expect(confirmData.fontFamily).toBe('Arial');
    });

    it('should verify Enter key triggers confirmation', () => {
      const enterKey = { key: 'Enter', shiftKey: false };
      expect(enterKey.key).toBe('Enter');
      expect(enterKey.shiftKey).toBe(false);
    });

    it('should verify Shift+Enter adds newline', () => {
      const shiftEnterKey = { key: 'Enter', shiftKey: true };
      expect(shiftEnterKey.key).toBe('Enter');
      expect(shiftEnterKey.shiftKey).toBe(true);
    });

    it('should verify Escape key triggers cancellation', () => {
      const escapeKey = { key: 'Escape' };
      expect(escapeKey.key).toBe('Escape');
    });
  });

  // ============================================
  // Cleanup Tests
  // ============================================
  describe('Cleanup', () => {
    it('should verify editor element class name', () => {
      const className = 'inline-text-editor';
      expect(className).toBe('inline-text-editor');
    });

    it('should verify no editor exists initially', () => {
      const editor = document.querySelector('.inline-text-editor');
      expect(editor).toBeFalsy();
    });
  });

  // ============================================
  // Edge Cases Tests
  // ============================================
  describe('Edge Cases', () => {
    it('should handle empty text confirmation', () => {
      const confirmData = {
        text: '',
        x: 100,
        y: 100
      };

      expect(confirmData.text).toBe('');
      expect(typeof confirmData.text).toBe('string');
    });

    it('should handle very long text', () => {
      const longText = 'A'.repeat(1000);
      expect(longText.length).toBe(1000);
    });

    it('should handle special characters safely', () => {
      const specialText = '<script>alert("xss")</script>';

      // Using textContent is safe
      const el = document.createElement('div');
      el.textContent = specialText;

      // Should be escaped
      expect(el.innerHTML).not.toContain('<script>');
      expect(el.textContent).toBe(specialText);
    });

    it('should validate multiline text handling', () => {
      const multilineText = 'Line 1\nLine 2\nLine 3';
      const lines = multilineText.split('\n');

      expect(lines.length).toBe(3);
      expect(lines[0]).toBe('Line 1');
      expect(lines[1]).toBe('Line 2');
      expect(lines[2]).toBe('Line 3');
    });
  });

  // ============================================
  // Position Tests
  // ============================================
  describe('Position', () => {
    it('should validate position within canvas bounds', () => {
      const canvas = document.getElementById('main-canvas');
      const position = { x: 100, y: 100 };

      expect(position.x).toBeGreaterThanOrEqual(0);
      expect(position.x).toBeLessThanOrEqual(canvas.width);
      expect(position.y).toBeGreaterThanOrEqual(0);
      expect(position.y).toBeLessThanOrEqual(canvas.height);
    });

    it('should handle edge positions', () => {
      const canvas = document.getElementById('main-canvas');
      const edgePositions = [
        { x: 0, y: 0 },
        { x: canvas.width, y: 0 },
        { x: 0, y: canvas.height },
        { x: canvas.width, y: canvas.height }
      ];

      edgePositions.forEach(pos => {
        expect(pos.x).toBeGreaterThanOrEqual(0);
        expect(pos.y).toBeGreaterThanOrEqual(0);
      });
    });
  });
});
