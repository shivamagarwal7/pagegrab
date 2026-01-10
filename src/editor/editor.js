// PageGrab Editor - Canvas-based annotation tool

import { ExportManager } from '../utils/export.js';
import { StorageManager } from '../utils/storage.js';
import { CloudManager } from '../utils/cloud.js';

class EditorController {
  constructor() {
    this.canvas = document.getElementById('editor-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.overlayCanvas = document.getElementById('overlay-canvas');
    this.overlayCtx = this.overlayCanvas.getContext('2d');

    this.exportManager = new ExportManager();
    this.storageManager = new StorageManager();
    this.cloudManager = new CloudManager();

    // State
    this.currentTool = 'select';
    this.strokeColor = '#e94560';
    this.fillColor = '#ffffff';
    this.strokeSize = 3;
    this.isDrawing = false;
    this.startX = 0;
    this.startY = 0;

    // Image data
    this.originalImage = null;
    this.imageData = null;
    this.metadata = {};

    // History for undo/redo
    this.history = [];
    this.historyIndex = -1;
    this.maxHistory = 50;

    // Drawing state
    this.currentPath = [];
    this.shapes = [];

    this.init();
  }

  async init() {
    await this.loadImage();
    this.bindEvents();
    this.updateUI();
  }

  async loadImage() {
    // Get pending edit from storage
    const result = await chrome.storage.local.get('pendingEdit');
    if (result.pendingEdit) {
      const { imageData, metadata } = result.pendingEdit;
      this.imageData = imageData;
      this.metadata = metadata;

      // Clear pending edit
      await chrome.storage.local.remove('pendingEdit');

      // Load image onto canvas
      const img = new Image();
      img.onload = () => {
        this.originalImage = img;
        this.canvas.width = img.width;
        this.canvas.height = img.height;
        this.overlayCanvas.width = img.width;
        this.overlayCanvas.height = img.height;

        this.ctx.drawImage(img, 0, 0);
        this.saveToHistory();
        this.updateDimensions();
      };
      img.src = imageData;
    }
  }

  bindEvents() {
    // Tool buttons
    document.querySelectorAll('.tool-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tool = e.currentTarget.dataset.tool;
        this.setTool(tool);
      });
    });

    // Color pickers
    document.getElementById('stroke-color').addEventListener('input', (e) => {
      this.strokeColor = e.target.value;
    });

    document.getElementById('fill-color').addEventListener('input', (e) => {
      this.fillColor = e.target.value;
    });

    // Stroke size
    const strokeSizeInput = document.getElementById('stroke-size');
    strokeSizeInput.addEventListener('input', (e) => {
      this.strokeSize = parseInt(e.target.value);
      document.getElementById('stroke-size-value').textContent = this.strokeSize;
    });

    // Canvas events
    this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
    this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
    this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
    this.canvas.addEventListener('mouseleave', (e) => this.handleMouseUp(e));

    // Action buttons
    document.getElementById('btn-undo').addEventListener('click', () => this.undo());
    document.getElementById('btn-redo').addEventListener('click', () => this.redo());
    document.getElementById('btn-copy').addEventListener('click', () => this.copyToClipboard());
    document.getElementById('btn-save').addEventListener('click', () => this.showSaveDialog());
    document.getElementById('btn-upload').addEventListener('click', () => this.uploadToCloud());

    // Save dialog
    document.getElementById('save-cancel').addEventListener('click', () => this.hideSaveDialog());
    document.getElementById('save-confirm').addEventListener('click', () => this.saveImage());
    document.getElementById('save-format').addEventListener('change', (e) => {
      const qualityGroup = document.getElementById('quality-group');
      qualityGroup.style.display = e.target.value === 'jpeg' ? 'block' : 'none';
    });
    document.getElementById('save-quality').addEventListener('input', (e) => {
      document.getElementById('quality-value').textContent = e.target.value + '%';
    });

    // Text dialog
    document.getElementById('text-cancel').addEventListener('click', () => this.hideTextDialog());
    document.getElementById('text-confirm').addEventListener('click', () => this.addText());

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => this.handleKeyboard(e));
  }

  setTool(tool) {
    this.currentTool = tool;
    document.querySelectorAll('.tool-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });

    // Update cursor
    const cursors = {
      select: 'default',
      pen: 'crosshair',
      highlighter: 'crosshair',
      line: 'crosshair',
      arrow: 'crosshair',
      rectangle: 'crosshair',
      ellipse: 'crosshair',
      text: 'text',
      blur: 'crosshair',
      crop: 'crosshair'
    };
    this.canvas.style.cursor = cursors[tool] || 'default';
  }

  handleMouseDown(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;

    this.startX = (e.clientX - rect.left) * scaleX;
    this.startY = (e.clientY - rect.top) * scaleY;
    this.isDrawing = true;

    if (this.currentTool === 'pen' || this.currentTool === 'highlighter') {
      this.currentPath = [{ x: this.startX, y: this.startY }];
    } else if (this.currentTool === 'text') {
      this.showTextDialog(this.startX, this.startY);
      this.isDrawing = false;
    }
  }

  handleMouseMove(e) {
    if (!this.isDrawing) return;

    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;

    const currentX = (e.clientX - rect.left) * scaleX;
    const currentY = (e.clientY - rect.top) * scaleY;

    // Clear overlay
    this.overlayCtx.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);

    switch (this.currentTool) {
      case 'pen':
      case 'highlighter':
        this.currentPath.push({ x: currentX, y: currentY });
        this.drawPath(this.overlayCtx, this.currentPath, this.currentTool === 'highlighter');
        break;
      case 'line':
        this.drawLine(this.overlayCtx, this.startX, this.startY, currentX, currentY);
        break;
      case 'arrow':
        this.drawArrow(this.overlayCtx, this.startX, this.startY, currentX, currentY);
        break;
      case 'rectangle':
        this.drawRect(this.overlayCtx, this.startX, this.startY, currentX, currentY);
        break;
      case 'ellipse':
        this.drawEllipse(this.overlayCtx, this.startX, this.startY, currentX, currentY);
        break;
      case 'blur':
        this.drawBlurPreview(this.overlayCtx, this.startX, this.startY, currentX, currentY);
        break;
      case 'crop':
        this.drawCropPreview(this.overlayCtx, this.startX, this.startY, currentX, currentY);
        break;
    }
  }

  handleMouseUp(e) {
    if (!this.isDrawing) return;
    this.isDrawing = false;

    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;

    const endX = (e.clientX - rect.left) * scaleX;
    const endY = (e.clientY - rect.top) * scaleY;

    // Clear overlay
    this.overlayCtx.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);

    // Draw on main canvas
    switch (this.currentTool) {
      case 'pen':
      case 'highlighter':
        this.drawPath(this.ctx, this.currentPath, this.currentTool === 'highlighter');
        break;
      case 'line':
        this.drawLine(this.ctx, this.startX, this.startY, endX, endY);
        break;
      case 'arrow':
        this.drawArrow(this.ctx, this.startX, this.startY, endX, endY);
        break;
      case 'rectangle':
        this.drawRect(this.ctx, this.startX, this.startY, endX, endY);
        break;
      case 'ellipse':
        this.drawEllipse(this.ctx, this.startX, this.startY, endX, endY);
        break;
      case 'blur':
        this.applyBlur(this.startX, this.startY, endX, endY);
        break;
      case 'crop':
        this.applyCrop(this.startX, this.startY, endX, endY);
        break;
    }

    if (this.currentTool !== 'select') {
      this.saveToHistory();
    }
  }

  drawPath(ctx, path, isHighlighter = false) {
    if (path.length < 2) return;

    ctx.beginPath();
    ctx.moveTo(path[0].x, path[0].y);

    for (let i = 1; i < path.length; i++) {
      ctx.lineTo(path[i].x, path[i].y);
    }

    ctx.strokeStyle = this.strokeColor;
    ctx.lineWidth = this.strokeSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (isHighlighter) {
      ctx.globalAlpha = 0.3;
      ctx.lineWidth = this.strokeSize * 3;
    }

    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  drawLine(ctx, x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = this.strokeColor;
    ctx.lineWidth = this.strokeSize;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  drawArrow(ctx, x1, y1, x2, y2) {
    const headLength = 15;
    const angle = Math.atan2(y2 - y1, x2 - x1);

    // Draw line
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = this.strokeColor;
    ctx.lineWidth = this.strokeSize;
    ctx.stroke();

    // Draw arrowhead
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLength * Math.cos(angle - Math.PI / 6),
      y2 - headLength * Math.sin(angle - Math.PI / 6)
    );
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLength * Math.cos(angle + Math.PI / 6),
      y2 - headLength * Math.sin(angle + Math.PI / 6)
    );
    ctx.stroke();
  }

  drawRect(ctx, x1, y1, x2, y2) {
    const width = x2 - x1;
    const height = y2 - y1;

    ctx.beginPath();
    ctx.rect(x1, y1, width, height);
    ctx.strokeStyle = this.strokeColor;
    ctx.lineWidth = this.strokeSize;
    ctx.stroke();
  }

  drawEllipse(ctx, x1, y1, x2, y2) {
    const centerX = (x1 + x2) / 2;
    const centerY = (y1 + y2) / 2;
    const radiusX = Math.abs(x2 - x1) / 2;
    const radiusY = Math.abs(y2 - y1) / 2;

    ctx.beginPath();
    ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, 2 * Math.PI);
    ctx.strokeStyle = this.strokeColor;
    ctx.lineWidth = this.strokeSize;
    ctx.stroke();
  }

  drawBlurPreview(ctx, x1, y1, x2, y2) {
    ctx.strokeStyle = '#888';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1;
    ctx.strokeRect(
      Math.min(x1, x2),
      Math.min(y1, y2),
      Math.abs(x2 - x1),
      Math.abs(y2 - y1)
    );
    ctx.setLineDash([]);
  }

  drawCropPreview(ctx, x1, y1, x2, y2) {
    // Darken outside area
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);

    // Clear selection area
    ctx.clearRect(
      Math.min(x1, x2),
      Math.min(y1, y2),
      Math.abs(x2 - x1),
      Math.abs(y2 - y1)
    );

    // Draw selection border
    ctx.strokeStyle = '#e94560';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(
      Math.min(x1, x2),
      Math.min(y1, y2),
      Math.abs(x2 - x1),
      Math.abs(y2 - y1)
    );
    ctx.setLineDash([]);
  }

  applyBlur(x1, y1, x2, y2) {
    const left = Math.min(x1, x2);
    const top = Math.min(y1, y2);
    const width = Math.abs(x2 - x1);
    const height = Math.abs(y2 - y1);

    if (width < 5 || height < 5) return;

    // Get image data
    const imageData = this.ctx.getImageData(left, top, width, height);
    const data = imageData.data;

    // Pixelate effect
    const pixelSize = 10;
    for (let y = 0; y < height; y += pixelSize) {
      for (let x = 0; x < width; x += pixelSize) {
        // Get average color for this block
        let r = 0, g = 0, b = 0, count = 0;

        for (let py = 0; py < pixelSize && y + py < height; py++) {
          for (let px = 0; px < pixelSize && x + px < width; px++) {
            const i = ((y + py) * width + (x + px)) * 4;
            r += data[i];
            g += data[i + 1];
            b += data[i + 2];
            count++;
          }
        }

        r = Math.round(r / count);
        g = Math.round(g / count);
        b = Math.round(b / count);

        // Set all pixels in block to average
        for (let py = 0; py < pixelSize && y + py < height; py++) {
          for (let px = 0; px < pixelSize && x + px < width; px++) {
            const i = ((y + py) * width + (x + px)) * 4;
            data[i] = r;
            data[i + 1] = g;
            data[i + 2] = b;
          }
        }
      }
    }

    this.ctx.putImageData(imageData, left, top);
  }

  applyCrop(x1, y1, x2, y2) {
    const left = Math.min(x1, x2);
    const top = Math.min(y1, y2);
    const width = Math.abs(x2 - x1);
    const height = Math.abs(y2 - y1);

    if (width < 10 || height < 10) return;

    // Get cropped image data
    const imageData = this.ctx.getImageData(left, top, width, height);

    // Resize canvas
    this.canvas.width = width;
    this.canvas.height = height;
    this.overlayCanvas.width = width;
    this.overlayCanvas.height = height;

    // Put cropped image
    this.ctx.putImageData(imageData, 0, 0);

    this.updateDimensions();
    this.setTool('select');
  }

  showTextDialog(x, y) {
    this.textPosition = { x, y };
    document.getElementById('text-modal').classList.add('active');
    document.getElementById('text-input').focus();
  }

  hideTextDialog() {
    document.getElementById('text-modal').classList.remove('active');
    document.getElementById('text-input').value = '';
  }

  addText() {
    const text = document.getElementById('text-input').value;
    const fontSize = parseInt(document.getElementById('text-size').value);

    if (!text.trim()) {
      this.hideTextDialog();
      return;
    }

    this.ctx.font = `${fontSize}px sans-serif`;
    this.ctx.fillStyle = this.strokeColor;
    this.ctx.fillText(text, this.textPosition.x, this.textPosition.y);

    this.saveToHistory();
    this.hideTextDialog();
  }

  saveToHistory() {
    // Remove any redo states
    this.history = this.history.slice(0, this.historyIndex + 1);

    // Add current state
    const imageData = this.canvas.toDataURL('image/png');
    this.history.push(imageData);

    // Limit history size
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    } else {
      this.historyIndex++;
    }

    this.updateHistoryButtons();
  }

  undo() {
    if (this.historyIndex > 0) {
      this.historyIndex--;
      this.loadHistoryState();
    }
  }

  redo() {
    if (this.historyIndex < this.history.length - 1) {
      this.historyIndex++;
      this.loadHistoryState();
    }
  }

  loadHistoryState() {
    const img = new Image();
    img.onload = () => {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.ctx.drawImage(img, 0, 0);
      this.updateHistoryButtons();
    };
    img.src = this.history[this.historyIndex];
  }

  updateHistoryButtons() {
    document.getElementById('btn-undo').disabled = this.historyIndex <= 0;
    document.getElementById('btn-redo').disabled = this.historyIndex >= this.history.length - 1;
  }

  handleKeyboard(e) {
    // Tool shortcuts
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

    if (!e.ctrlKey && !e.metaKey && toolShortcuts[e.key.toLowerCase()]) {
      this.setTool(toolShortcuts[e.key.toLowerCase()]);
      return;
    }

    // Ctrl shortcuts
    if (e.ctrlKey || e.metaKey) {
      switch (e.key.toLowerCase()) {
        case 'z':
          e.preventDefault();
          if (e.shiftKey) {
            this.redo();
          } else {
            this.undo();
          }
          break;
        case 'y':
          e.preventDefault();
          this.redo();
          break;
        case 's':
          e.preventDefault();
          this.showSaveDialog();
          break;
        case 'c':
          if (!this.isDrawing) {
            e.preventDefault();
            this.copyToClipboard();
          }
          break;
      }
    }

    // Escape
    if (e.key === 'Escape') {
      this.hideSaveDialog();
      this.hideTextDialog();
    }
  }

  async copyToClipboard() {
    const imageData = this.canvas.toDataURL('image/png');
    const success = await this.exportManager.copyToClipboard(imageData);
    this.setStatus(success ? 'Copied to clipboard!' : 'Failed to copy');
  }

  showSaveDialog() {
    const filename = this.exportManager.generateFilename('pagegrab', 'png').replace('.png', '');
    document.getElementById('save-filename').value = filename;
    document.getElementById('save-modal').classList.add('active');
  }

  hideSaveDialog() {
    document.getElementById('save-modal').classList.remove('active');
  }

  async saveImage() {
    const filename = document.getElementById('save-filename').value || 'screenshot';
    const format = document.getElementById('save-format').value;
    const quality = parseInt(document.getElementById('save-quality').value) / 100;
    const saveToHistory = document.getElementById('save-to-history').checked;

    this.setStatus('Saving...');

    try {
      const imageData = this.canvas.toDataURL('image/png');
      let blob;

      switch (format) {
        case 'jpeg':
          blob = await this.exportManager.exportAsJpeg(imageData, quality);
          break;
        case 'pdf':
          blob = await this.exportManager.exportAsPdf(imageData, { title: filename });
          break;
        default:
          blob = await this.exportManager.exportAsPng(imageData);
      }

      const fullFilename = `${filename}.${format}`;
      this.exportManager.downloadBlob(blob, fullFilename);

      if (saveToHistory) {
        await this.storageManager.saveToHistory(imageData, {
          ...this.metadata,
          filename: fullFilename,
          editedAt: Date.now()
        });
      }

      this.setStatus('Saved successfully!');
      this.hideSaveDialog();
    } catch (error) {
      console.error('Save error:', error);
      this.setStatus('Failed to save: ' + error.message);
    }
  }

  async uploadToCloud() {
    this.setStatus('Uploading to Google Drive...');

    try {
      const imageData = this.canvas.toDataURL('image/png');
      const blob = await this.exportManager.exportAsPng(imageData);
      const filename = this.exportManager.generateFilename('pagegrab', 'png');

      const file = await this.cloudManager.uploadFile(blob, filename);
      const links = await this.cloudManager.getShareableLink(file.id);

      // Copy link to clipboard
      await navigator.clipboard.writeText(links.viewLink);

      this.setStatus('Uploaded! Link copied to clipboard');
    } catch (error) {
      console.error('Upload error:', error);
      this.setStatus('Upload failed: ' + error.message);
    }
  }

  updateDimensions() {
    document.getElementById('image-dimensions').textContent =
      `${this.canvas.width} x ${this.canvas.height}`;
  }

  setStatus(message) {
    document.getElementById('status-text').textContent = message;
  }

  updateUI() {
    this.updateHistoryButtons();
    this.updateDimensions();
  }
}

// Initialize editor
document.addEventListener('DOMContentLoaded', () => {
  new EditorController();
});
