// PageGrab Region Selector - Injects overlay for region selection

(function() {
  // Prevent multiple injections
  if (document.getElementById('pagegrab-selector-overlay')) {
    return;
  }

  // Create overlay container
  const overlay = document.createElement('div');
  overlay.id = 'pagegrab-selector-overlay';
  overlay.className = 'pagegrab-overlay';

  // Create selection box
  const selectionBox = document.createElement('div');
  selectionBox.className = 'pagegrab-selection';

  // Create dimension tooltip
  const tooltip = document.createElement('div');
  tooltip.className = 'pagegrab-tooltip';

  // Create instruction banner
  const banner = document.createElement('div');
  banner.className = 'pagegrab-banner';
  banner.innerHTML = `
    <span>Click and drag to select a region</span>
    <span class="pagegrab-banner-hint">Press ESC to cancel</span>
  `;

  overlay.appendChild(selectionBox);
  overlay.appendChild(tooltip);
  overlay.appendChild(banner);
  document.body.appendChild(overlay);

  // State
  let isSelecting = false;
  let startX = 0;
  let startY = 0;
  let currentX = 0;
  let currentY = 0;

  // Handle mouse down - start selection
  function handleMouseDown(e) {
    if (e.button !== 0) return; // Only left click

    isSelecting = true;
    startX = e.clientX;
    startY = e.clientY;
    currentX = startX;
    currentY = startY;

    selectionBox.style.display = 'block';
    updateSelectionBox();

    e.preventDefault();
  }

  // Handle mouse move - update selection
  function handleMouseMove(e) {
    if (!isSelecting) return;

    currentX = e.clientX;
    currentY = e.clientY;

    updateSelectionBox();
    e.preventDefault();
  }

  // Handle mouse up - complete selection
  function handleMouseUp(e) {
    if (!isSelecting) return;
    isSelecting = false;

    currentX = e.clientX;
    currentY = e.clientY;

    const bounds = calculateBounds();

    // Minimum selection size
    if (bounds.width < 10 || bounds.height < 10) {
      cleanup();
      return;
    }

    // Send bounds to background script (tabId obtained from sender)
    chrome.runtime.sendMessage({
      type: 'REGION_SELECTED',
      bounds: {
        x: bounds.left,
        y: bounds.top,
        width: bounds.width,
        height: bounds.height,
        devicePixelRatio: window.devicePixelRatio
      }
    });

    cleanup();
  }

  // Handle keyboard
  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      cleanup();
    }
  }

  // Calculate selection bounds
  function calculateBounds() {
    const left = Math.min(startX, currentX);
    const top = Math.min(startY, currentY);
    const width = Math.abs(currentX - startX);
    const height = Math.abs(currentY - startY);

    return { left, top, width, height };
  }

  // Update selection box visual
  function updateSelectionBox() {
    const bounds = calculateBounds();

    selectionBox.style.left = bounds.left + 'px';
    selectionBox.style.top = bounds.top + 'px';
    selectionBox.style.width = bounds.width + 'px';
    selectionBox.style.height = bounds.height + 'px';

    // Update tooltip
    tooltip.textContent = `${bounds.width} x ${bounds.height}`;
    tooltip.style.left = (bounds.left + bounds.width + 10) + 'px';
    tooltip.style.top = (bounds.top + bounds.height + 10) + 'px';
    tooltip.style.display = bounds.width > 0 ? 'block' : 'none';
  }

  // Cleanup and remove overlay
  function cleanup() {
    overlay.remove();
    document.removeEventListener('mousedown', handleMouseDown);
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
    document.removeEventListener('keydown', handleKeyDown);
  }

  // Add event listeners
  overlay.addEventListener('mousedown', handleMouseDown);
  document.addEventListener('mousemove', handleMouseMove);
  document.addEventListener('mouseup', handleMouseUp);
  document.addEventListener('keydown', handleKeyDown);

  // Focus overlay
  overlay.focus();
})();
