// PageGrabb Storage Manager - IndexedDB wrapper for screenshot history

const DB_NAME = 'PageGrabbDB';
const DB_VERSION = 1;
const STORE_NAME = 'screenshots';
const DEFAULT_MAX_STORAGE_MB = 100; // Default maximum storage limit in MB

export class StorageManager {
  constructor() {
    this.db = null;
  }

  async getMaxStorageMB() {
    try {
      const result = await chrome.storage.local.get('settings');
      return result.settings?.maxHistory || DEFAULT_MAX_STORAGE_MB;
    } catch {
      return DEFAULT_MAX_STORAGE_MB;
    }
  }

  async initializeStorage() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, {
            keyPath: 'id',
            autoIncrement: true
          });

          // Create indexes for efficient querying
          store.createIndex('timestamp', 'timestamp', { unique: false });
          store.createIndex('url', 'url', { unique: false });
          store.createIndex('captureType', 'captureType', { unique: false });
        }
      };
    });
  }

  async ensureDb() {
    if (!this.db) {
      await this.initializeStorage();
    }
    return this.db;
  }

  async saveToHistory(imageData, metadata, thumbnail = null) {
    const db = await this.ensureDb();

    // Use provided thumbnail or create one (createThumbnail only works in DOM context)
    if (!thumbnail) {
      thumbnail = await this.createThumbnail(imageData, 200);
    }

    // Calculate file size
    const blob = await this.dataUrlToBlob(imageData);
    const fileSize = blob.size;

    const record = {
      imageData,
      thumbnail,
      fileSize,
      url: metadata.url || '',
      title: metadata.title || 'Untitled',
      captureType: metadata.captureType || 'visible',
      timestamp: metadata.timestamp || Date.now(),
      dimensions: metadata.dimensions || null
    };

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.add(record);

      request.onsuccess = () => {
        // Check storage quota after save
        this.checkStorageQuota();
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getHistory(limit = 50, offset = 0) {
    const db = await this.ensureDb();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const index = store.index('timestamp');

      const results = [];
      let skipped = 0;
      let collected = 0;

      // Open cursor in reverse order (newest first)
      const request = index.openCursor(null, 'prev');

      request.onsuccess = (event) => {
        const cursor = event.target.result;

        if (cursor && collected < limit) {
          if (skipped < offset) {
            skipped++;
            cursor.continue();
          } else {
            // Return metadata and thumbnail, not full image
            const { imageData: _imageData, ...metadata } = cursor.value;
            results.push(metadata);
            collected++;
            cursor.continue();
          }
        } else {
          resolve(results);
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  async getScreenshot(id) {
    const db = await this.ensureDb();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(id);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async deleteFromHistory(id) {
    const db = await this.ensureDb();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async deleteMultiple(ids) {
    const db = await this.ensureDb();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);

      let completed = 0;
      ids.forEach(id => {
        const request = store.delete(id);
        request.onsuccess = () => {
          completed++;
          if (completed === ids.length) resolve();
        };
        request.onerror = () => reject(request.error);
      });

      if (ids.length === 0) resolve();
    });
  }

  async clearHistory() {
    const db = await this.ensureDb();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.clear();

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getStorageUsage() {
    const db = await this.ensureDb();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        const records = request.result;
        const totalSize = records.reduce((sum, r) => sum + (r.fileSize || 0), 0);
        const count = records.length;
        resolve({ totalSize, count });
      };
      request.onerror = () => reject(request.error);
    });
  }

  async checkStorageQuota() {
    const { totalSize } = await this.getStorageUsage();
    const maxStorageMB = await this.getMaxStorageMB();
    const maxBytes = maxStorageMB * 1024 * 1024;

    if (totalSize > maxBytes) {
      // Delete oldest screenshots until under quota
      await this.pruneOldest(totalSize - maxBytes);
    }
  }

  async pruneOldest(bytesToFree) {
    const db = await this.ensureDb();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const index = store.index('timestamp');

      let freedBytes = 0;
      const request = index.openCursor(null, 'next'); // Oldest first

      request.onsuccess = (event) => {
        const cursor = event.target.result;

        if (cursor && freedBytes < bytesToFree) {
          freedBytes += cursor.value.fileSize || 0;
          cursor.delete();
          cursor.continue();
        } else {
          resolve(freedBytes);
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  async searchHistory(query) {
    const db = await this.ensureDb();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        const records = request.result;
        const lowerQuery = query.toLowerCase();

        const filtered = records.filter(r => {
          return (
            (r.title && r.title.toLowerCase().includes(lowerQuery)) ||
            (r.url && r.url.toLowerCase().includes(lowerQuery))
          );
        });

        // Sort by timestamp descending and return without full image data
        filtered.sort((a, b) => b.timestamp - a.timestamp);
        resolve(filtered.map(({ imageData: _imageData, ...metadata }) => metadata));
      };

      request.onerror = () => reject(request.error);
    });
  }

  async createThumbnail(dataUrl, maxSize) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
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

        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.src = dataUrl;
    });
  }

  async dataUrlToBlob(dataUrl) {
    const response = await fetch(dataUrl);
    return response.blob();
  }
}

export default StorageManager;
