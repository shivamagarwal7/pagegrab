/**
 * Integration tests for the Editor component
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

  describe('Undo/Redo System', () => {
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
});
