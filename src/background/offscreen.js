// PageGrabb Offscreen Document - Handles canvas operations

// Validate data URL format
function isValidDataUrl(str) {
  if (typeof str !== 'string') return false;
  return str.startsWith('data:image/') && str.includes(';base64,');
}

// Validate numeric bounds
function isValidBounds(bounds) {
  if (!bounds || typeof bounds !== 'object') return false;
  const { x, y, width, height } = bounds;
  return (
    typeof x === 'number' && isFinite(x) &&
    typeof y === 'number' && isFinite(y) &&
    typeof width === 'number' && isFinite(width) && width > 0 &&
    typeof height === 'number' && isFinite(height) && height > 0
  );
}

// Validate captures array
function isValidCaptures(captures) {
  if (!Array.isArray(captures) || captures.length === 0) return false;
  return captures.every(c =>
    isValidDataUrl(c.dataUrl) &&
    typeof c.x === 'number' && isFinite(c.x) &&
    typeof c.y === 'number' && isFinite(c.y) &&
    typeof c.width === 'number' && isFinite(c.width) &&
    typeof c.height === 'number' && isFinite(c.height)
  );
}

function isValidDimensions(width, height) {
  return typeof width === 'number' && typeof height === 'number' &&
         width > 0 && height > 0;
}

function handleAsync(promise, sendResponse) {
  promise
    .then(imageData => sendResponse({ imageData }))
    .catch(error => sendResponse({ error: error.message }));
  return true;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.target !== 'offscreen') {
    return false;
  }

  switch (message.type) {
    case 'STITCH_IMAGES':
      if (!isValidCaptures(message.captures)) {
        sendResponse({ error: 'Invalid captures data' });
        return true;
      }
      if (!isValidDimensions(message.totalWidth, message.totalHeight)) {
        sendResponse({ error: 'Invalid dimensions' });
        return true;
      }
      return handleAsync(
        stitchImages(message.captures, message.totalWidth, message.totalHeight),
        sendResponse
      );

    case 'CROP_IMAGE':
      if (!isValidDataUrl(message.imageData)) {
        sendResponse({ error: 'Invalid image data' });
        return true;
      }
      if (!isValidBounds(message.bounds)) {
        sendResponse({ error: 'Invalid bounds' });
        return true;
      }
      return handleAsync(
        cropImage(message.imageData, message.bounds),
        sendResponse
      );

    case 'CREATE_THUMBNAIL':
      if (!isValidDataUrl(message.imageData)) {
        sendResponse({ error: 'Invalid image data' });
        return true;
      }
      return handleAsync(
        createThumbnail(message.imageData, message.maxSize || 200),
        sendResponse
      );

    default:
      return false;
  }
});

async function stitchImages(captures, totalWidth, totalHeight) {
  const canvas = document.createElement('canvas');
  canvas.width = totalWidth;
  canvas.height = totalHeight;
  const ctx = canvas.getContext('2d');

  // Fill with white background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, totalWidth, totalHeight);

  // Load and draw each capture
  for (const capture of captures) {
    const img = await loadImage(capture.dataUrl);

    // Calculate actual draw dimensions (handle last row/column which might be partial)
    const drawWidth = Math.min(capture.width, totalWidth - capture.x);
    const drawHeight = Math.min(capture.height, totalHeight - capture.y);

    ctx.drawImage(
      img,
      0, 0, drawWidth, drawHeight,
      capture.x, capture.y, drawWidth, drawHeight
    );
  }

  return canvas.toDataURL('image/png');
}

async function cropImage(imageData, bounds) {
  const img = await loadImage(imageData);

  const canvas = document.createElement('canvas');
  const dpr = bounds.devicePixelRatio || 1;

  canvas.width = bounds.width * dpr;
  canvas.height = bounds.height * dpr;

  const ctx = canvas.getContext('2d');

  ctx.drawImage(
    img,
    bounds.x * dpr, bounds.y * dpr, bounds.width * dpr, bounds.height * dpr,
    0, 0, canvas.width, canvas.height
  );

  return canvas.toDataURL('image/png');
}

function loadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = dataUrl;
  });
}

async function createThumbnail(dataUrl, maxSize) {
  const img = await loadImage(dataUrl);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  // Calculate thumbnail dimensions maintaining aspect ratio
  let width = img.width;
  let height = img.height;

  if (width > height) {
    if (width > maxSize) {
      height = (height * maxSize) / width;
      width = maxSize;
    }
  } else {
    if (height > maxSize) {
      width = (width * maxSize) / height;
      height = maxSize;
    }
  }

  canvas.width = width;
  canvas.height = height;
  ctx.drawImage(img, 0, 0, width, height);

  return canvas.toDataURL('image/jpeg', 0.7);
}
