/**
 * Tests for CloudManager utility (Google Drive integration)
 */

import { jest } from '@jest/globals';
import { CloudManager } from '../../src/utils/cloud.js';

describe('CloudManager', () => {
  let cloudManager;

  beforeEach(() => {
    cloudManager = new CloudManager();

    // Reset Chrome identity mocks
    chrome.identity.getAuthToken.mockImplementation(({ interactive }, callback) => {
      callback('mock-token-123');
    });
  });

  describe('authenticate', () => {
    test('should get auth token from Chrome identity API', async () => {
      const token = await cloudManager.authenticate();

      expect(chrome.identity.getAuthToken).toHaveBeenCalledWith(
        { interactive: true },
        expect.any(Function)
      );
      expect(token).toBe('mock-token-123');
      expect(cloudManager.accessToken).toBe('mock-token-123');
    });

    test('should reject on authentication error', async () => {
      chrome.identity.getAuthToken.mockImplementation(({ interactive }, callback) => {
        chrome.runtime.lastError = { message: 'Auth failed' };
        callback(undefined);
        chrome.runtime.lastError = null;
      });

      await expect(cloudManager.authenticate()).rejects.toThrow('Auth failed');
    });
  });

  describe('revokeToken', () => {
    test('should remove cached auth token', async () => {
      cloudManager.accessToken = 'test-token';

      await cloudManager.revokeToken();

      expect(chrome.identity.removeCachedAuthToken).toHaveBeenCalledWith(
        { token: 'test-token' },
        expect.any(Function)
      );
      expect(cloudManager.accessToken).toBeNull();
    });

    test('should do nothing if no token exists', async () => {
      cloudManager.accessToken = null;

      await cloudManager.revokeToken();

      expect(chrome.identity.removeCachedAuthToken).not.toHaveBeenCalled();
    });
  });

  describe('ensureAuthenticated', () => {
    test('should authenticate if no token exists', async () => {
      cloudManager.accessToken = null;

      const token = await cloudManager.ensureAuthenticated();

      expect(token).toBe('mock-token-123');
    });

    test('should return existing token if already authenticated', async () => {
      cloudManager.accessToken = 'existing-token';

      const token = await cloudManager.ensureAuthenticated();

      expect(token).toBe('existing-token');
      expect(chrome.identity.getAuthToken).not.toHaveBeenCalled();
    });
  });

  describe('uploadFile', () => {
    beforeEach(() => {
      cloudManager.accessToken = 'mock-token';

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ id: 'file-123', name: 'test.png' })
      });
    });

    test('should upload file to Google Drive', async () => {
      const blob = new Blob(['test'], { type: 'image/png' });
      const result = await cloudManager.uploadFile(blob, 'test.png');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('googleapis.com/upload/drive/v3/files'),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Authorization': 'Bearer mock-token'
          })
        })
      );
      expect(result.id).toBe('file-123');
    });

    test('should include folder parent if provided', async () => {
      const blob = new Blob(['test'], { type: 'image/png' });
      await cloudManager.uploadFile(blob, 'test.png', 'folder-123');

      expect(fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: expect.stringContaining('folder-123')
        })
      );
    });

    test('should throw on upload failure', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({ error: { message: 'Upload failed' } })
      });

      const blob = new Blob(['test'], { type: 'image/png' });

      await expect(cloudManager.uploadFile(blob, 'test.png')).rejects.toThrow('Upload failed');
    });
  });

  describe('getShareableLink', () => {
    beforeEach(() => {
      cloudManager.accessToken = 'mock-token';

      global.fetch = jest.fn()
        .mockResolvedValueOnce({ ok: true }) // Permission creation
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({
            webViewLink: 'https://drive.google.com/view/123',
            webContentLink: 'https://drive.google.com/download/123'
          })
        });
    });

    test('should create permission and return links', async () => {
      const links = await cloudManager.getShareableLink('file-123');

      expect(fetch).toHaveBeenCalledTimes(2);
      expect(links.viewLink).toBe('https://drive.google.com/view/123');
      expect(links.downloadLink).toBe('https://drive.google.com/download/123');
    });
  });

  describe('listFolders', () => {
    beforeEach(() => {
      cloudManager.accessToken = 'mock-token';

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          files: [
            { id: 'folder-1', name: 'Screenshots' },
            { id: 'folder-2', name: 'Documents' }
          ]
        })
      });
    });

    test('should list folders from root', async () => {
      const folders = await cloudManager.listFolders();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('root'),
        expect.any(Object)
      );
      expect(folders.length).toBe(2);
    });

    test('should list folders from specific parent', async () => {
      await cloudManager.listFolders('parent-folder');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('parent-folder'),
        expect.any(Object)
      );
    });
  });

  describe('createFolder', () => {
    beforeEach(() => {
      cloudManager.accessToken = 'mock-token';

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ id: 'new-folder-123', name: 'New Folder' })
      });
    });

    test('should create folder in root', async () => {
      const folder = await cloudManager.createFolder('New Folder');

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('googleapis.com/drive/v3/files'),
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('application/vnd.google-apps.folder')
        })
      );
      expect(folder.name).toBe('New Folder');
    });

    test('should create folder with parent', async () => {
      await cloudManager.createFolder('Subfolder', 'parent-123');

      expect(fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: expect.stringContaining('parent-123')
        })
      );
    });
  });

  describe('getUserInfo', () => {
    beforeEach(() => {
      cloudManager.accessToken = 'mock-token';

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          user: {
            emailAddress: 'test@example.com',
            displayName: 'Test User',
            photoLink: 'https://example.com/avatar.jpg'
          }
        })
      });
    });

    test('should fetch user info', async () => {
      const userInfo = await cloudManager.getUserInfo();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('about'),
        expect.objectContaining({
          headers: { 'Authorization': 'Bearer mock-token' }
        })
      );
      expect(userInfo.email).toBe('test@example.com');
    });
  });

  describe('getStorageQuota', () => {
    beforeEach(() => {
      cloudManager.accessToken = 'mock-token';

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          storageQuota: {
            usage: '1073741824',
            limit: '16106127360',
            usageInDrive: '536870912'
          }
        })
      });
    });

    test('should fetch storage quota', async () => {
      const quota = await cloudManager.getStorageQuota();

      expect(quota.used).toBe(1073741824);
      expect(quota.limit).toBe(16106127360);
      expect(quota.usedInDrive).toBe(536870912);
    });
  });

  describe('blobToBase64', () => {
    test('should convert blob to base64 string', async () => {
      const blob = new Blob(['test content'], { type: 'text/plain' });

      // Mock FileReader
      const mockReader = {
        readAsDataURL: jest.fn(function() {
          this.result = 'data:text/plain;base64,dGVzdCBjb250ZW50';
          this.onloadend();
        }),
        onloadend: null,
        onerror: null
      };
      global.FileReader = jest.fn(() => mockReader);

      const base64 = await cloudManager.blobToBase64(blob);

      expect(base64).toBe('dGVzdCBjb250ZW50');
    });
  });
});
