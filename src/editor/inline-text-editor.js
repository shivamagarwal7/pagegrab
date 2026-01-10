// PageGrabb Inline Text Editor - Excalidraw-style text editing

export class InlineTextEditor {
  constructor(canvasWrapper, onCommit) {
    this.canvasWrapper = canvasWrapper;
    this.onCommit = onCommit;
    this.isActive = false;
    this.textElement = null;

    // Text styling state
    this.fontFamily = 'Virgil, cursive';
    this.fontSize = 20;
    this.fontWeight = 'normal';
    this.fontStyle = 'normal';
    this.textAlign = 'left';
    this.color = '#e94560';

    // Position state
    this.x = 0;
    this.y = 0;

    // Bind methods
    this.handleClickOutside = this.handleClickOutside.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
  }

  /**
   * Activate inline text editor at position
   */
  activate(x, y, canvasScale = 1) {
    if (this.isActive) {
      this.deactivate();
    }

    this.x = x;
    this.y = y;
    this.isActive = true;

    // Create editable element
    this.textElement = document.createElement('div');
    this.textElement.className = 'inline-text-editor';
    this.textElement.contentEditable = 'true';
    this.textElement.spellcheck = false;

    // Position the editor
    this.updatePosition(canvasScale);

    // Apply styling
    this.updateElementStyle();

    // Add to canvas wrapper
    this.canvasWrapper.appendChild(this.textElement);

    // Focus and set up listeners
    requestAnimationFrame(() => {
      this.textElement.focus();

      // Add event listeners after a short delay to prevent immediate commit
      setTimeout(() => {
        document.addEventListener('mousedown', this.handleClickOutside);
        document.addEventListener('keydown', this.handleKeyDown);
      }, 100);
    });
  }

  /**
   * Update element position based on canvas scale
   */
  updatePosition(canvasScale = 1) {
    if (!this.textElement) return;

    const scaledX = this.x / canvasScale;
    const scaledY = this.y / canvasScale;

    this.textElement.style.left = `${scaledX}px`;
    this.textElement.style.top = `${scaledY}px`;
  }

  /**
   * Update the element's visual style
   */
  updateElementStyle() {
    if (!this.textElement) return;

    this.textElement.style.fontFamily = this.fontFamily;
    this.textElement.style.fontSize = `${this.fontSize}px`;
    this.textElement.style.fontWeight = this.fontWeight;
    this.textElement.style.fontStyle = this.fontStyle;
    this.textElement.style.textAlign = this.textAlign;
    this.textElement.style.color = this.color;
  }

  /**
   * Handle click outside to commit text
   */
  handleClickOutside(e) {
    if (!this.textElement) return;

    // Check if click is outside the text element
    if (!this.textElement.contains(e.target)) {
      this.deactivate();
    }
  }

  /**
   * Handle keyboard events
   */
  handleKeyDown(e) {
    if (!this.isActive) return;

    // Escape cancels without committing
    if (e.key === 'Escape') {
      this.cancel();
      return;
    }

    // Ctrl/Cmd + Enter commits
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      this.deactivate();
      return;
    }

    // Handle text styling shortcuts
    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'b') {
        e.preventDefault();
        this.toggleBold();
      } else if (e.key === 'i') {
        e.preventDefault();
        this.toggleItalic();
      }
    }
  }

  /**
   * Deactivate and commit text to canvas
   */
  deactivate() {
    if (!this.isActive || !this.textElement) return;

    const text = this.textElement.innerText.trim();

    // Remove listeners
    document.removeEventListener('mousedown', this.handleClickOutside);
    document.removeEventListener('keydown', this.handleKeyDown);

    // Remove element
    this.textElement.remove();
    this.textElement = null;
    this.isActive = false;

    // Commit text if not empty
    if (text && this.onCommit) {
      this.onCommit({
        text,
        x: this.x,
        y: this.y,
        fontFamily: this.fontFamily,
        fontSize: this.fontSize,
        fontWeight: this.fontWeight,
        fontStyle: this.fontStyle,
        textAlign: this.textAlign,
        color: this.color
      });
    }
  }

  /**
   * Cancel without committing
   */
  cancel() {
    if (!this.isActive || !this.textElement) return;

    // Remove listeners
    document.removeEventListener('mousedown', this.handleClickOutside);
    document.removeEventListener('keydown', this.handleKeyDown);

    // Remove element without committing
    this.textElement.remove();
    this.textElement = null;
    this.isActive = false;
  }

  /**
   * Update font family
   */
  setFontFamily(family) {
    this.fontFamily = family;
    this.updateElementStyle();
  }

  /**
   * Update font size
   */
  setFontSize(size) {
    this.fontSize = size;
    this.updateElementStyle();
  }

  /**
   * Toggle bold
   */
  toggleBold() {
    this.fontWeight = this.fontWeight === 'bold' ? 'normal' : 'bold';
    this.updateElementStyle();
    return this.fontWeight === 'bold';
  }

  /**
   * Toggle italic
   */
  toggleItalic() {
    this.fontStyle = this.fontStyle === 'italic' ? 'normal' : 'italic';
    this.updateElementStyle();
    return this.fontStyle === 'italic';
  }

  /**
   * Set text alignment
   */
  setTextAlign(align) {
    this.textAlign = align;
    this.updateElementStyle();
  }

  /**
   * Set text color
   */
  setColor(color) {
    this.color = color;
    this.updateElementStyle();
  }

  /**
   * Check if editor is currently active
   */
  isEditing() {
    return this.isActive;
  }

  /**
   * Get current style settings
   */
  getStyle() {
    return {
      fontFamily: this.fontFamily,
      fontSize: this.fontSize,
      fontWeight: this.fontWeight,
      fontStyle: this.fontStyle,
      textAlign: this.textAlign,
      color: this.color
    };
  }

  /**
   * Set all style settings at once
   */
  setStyle(style) {
    if (style.fontFamily) this.fontFamily = style.fontFamily;
    if (style.fontSize) this.fontSize = style.fontSize;
    if (style.fontWeight) this.fontWeight = style.fontWeight;
    if (style.fontStyle) this.fontStyle = style.fontStyle;
    if (style.textAlign) this.textAlign = style.textAlign;
    if (style.color) this.color = style.color;
    this.updateElementStyle();
  }
}
