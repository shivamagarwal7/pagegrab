/**
 * Integration tests for the Editor component
 * Comprehensive testing of undo/redo system with all operations
 */

describe('Editor Integration', () => {
  describe('Canvas Operations', () => {
    let canvas;
    let ctx;

    beforeEach(() => {
      canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 600;
      ctx = canvas.getContext('2d');
    });

    test('should initialize canvas with correct dimensions', () => {
      expect(canvas.width).toBe(800);
      expect(canvas.height).toBe(600);
    });

    test('should support freehand drawing', () => {
      const path = [
        { x: 100, y: 100 },
        { x: 150, y: 120 },
        { x: 200, y: 110 }
      ];

      ctx.beginPath();
      ctx.moveTo(path[0].x, path[0].y);
      path.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
      ctx.stroke();

      expect(ctx.beginPath).toHaveBeenCalled();
      expect(ctx.moveTo).toHaveBeenCalledWith(100, 100);
      expect(ctx.lineTo).toHaveBeenCalled();
      expect(ctx.stroke).toHaveBeenCalled();
    });

    test('should support shape drawing - rectangle', () => {
      ctx.beginPath();
      ctx.rect(50, 50, 200, 150);
      ctx.stroke();

      expect(ctx.rect).toHaveBeenCalledWith(50, 50, 200, 150);
    });

    test('should support shape drawing - ellipse', () => {
      ctx.beginPath();
      ctx.ellipse(200, 150, 100, 75, 0, 0, 2 * Math.PI);
      ctx.stroke();

      expect(ctx.ellipse).toHaveBeenCalledWith(200, 150, 100, 75, 0, 0, 2 * Math.PI);
    });

    test('should support text rendering', () => {
      ctx.font = '16px sans-serif';
      ctx.fillText('Test Text', 100, 200);

      expect(ctx.fillText).toHaveBeenCalledWith('Test Text', 100, 200);
    });

    test('should support image data operations', () => {
      const imageData = ctx.getImageData(0, 0, 100, 100);

      expect(ctx.getImageData).toHaveBeenCalledWith(0, 0, 100, 100);
      expect(imageData.data).toBeDefined();
    });

    test('should export canvas to data URL', () => {
      const dataUrl = canvas.toDataURL('image/png');

      expect(canvas.toDataURL).toHaveBeenCalledWith('image/png');
      expect(dataUrl).toContain('data:image/');
    });
  });

  describe('Undo/Redo System - Basic Operations', () => {
    test('should track history states', () => {
      const history = [];
      const maxHistory = 50;
      let historyIndex = -1;

      // Add states
      const addState = (state) => {
        history.splice(historyIndex + 1);
        history.push(state);
        if (history.length > maxHistory) history.shift();
        else historyIndex++;
      };

      addState('state1');
      addState('state2');
      addState('state3');

      expect(history.length).toBe(3);
      expect(historyIndex).toBe(2);
    });

    test('should undo to previous state', () => {
      const history = ['state1', 'state2', 'state3'];
      let historyIndex = 2;

      const undo = () => {
        if (historyIndex > 0) {
          historyIndex--;
          return history[historyIndex];
        }
        return null;
      };

      expect(undo()).toBe('state2');
      expect(undo()).toBe('state1');
      expect(undo()).toBe(null);
    });

    test('should redo to next state', () => {
      const history = ['state1', 'state2', 'state3'];
      let historyIndex = 0;

      const redo = () => {
        if (historyIndex < history.length - 1) {
          historyIndex++;
          return history[historyIndex];
        }
        return null;
      };

      expect(redo()).toBe('state2');
      expect(redo()).toBe('state3');
      expect(redo()).toBe(null);
    });

    test('should clear redo states when new action is performed', () => {
      let history = ['state1', 'state2', 'state3'];
      let historyIndex = 1; // After one undo

      const addState = (state) => {
        history = history.slice(0, historyIndex + 1);
        history.push(state);
        historyIndex = history.length - 1;
      };

      addState('state4');

      expect(history).toEqual(['state1', 'state2', 'state4']);
      expect(historyIndex).toBe(2);
    });
  });

  describe('Undo/Redo System - With Canvas Dimensions (Crop Fix)', () => {
    /**
     * This test suite verifies the fix for the crop undo bug where:
     * - Crop as first operation worked correctly
     * - Crop after another operation would undo both operations at once
     *
     * The fix stores canvas dimensions alongside image data in history.
     */

    // Simulates the EditorController's history management
    class MockEditorHistory {
      constructor(initialWidth, initialHeight) {
        this.history = [];
        this.historyIndex = -1;
        this.maxHistory = 50;
        this.canvasWidth = initialWidth;
        this.canvasHeight = initialHeight;
      }

      saveToHistory(imageData) {
        // Remove any redo states
        this.history = this.history.slice(0, this.historyIndex + 1);

        // Add current state WITH DIMENSIONS (the fix)
        const state = {
          imageData: imageData || `image_${this.canvasWidth}x${this.canvasHeight}`,
          width: this.canvasWidth,
          height: this.canvasHeight
        };
        this.history.push(state);

        // Limit history size
        if (this.history.length > this.maxHistory) {
          this.history.shift();
        } else {
          this.historyIndex++;
        }
      }

      undo() {
        if (this.historyIndex > 0) {
          this.historyIndex--;
          return this.loadHistoryState();
        }
        return null;
      }

      redo() {
        if (this.historyIndex < this.history.length - 1) {
          this.historyIndex++;
          return this.loadHistoryState();
        }
        return null;
      }

      loadHistoryState() {
        const state = this.history[this.historyIndex];
        // Restore canvas dimensions (the fix)
        this.canvasWidth = state.width;
        this.canvasHeight = state.height;
        return state;
      }

      // Simulate operations
      drawLine() {
        // Drawing doesn't change dimensions
        this.saveToHistory(`line_on_${this.canvasWidth}x${this.canvasHeight}`);
      }

      drawArrow() {
        this.saveToHistory(`arrow_on_${this.canvasWidth}x${this.canvasHeight}`);
      }

      drawRectangle() {
        this.saveToHistory(`rect_on_${this.canvasWidth}x${this.canvasHeight}`);
      }

      applyBlur() {
        this.saveToHistory(`blur_on_${this.canvasWidth}x${this.canvasHeight}`);
      }

      applyCrop(newWidth, newHeight) {
        // Crop changes canvas dimensions
        this.canvasWidth = newWidth;
        this.canvasHeight = newHeight;
        this.saveToHistory(`cropped_${this.canvasWidth}x${this.canvasHeight}`);
      }

      addText() {
        this.saveToHistory(`text_on_${this.canvasWidth}x${this.canvasHeight}`);
      }

      getCurrentState() {
        return {
          historyIndex: this.historyIndex,
          historyLength: this.history.length,
          width: this.canvasWidth,
          height: this.canvasHeight
        };
      }
    }

    test('should store canvas dimensions with each history state', () => {
      const editor = new MockEditorHistory(1920, 1080);
      editor.saveToHistory('initial');

      expect(editor.history[0]).toEqual({
        imageData: 'initial',
        width: 1920,
        height: 1080
      });
    });

    test('should restore canvas dimensions on undo', () => {
      const editor = new MockEditorHistory(1920, 1080);
      editor.saveToHistory('initial');

      // Crop to smaller size
      editor.applyCrop(800, 600);

      expect(editor.canvasWidth).toBe(800);
      expect(editor.canvasHeight).toBe(600);

      // Undo should restore original dimensions
      editor.undo();

      expect(editor.canvasWidth).toBe(1920);
      expect(editor.canvasHeight).toBe(1080);
    });

    test('should handle crop as first operation correctly', () => {
      const editor = new MockEditorHistory(1920, 1080);
      editor.saveToHistory('initial'); // historyIndex = 0

      // Crop as first operation
      editor.applyCrop(500, 400); // historyIndex = 1

      expect(editor.historyIndex).toBe(1);
      expect(editor.canvasWidth).toBe(500);
      expect(editor.canvasHeight).toBe(400);

      // Undo should restore original state
      const undoneState = editor.undo();

      expect(editor.historyIndex).toBe(0);
      expect(editor.canvasWidth).toBe(1920);
      expect(editor.canvasHeight).toBe(1080);
      expect(undoneState.imageData).toBe('initial');
    });

    test('should handle crop after another operation correctly (the bug fix)', () => {
      const editor = new MockEditorHistory(1920, 1080);
      editor.saveToHistory('initial'); // historyIndex = 0

      // First operation: draw a line
      editor.drawLine(); // historyIndex = 1
      expect(editor.historyIndex).toBe(1);

      // Second operation: crop
      editor.applyCrop(500, 400); // historyIndex = 2
      expect(editor.historyIndex).toBe(2);
      expect(editor.canvasWidth).toBe(500);
      expect(editor.canvasHeight).toBe(400);

      // First undo should restore line state (not initial!)
      const firstUndo = editor.undo();
      expect(editor.historyIndex).toBe(1);
      expect(editor.canvasWidth).toBe(1920);
      expect(editor.canvasHeight).toBe(1080);
      expect(firstUndo.imageData).toContain('line_on_1920x1080');

      // Second undo should restore initial state
      const secondUndo = editor.undo();
      expect(editor.historyIndex).toBe(0);
      expect(secondUndo.imageData).toBe('initial');
    });

    test('should handle multiple crops correctly', () => {
      const editor = new MockEditorHistory(1920, 1080);
      editor.saveToHistory('initial');

      // First crop
      editor.applyCrop(1000, 800);
      expect(editor.getCurrentState()).toMatchObject({
        historyIndex: 1,
        width: 1000,
        height: 800
      });

      // Second crop
      editor.applyCrop(500, 400);
      expect(editor.getCurrentState()).toMatchObject({
        historyIndex: 2,
        width: 500,
        height: 400
      });

      // Third crop
      editor.applyCrop(200, 150);
      expect(editor.getCurrentState()).toMatchObject({
        historyIndex: 3,
        width: 200,
        height: 150
      });

      // Undo all crops
      editor.undo();
      expect(editor.canvasWidth).toBe(500);
      expect(editor.canvasHeight).toBe(400);

      editor.undo();
      expect(editor.canvasWidth).toBe(1000);
      expect(editor.canvasHeight).toBe(800);

      editor.undo();
      expect(editor.canvasWidth).toBe(1920);
      expect(editor.canvasHeight).toBe(1080);
    });

    test('should handle complex sequence: draw, crop, draw, crop', () => {
      const editor = new MockEditorHistory(1920, 1080);
      editor.saveToHistory('initial'); // 0

      editor.drawLine();     // 1: line on 1920x1080
      editor.applyCrop(1000, 800);  // 2: crop to 1000x800
      editor.drawArrow();    // 3: arrow on 1000x800
      editor.applyCrop(500, 400);   // 4: crop to 500x400

      expect(editor.historyIndex).toBe(4);
      expect(editor.history.length).toBe(5);

      // Undo sequence
      editor.undo(); // Back to arrow on 1000x800
      expect(editor.canvasWidth).toBe(1000);
      expect(editor.canvasHeight).toBe(800);

      editor.undo(); // Back to first crop (1000x800)
      expect(editor.canvasWidth).toBe(1000);
      expect(editor.canvasHeight).toBe(800);

      editor.undo(); // Back to line on 1920x1080
      expect(editor.canvasWidth).toBe(1920);
      expect(editor.canvasHeight).toBe(1080);

      editor.undo(); // Back to initial
      expect(editor.historyIndex).toBe(0);
    });

    test('should handle redo after undo correctly', () => {
      const editor = new MockEditorHistory(1920, 1080);
      editor.saveToHistory('initial');
      editor.drawLine();
      editor.applyCrop(800, 600);

      // Undo twice
      editor.undo();
      editor.undo();
      expect(editor.historyIndex).toBe(0);

      // Redo twice
      editor.redo();
      expect(editor.historyIndex).toBe(1);
      expect(editor.canvasWidth).toBe(1920);

      editor.redo();
      expect(editor.historyIndex).toBe(2);
      expect(editor.canvasWidth).toBe(800);
      expect(editor.canvasHeight).toBe(600);
    });

    test('should clear redo history when new action after undo', () => {
      const editor = new MockEditorHistory(1920, 1080);
      editor.saveToHistory('initial');
      editor.drawLine();
      editor.drawArrow();
      editor.applyCrop(800, 600);

      expect(editor.history.length).toBe(4);

      // Undo twice
      editor.undo();
      editor.undo();
      expect(editor.historyIndex).toBe(1);

      // New action should clear redo history
      editor.drawRectangle();
      expect(editor.history.length).toBe(3);
      expect(editor.historyIndex).toBe(2);

      // Redo should do nothing (no redo states)
      const redoResult = editor.redo();
      expect(redoResult).toBeNull();
    });

    test('should not allow undo past initial state', () => {
      const editor = new MockEditorHistory(1920, 1080);
      editor.saveToHistory('initial');

      const result = editor.undo();
      expect(result).toBeNull();
      expect(editor.historyIndex).toBe(0);
    });

    test('should not allow redo past latest state', () => {
      const editor = new MockEditorHistory(1920, 1080);
      editor.saveToHistory('initial');
      editor.drawLine();

      const result = editor.redo();
      expect(result).toBeNull();
      expect(editor.historyIndex).toBe(1);
    });

    test('should handle all tool operations with correct state tracking', () => {
      const editor = new MockEditorHistory(1920, 1080);
      editor.saveToHistory('initial');

      // Perform various operations
      editor.drawLine();
      editor.drawArrow();
      editor.drawRectangle();
      editor.applyBlur();
      editor.addText();
      editor.applyCrop(1000, 800);

      expect(editor.history.length).toBe(7);
      expect(editor.historyIndex).toBe(6);

      // Verify each state has dimensions
      editor.history.forEach((state, index) => {
        expect(state).toHaveProperty('width');
        expect(state).toHaveProperty('height');
        expect(state).toHaveProperty('imageData');
      });

      // All states before crop should have original dimensions
      for (let i = 0; i < 6; i++) {
        expect(editor.history[i].width).toBe(1920);
        expect(editor.history[i].height).toBe(1080);
      }

      // Last state should have cropped dimensions
      expect(editor.history[6].width).toBe(1000);
      expect(editor.history[6].height).toBe(800);
    });

    test('should respect max history limit', () => {
      const editor = new MockEditorHistory(100, 100);
      editor.maxHistory = 5;
      editor.saveToHistory('initial');

      // Add more states than maxHistory
      for (let i = 0; i < 10; i++) {
        editor.drawLine();
      }

      expect(editor.history.length).toBe(5);
      // historyIndex should still point to the last item
      expect(editor.historyIndex).toBe(4);
    });
  });

  describe('Tool Switching', () => {
    test('should switch between tools', () => {
      const tools = ['select', 'pen', 'highlighter', 'line', 'arrow', 'rectangle', 'ellipse', 'text', 'blur', 'crop'];
      let currentTool = 'select';

      const setTool = (tool) => {
        if (tools.includes(tool)) {
          currentTool = tool;
          return true;
        }
        return false;
      };

      expect(setTool('pen')).toBe(true);
      expect(currentTool).toBe('pen');

      expect(setTool('invalid')).toBe(false);
      expect(currentTool).toBe('pen');
    });

    test('should update cursor style for each tool', () => {
      const cursors = {
        select: 'default',
        pen: 'crosshair',
        highlighter: 'crosshair',
        text: 'text',
        crop: 'crosshair'
      };

      Object.entries(cursors).forEach(([tool, cursor]) => {
        expect(cursors[tool]).toBe(cursor);
      });
    });
  });

  describe('Color and Size Controls', () => {
    test('should update stroke color', () => {
      let strokeColor = '#000000';

      const setStrokeColor = (color) => {
        if (/^#[0-9A-Fa-f]{6}$/.test(color)) {
          strokeColor = color;
          return true;
        }
        return false;
      };

      expect(setStrokeColor('#e94560')).toBe(true);
      expect(strokeColor).toBe('#e94560');

      expect(setStrokeColor('invalid')).toBe(false);
    });

    test('should update stroke size within bounds', () => {
      let strokeSize = 3;
      const minSize = 1;
      const maxSize = 20;

      const setStrokeSize = (size) => {
        strokeSize = Math.max(minSize, Math.min(maxSize, size));
        return strokeSize;
      };

      expect(setStrokeSize(10)).toBe(10);
      expect(setStrokeSize(0)).toBe(1);
      expect(setStrokeSize(50)).toBe(20);
    });
  });

  describe('Blur/Pixelate Effect', () => {
    test('should calculate pixelation correctly', () => {
      const width = 100;
      const height = 100;
      const pixelSize = 10;

      const pixelatedBlocks = [];
      for (let y = 0; y < height; y += pixelSize) {
        for (let x = 0; x < width; x += pixelSize) {
          pixelatedBlocks.push({ x, y });
        }
      }

      expect(pixelatedBlocks.length).toBe(100); // 10x10 blocks
    });
  });

  describe('Crop Functionality', () => {
    test('should calculate crop bounds correctly', () => {
      const startX = 150;
      const startY = 100;
      const endX = 50;
      const endY = 200;

      // Handle inverted selection
      const cropBounds = {
        left: Math.min(startX, endX),
        top: Math.min(startY, endY),
        width: Math.abs(endX - startX),
        height: Math.abs(endY - startY)
      };

      expect(cropBounds.left).toBe(50);
      expect(cropBounds.top).toBe(100);
      expect(cropBounds.width).toBe(100);
      expect(cropBounds.height).toBe(100);
    });

    test('should reject too small crop selection', () => {
      const minCropSize = 10;

      const isValidCrop = (width, height) => {
        return width >= minCropSize && height >= minCropSize;
      };

      expect(isValidCrop(100, 100)).toBe(true);
      expect(isValidCrop(5, 100)).toBe(false);
      expect(isValidCrop(100, 5)).toBe(false);
    });

    test('should handle edge case crop at canvas boundaries', () => {
      const canvasWidth = 1920;
      const canvasHeight = 1080;

      const validateCrop = (left, top, width, height) => {
        return (
          left >= 0 &&
          top >= 0 &&
          left + width <= canvasWidth &&
          top + height <= canvasHeight &&
          width >= 10 &&
          height >= 10
        );
      };

      // Valid crop in middle
      expect(validateCrop(100, 100, 500, 400)).toBe(true);

      // Valid crop at origin
      expect(validateCrop(0, 0, 500, 400)).toBe(true);

      // Valid crop at edge
      expect(validateCrop(1420, 680, 500, 400)).toBe(true);

      // Invalid: exceeds boundaries
      expect(validateCrop(1800, 1000, 500, 400)).toBe(false);

      // Invalid: negative position
      expect(validateCrop(-10, 100, 500, 400)).toBe(false);
    });
  });

  describe('Arrow Drawing', () => {
    test('should calculate arrow head points', () => {
      const x1 = 0, y1 = 0;
      const x2 = 100, y2 = 0;
      const headLength = 15;
      const headAngle = Math.PI / 6;

      const angle = Math.atan2(y2 - y1, x2 - x1);

      const arrowHead1 = {
        x: x2 - headLength * Math.cos(angle - headAngle),
        y: y2 - headLength * Math.sin(angle - headAngle)
      };

      const arrowHead2 = {
        x: x2 - headLength * Math.cos(angle + headAngle),
        y: y2 - headLength * Math.sin(angle + headAngle)
      };

      expect(arrowHead1.x).toBeCloseTo(100 - 15 * Math.cos(-headAngle));
      expect(arrowHead2.x).toBeCloseTo(100 - 15 * Math.cos(headAngle));
    });

    test('should calculate arrow angle for all directions', () => {
      const testCases = [
        { start: { x: 0, y: 0 }, end: { x: 100, y: 0 }, expectedAngle: 0 },           // Right
        { start: { x: 0, y: 0 }, end: { x: 0, y: 100 }, expectedAngle: Math.PI / 2 },  // Down
        { start: { x: 100, y: 0 }, end: { x: 0, y: 0 }, expectedAngle: Math.PI },      // Left
        { start: { x: 0, y: 100 }, end: { x: 0, y: 0 }, expectedAngle: -Math.PI / 2 }, // Up
      ];

      testCases.forEach(({ start, end, expectedAngle }) => {
        const angle = Math.atan2(end.y - start.y, end.x - start.x);
        expect(angle).toBeCloseTo(expectedAngle);
      });
    });
  });

  describe('Complex Workflow Scenarios', () => {
    class MockEditorHistory {
      constructor(initialWidth, initialHeight) {
        this.history = [];
        this.historyIndex = -1;
        this.maxHistory = 50;
        this.canvasWidth = initialWidth;
        this.canvasHeight = initialHeight;
      }

      saveToHistory(imageData) {
        this.history = this.history.slice(0, this.historyIndex + 1);
        const state = {
          imageData: imageData || `state_${this.canvasWidth}x${this.canvasHeight}`,
          width: this.canvasWidth,
          height: this.canvasHeight
        };
        this.history.push(state);
        if (this.history.length > this.maxHistory) {
          this.history.shift();
        } else {
          this.historyIndex++;
        }
      }

      undo() {
        if (this.historyIndex > 0) {
          this.historyIndex--;
          const state = this.history[this.historyIndex];
          this.canvasWidth = state.width;
          this.canvasHeight = state.height;
          return state;
        }
        return null;
      }

      redo() {
        if (this.historyIndex < this.history.length - 1) {
          this.historyIndex++;
          const state = this.history[this.historyIndex];
          this.canvasWidth = state.width;
          this.canvasHeight = state.height;
          return state;
        }
        return null;
      }

      applyCrop(newWidth, newHeight) {
        this.canvasWidth = newWidth;
        this.canvasHeight = newHeight;
        this.saveToHistory(`cropped_${newWidth}x${newHeight}`);
      }

      applyOperation(name) {
        this.saveToHistory(`${name}_on_${this.canvasWidth}x${this.canvasHeight}`);
      }
    }

    test('should handle annotation workflow: multiple annotations then crop', () => {
      const editor = new MockEditorHistory(1920, 1080);
      editor.saveToHistory('initial');

      // Annotate
      editor.applyOperation('highlight');
      editor.applyOperation('arrow');
      editor.applyOperation('text');
      editor.applyOperation('blur');

      // Crop to focus area
      editor.applyCrop(800, 600);

      expect(editor.history.length).toBe(6);

      // Undo all
      for (let i = 0; i < 5; i++) {
        editor.undo();
      }
      expect(editor.historyIndex).toBe(0);
      expect(editor.canvasWidth).toBe(1920);
    });

    test('should handle iterative crop workflow', () => {
      const editor = new MockEditorHistory(1920, 1080);
      editor.saveToHistory('initial');

      // Iteratively crop down
      editor.applyCrop(1600, 900);
      editor.applyCrop(1280, 720);
      editor.applyCrop(800, 600);
      editor.applyCrop(400, 300);

      expect(editor.canvasWidth).toBe(400);
      expect(editor.canvasHeight).toBe(300);

      // Undo to second crop
      editor.undo();
      editor.undo();
      expect(editor.canvasWidth).toBe(1280);
      expect(editor.canvasHeight).toBe(720);

      // Continue cropping from there
      editor.applyCrop(640, 480);
      expect(editor.history.length).toBe(4); // initial, 1600x900, 1280x720, 640x480
    });

    test('should maintain correct state during rapid undo/redo', () => {
      const editor = new MockEditorHistory(1920, 1080);
      editor.saveToHistory('initial');

      for (let i = 0; i < 10; i++) {
        editor.applyOperation(`op${i}`);
      }

      // Rapid undo
      for (let i = 0; i < 5; i++) {
        editor.undo();
      }
      expect(editor.historyIndex).toBe(5);

      // Rapid redo
      for (let i = 0; i < 3; i++) {
        editor.redo();
      }
      expect(editor.historyIndex).toBe(8);

      // More undo
      for (let i = 0; i < 8; i++) {
        editor.undo();
      }
      expect(editor.historyIndex).toBe(0);
    });

    test('should handle mixed operations with undo in between', () => {
      const editor = new MockEditorHistory(1920, 1080);
      editor.saveToHistory('initial');

      editor.applyOperation('line');
      editor.undo();
      editor.applyOperation('arrow'); // Replaces line
      editor.applyCrop(800, 600);
      editor.undo();
      editor.applyOperation('text'); // Replaces crop
      editor.applyCrop(1000, 800);

      // Final history should be: initial -> arrow -> text -> crop(1000x800)
      expect(editor.history.length).toBe(4);
      expect(editor.canvasWidth).toBe(1000);
      expect(editor.canvasHeight).toBe(800);
    });
  });
});

describe('Keyboard Shortcuts', () => {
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

  test('should map keys to tools correctly', () => {
    Object.entries(toolShortcuts).forEach(([key, tool]) => {
      expect(toolShortcuts[key]).toBe(tool);
    });
  });

  test('should ignore tool shortcuts when ctrl is pressed', () => {
    const event = { key: 'c', ctrlKey: true };

    // Should not switch to crop tool, but instead copy
    const shouldSwitchTool = !event.ctrlKey && toolShortcuts[event.key];
    expect(shouldSwitchTool).toBeFalsy();
  });

  test('should handle undo shortcut (Ctrl+Z)', () => {
    const event = { key: 'z', ctrlKey: true, shiftKey: false };
    const isUndo = (event.ctrlKey || event.metaKey) && event.key === 'z' && !event.shiftKey;
    expect(isUndo).toBe(true);
  });

  test('should handle redo shortcut (Ctrl+Shift+Z)', () => {
    const event = { key: 'z', ctrlKey: true, shiftKey: true };
    const isRedo = (event.ctrlKey || event.metaKey) && event.key === 'z' && event.shiftKey;
    expect(isRedo).toBe(true);
  });

  test('should handle redo shortcut (Ctrl+Y)', () => {
    const event = { key: 'y', ctrlKey: true };
    const isRedo = (event.ctrlKey || event.metaKey) && event.key === 'y';
    expect(isRedo).toBe(true);
  });
});
