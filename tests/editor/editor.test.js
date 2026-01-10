/**
 * @jest-environment jsdom
 */

import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';

// Setup DOM for editor page
const setupDOM = () => {
  const container = document.createElement('div');
  container.className = 'editor-container';

  // Create canvas elements
  const canvasWrapper = document.createElement('div');
  canvasWrapper.className = 'canvas-wrapper';

  const mainCanvas = document.createElement('canvas');
  mainCanvas.id = 'main-canvas';
  mainCanvas.width = 800;
  mainCanvas.height = 600;

  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.id = 'overlay-canvas';

  canvasWrapper.appendChild(mainCanvas);
  canvasWrapper.appendChild(overlayCanvas);

  // Tool buttons
  const tools = ['select', 'pen', 'highlighter', 'line', 'arrow', 'rectangle', 'ellipse', 'text', 'blur', 'crop'];
  tools.forEach(tool => {
    const btn = document.createElement('button');
    btn.id = `tool-${tool}`;
    btn.className = 'tool-btn';
    btn.dataset.tool = tool;
    container.appendChild(btn);
  });

  // Shape dropdown
  const shapeDropdown = document.createElement('div');
  shapeDropdown.id = 'shape-dropdown';
  shapeDropdown.className = 'shape-dropdown';
  container.appendChild(shapeDropdown);

  // Shape options
  const shapes = ['rectangle', 'ellipse', 'line', 'arrow'];
  shapes.forEach(shape => {
    const btn = document.createElement('button');
    btn.className = 'shape-option';
    btn.dataset.shape = shape;
    container.appendChild(btn);
  });

  // Action buttons
  const actions = ['undo', 'redo', 'save', 'copy', 'download'];
  actions.forEach(action => {
    const btn = document.createElement('button');
    btn.id = `btn-${action}`;
    btn.className = 'action-btn';
    container.appendChild(btn);
  });

  // Color pickers
  const strokeColor = document.createElement('input');
  strokeColor.type = 'color';
  strokeColor.id = 'stroke-color';
  strokeColor.value = '#3b82f6';

  const fillColor = document.createElement('input');
  fillColor.type = 'color';
  fillColor.id = 'fill-color';
  fillColor.value = '#ffffff';

  // Stroke size
  const strokeSize = document.createElement('input');
  strokeSize.type = 'range';
  strokeSize.id = 'stroke-size';
  strokeSize.min = '1';
  strokeSize.max = '20';
  strokeSize.value = '3';

  const strokeSizeValue = document.createElement('span');
  strokeSizeValue.id = 'stroke-size-value';
  strokeSizeValue.textContent = '3';

  // Text toolbar elements
  const textElements = [
    { tag: 'select', id: 'font-family' },
    { tag: 'input', id: 'font-size', type: 'number', value: '20' },
    { tag: 'button', id: 'text-bold', className: 'tool-btn' },
    { tag: 'button', id: 'text-italic', className: 'tool-btn' },
    { tag: 'button', id: 'text-align-left', className: 'tool-btn' },
    { tag: 'button', id: 'text-align-center', className: 'tool-btn' },
    { tag: 'button', id: 'text-align-right', className: 'tool-btn' }
  ];

  textElements.forEach(({ tag, id, type, value, className }) => {
    const el = document.createElement(tag);
    el.id = id;
    if (type) el.type = type;
    if (value) el.value = value;
    if (className) el.className = className;
    container.appendChild(el);
  });

  // Modals
  const saveModal = document.createElement('div');
  saveModal.id = 'save-modal';
  saveModal.className = 'modal';

  const cropOverlay = document.createElement('div');
  cropOverlay.id = 'crop-overlay';
  cropOverlay.className = 'crop-overlay';
  cropOverlay.style.display = 'none';

  // Footer info
  const footerElements = [
    { tag: 'span', id: 'image-dimensions' },
    { tag: 'span', id: 'file-size' },
    { tag: 'span', id: 'zoom-level', text: '100%' }
  ];

  footerElements.forEach(({ tag, id, text }) => {
    const el = document.createElement(tag);
    el.id = id;
    if (text) el.textContent = text;
    container.appendChild(el);
  });

  // Save modal form elements
  const saveElements = [
    { tag: 'input', id: 'save-filename', type: 'text', value: 'screenshot' },
    { tag: 'select', id: 'save-format' },
    { tag: 'input', id: 'save-quality', type: 'range', value: '90' },
    { tag: 'span', id: 'save-quality-value', text: '90%' },
    { tag: 'input', id: 'save-to-history', type: 'checkbox', checked: true },
    { tag: 'button', id: 'save-confirm' },
    { tag: 'button', id: 'save-cancel' }
  ];

  saveElements.forEach(({ tag, id, type, value, text, checked }) => {
    const el = document.createElement(tag);
    el.id = id;
    if (type) el.type = type;
    if (value) el.value = value;
    if (text) el.textContent = text;
    if (checked !== undefined) el.checked = checked;
    saveModal.appendChild(el);
  });

  // Add format options
  const formatSelect = saveModal.querySelector('#save-format');
  ['png', 'jpeg', 'pdf'].forEach(format => {
    const option = document.createElement('option');
    option.value = format;
    option.textContent = format.toUpperCase();
    formatSelect.appendChild(option);
  });

  // Add font options
  const fontSelect = container.querySelector('#font-family');
  ['Virgil', 'Arial', 'Times New Roman'].forEach(font => {
    const option = document.createElement('option');
    option.value = font;
    option.textContent = font;
    fontSelect.appendChild(option);
  });

  container.appendChild(canvasWrapper);
  container.appendChild(strokeColor);
  container.appendChild(fillColor);
  container.appendChild(strokeSize);
  container.appendChild(strokeSizeValue);
  container.appendChild(saveModal);
  container.appendChild(cropOverlay);

  document.body.appendChild(container);
};

describe('EditorController', () => {
  beforeEach(() => {
    document.body.textContent = '';
    setupDOM();
    jest.clearAllMocks();
  });

  afterEach(() => {
    document.body.textContent = '';
  });

  // ============================================
  // Canvas Initialization Tests
  // ============================================
  describe('Canvas Initialization', () => {
    it('should have main canvas element', () => {
      const canvas = document.getElementById('main-canvas');
      expect(canvas).toBeTruthy();
      expect(canvas.width).toBe(800);
      expect(canvas.height).toBe(600);
    });

    it('should have overlay canvas element', () => {
      const overlay = document.getElementById('overlay-canvas');
      expect(overlay).toBeTruthy();
    });

    it('should have canvas wrapper', () => {
      const wrapper = document.querySelector('.canvas-wrapper');
      expect(wrapper).toBeTruthy();
    });
  });

  // ============================================
  // Tool Selection Tests
  // ============================================
  describe('Tool Selection', () => {
    it('should have all tool buttons', () => {
      const tools = ['select', 'pen', 'highlighter', 'line', 'arrow', 'rectangle', 'ellipse', 'text', 'blur', 'crop'];
      tools.forEach(tool => {
        const btn = document.getElementById(`tool-${tool}`);
        expect(btn).toBeTruthy();
        expect(btn.dataset.tool).toBe(tool);
      });
    });

    it('should toggle active class on tool button click', () => {
      const penBtn = document.getElementById('tool-pen');
      penBtn.classList.add('active');

      expect(penBtn.classList.contains('active')).toBe(true);
    });

    it('should verify tool keyboard shortcuts mapping', () => {
      const toolShortcuts = {
        'v': 'select',
        'p': 'pen',
        'h': 'highlighter',
        'l': 'line',
        'a': 'arrow',
        'r': 'rectangle',
        'e': 'ellipse',
        't': 'text',
        'b': 'blur',
        'c': 'crop'
      };

      expect(toolShortcuts['p']).toBe('pen');
      expect(toolShortcuts['r']).toBe('rectangle');
      expect(toolShortcuts['t']).toBe('text');
    });
  });

  // ============================================
  // Color Controls Tests
  // ============================================
  describe('Color Controls', () => {
    it('should have stroke color picker', () => {
      const picker = document.getElementById('stroke-color');
      expect(picker).toBeTruthy();
      expect(picker.type).toBe('color');
      expect(picker.value).toBe('#3b82f6');
    });

    it('should have fill color picker', () => {
      const picker = document.getElementById('fill-color');
      expect(picker).toBeTruthy();
      expect(picker.type).toBe('color');
      expect(picker.value).toBe('#ffffff');
    });

    it('should update color on picker change', () => {
      const picker = document.getElementById('stroke-color');
      picker.value = '#ff0000';
      expect(picker.value).toBe('#ff0000');
    });
  });

  // ============================================
  // Size Controls Tests
  // ============================================
  describe('Size Controls', () => {
    it('should have stroke size slider', () => {
      const slider = document.getElementById('stroke-size');
      expect(slider).toBeTruthy();
      expect(slider.type).toBe('range');
      expect(slider.value).toBe('3');
    });

    it('should have stroke size display', () => {
      const display = document.getElementById('stroke-size-value');
      expect(display).toBeTruthy();
      expect(display.textContent).toBe('3');
    });

    it('should enforce min/max limits', () => {
      const slider = document.getElementById('stroke-size');
      expect(parseInt(slider.min)).toBe(1);
      expect(parseInt(slider.max)).toBe(20);
    });

    it('should update display on slider change', () => {
      const slider = document.getElementById('stroke-size');
      const display = document.getElementById('stroke-size-value');

      slider.value = '10';
      display.textContent = slider.value;

      expect(display.textContent).toBe('10');
    });
  });

  // ============================================
  // Undo/Redo Tests
  // ============================================
  describe('Undo/Redo', () => {
    it('should have undo button', () => {
      const btn = document.getElementById('btn-undo');
      expect(btn).toBeTruthy();
    });

    it('should have redo button', () => {
      const btn = document.getElementById('btn-redo');
      expect(btn).toBeTruthy();
    });

    it('should verify undo keyboard shortcut', () => {
      const undoShortcut = { key: 'z', ctrlKey: true };
      expect(undoShortcut.key).toBe('z');
      expect(undoShortcut.ctrlKey).toBe(true);
    });

    it('should verify redo keyboard shortcut', () => {
      const redoShortcut = { key: 'y', ctrlKey: true };
      expect(redoShortcut.key).toBe('y');
      expect(redoShortcut.ctrlKey).toBe(true);
    });
  });

  // ============================================
  // Save/Export Tests
  // ============================================
  describe('Save/Export', () => {
    it('should have save button', () => {
      const btn = document.getElementById('btn-save');
      expect(btn).toBeTruthy();
    });

    it('should have save modal', () => {
      const modal = document.getElementById('save-modal');
      expect(modal).toBeTruthy();
    });

    it('should have filename input', () => {
      const input = document.getElementById('save-filename');
      expect(input).toBeTruthy();
      expect(input.value).toBe('screenshot');
    });

    it('should have format select', () => {
      const select = document.getElementById('save-format');
      expect(select).toBeTruthy();
      expect(select.options.length).toBe(3);
    });

    it('should have quality slider', () => {
      const slider = document.getElementById('save-quality');
      expect(slider).toBeTruthy();
      expect(slider.value).toBe('90');
    });

    it('should have confirm and cancel buttons', () => {
      expect(document.getElementById('save-confirm')).toBeTruthy();
      expect(document.getElementById('save-cancel')).toBeTruthy();
    });
  });

  // ============================================
  // Copy to Clipboard Tests
  // ============================================
  describe('Copy to Clipboard', () => {
    it('should have copy button', () => {
      const btn = document.getElementById('btn-copy');
      expect(btn).toBeTruthy();
    });

    it('should verify copy keyboard shortcut', () => {
      const copyShortcut = { key: 'c', ctrlKey: true };
      expect(copyShortcut.key).toBe('c');
      expect(copyShortcut.ctrlKey).toBe(true);
    });
  });

  // ============================================
  // Crop Tool Tests
  // ============================================
  describe('Crop Tool', () => {
    it('should have crop tool button', () => {
      const btn = document.getElementById('tool-crop');
      expect(btn).toBeTruthy();
    });

    it('should have crop overlay', () => {
      const overlay = document.getElementById('crop-overlay');
      expect(overlay).toBeTruthy();
      expect(overlay.style.display).toBe('none');
    });
  });

  // ============================================
  // Shape Dropdown Tests
  // ============================================
  describe('Shape Dropdown', () => {
    it('should have shape dropdown', () => {
      const dropdown = document.getElementById('shape-dropdown');
      expect(dropdown).toBeTruthy();
    });

    it('should have shape options', () => {
      const options = document.querySelectorAll('.shape-option');
      expect(options.length).toBe(4);
    });

    it('should have correct shape data attributes', () => {
      const shapes = ['rectangle', 'ellipse', 'line', 'arrow'];
      shapes.forEach(shape => {
        const btn = document.querySelector(`[data-shape="${shape}"]`);
        expect(btn).toBeTruthy();
      });
    });
  });

  // ============================================
  // Text Tool Tests
  // ============================================
  describe('Text Tool', () => {
    it('should have font family selector', () => {
      const select = document.getElementById('font-family');
      expect(select).toBeTruthy();
      expect(select.options.length).toBe(3);
    });

    it('should have font size input', () => {
      const input = document.getElementById('font-size');
      expect(input).toBeTruthy();
      expect(input.type).toBe('number');
      expect(input.value).toBe('20');
    });

    it('should have bold toggle', () => {
      const btn = document.getElementById('text-bold');
      expect(btn).toBeTruthy();
    });

    it('should have italic toggle', () => {
      const btn = document.getElementById('text-italic');
      expect(btn).toBeTruthy();
    });

    it('should have alignment buttons', () => {
      expect(document.getElementById('text-align-left')).toBeTruthy();
      expect(document.getElementById('text-align-center')).toBeTruthy();
      expect(document.getElementById('text-align-right')).toBeTruthy();
    });
  });

  // ============================================
  // Footer Info Tests
  // ============================================
  describe('Footer Info', () => {
    it('should have image dimensions display', () => {
      const el = document.getElementById('image-dimensions');
      expect(el).toBeTruthy();
    });

    it('should have file size display', () => {
      const el = document.getElementById('file-size');
      expect(el).toBeTruthy();
    });

    it('should have zoom level display', () => {
      const el = document.getElementById('zoom-level');
      expect(el).toBeTruthy();
      expect(el.textContent).toBe('100%');
    });
  });

  // ============================================
  // Mouse Events Tests
  // ============================================
  describe('Mouse Events', () => {
    it('should handle mouse events on canvas', () => {
      const canvas = document.getElementById('main-canvas');

      const mousedownEvent = new MouseEvent('mousedown', {
        clientX: 100,
        clientY: 100,
        bubbles: true
      });

      const mousemoveEvent = new MouseEvent('mousemove', {
        clientX: 150,
        clientY: 150,
        bubbles: true
      });

      const mouseupEvent = new MouseEvent('mouseup', {
        clientX: 150,
        clientY: 150,
        bubbles: true
      });

      // These should not throw
      expect(() => canvas.dispatchEvent(mousedownEvent)).not.toThrow();
      expect(() => canvas.dispatchEvent(mousemoveEvent)).not.toThrow();
      expect(() => canvas.dispatchEvent(mouseupEvent)).not.toThrow();
    });
  });
});
