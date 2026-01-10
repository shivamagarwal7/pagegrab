// PageGrab Offscreen Document - Handles canvas operations

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Only handle messages targeted at offscreen document
  if (message.target !== 'offscreen') {
    return false;
  }

  if (message.type === 'STITCH_IMAGES') {
    stitchImages(message.captures, message.totalWidth, message.totalHeight)
      .then(imageData => sendResponse({ imageData }))
      .catch(error => sendResponse({ error: error.message }));
    return true; // Will respond asynchronously
  }

  if (message.type === 'CROP_IMAGE') {
    cropImage(message.imageData, message.bounds)
      .then(imageData => sendResponse({ imageData }))
      .catch(error => sendResponse({ error: error.message }));
    return true; // Will respond asynchronously
  }

  return false;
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
