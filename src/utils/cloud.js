// PageGrabb Cloud Manager - Google Drive integration

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';

export class CloudManager {
  constructor() {
    this.accessToken = null;
  }

  async authenticate() {
    return new Promise((resolve, reject) => {
      chrome.identity.getAuthToken({ interactive: true }, (token) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        this.accessToken = token;
        resolve(token);
      });
    });
  }

  async revokeToken() {
    if (!this.accessToken) return;

    return new Promise((resolve) => {
      chrome.identity.removeCachedAuthToken({ token: this.accessToken }, () => {
        this.accessToken = null;
        resolve();
      });
    });
  }

  async ensureAuthenticated() {
    if (!this.accessToken) {
      await this.authenticate();
    }
    return this.accessToken;
  }

  async uploadFile(blob, filename, folderId = null, mimeType = 'image/png') {
    await this.ensureAuthenticated();

    // Create file metadata
    const metadata = {
      name: filename,
      mimeType: mimeType
    };

    if (folderId) {
      metadata.parents = [folderId];
    }

    // Create multipart form data
    const boundary = '-------314159265358979323846';
    const delimiter = '\r\n--' + boundary + '\r\n';
    const closeDelimiter = '\r\n--' + boundary + '--';

    // Convert blob to base64
    const base64Data = await this.blobToBase64(blob);

    const multipartBody =
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      delimiter +
      `Content-Type: ${mimeType}\r\n` +
      'Content-Transfer-Encoding: base64\r\n\r\n' +
      base64Data +
      closeDelimiter;

    const response = await fetch(`${DRIVE_UPLOAD_URL}?uploadType=multipart`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': `multipart/related; boundary="${boundary}"`
      },
      body: multipartBody
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'Upload failed');
    }

    return response.json();
  }

  async getShareableLink(fileId) {
    await this.ensureAuthenticated();

    // Create permission for anyone with link
    await fetch(`${DRIVE_API_BASE}/files/${fileId}/permissions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        role: 'reader',
        type: 'anyone'
      })
    });

    // Get file info with webViewLink
    const response = await fetch(
      `${DRIVE_API_BASE}/files/${fileId}?fields=webViewLink,webContentLink`,
      {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`
        }
      }
    );

    if (!response.ok) {
      throw new Error('Failed to get shareable link');
    }

    const file = await response.json();
    return {
      viewLink: file.webViewLink,
      downloadLink: file.webContentLink
    };
  }

  async listFolders(parentId = 'root') {
    await this.ensureAuthenticated();

    const query = `'${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const response = await fetch(
      `${DRIVE_API_BASE}/files?q=${encodeURIComponent(query)}&fields=files(id,name)&orderBy=name`,
      {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`
        }
      }
    );

    if (!response.ok) {
      throw new Error('Failed to list folders');
    }

    const data = await response.json();
    return data.files;
  }

  async createFolder(name, parentId = null) {
    await this.ensureAuthenticated();

    const metadata = {
      name: name,
      mimeType: 'application/vnd.google-apps.folder'
    };

    if (parentId) {
      metadata.parents = [parentId];
    }

    const response = await fetch(`${DRIVE_API_BASE}/files`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(metadata)
    });

    if (!response.ok) {
      throw new Error('Failed to create folder');
    }

    return response.json();
  }

  async getOrCreateAppFolder() {
    await this.ensureAuthenticated();

    // Use unique folder name to avoid collision with user-created folders
    // Note: With drive.file scope, app can only see folders it created
    const folderName = 'PageGrabb Screenshots';

    // Search for existing folder created by this app
    const query = `name='${folderName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const response = await fetch(
      `${DRIVE_API_BASE}/files?q=${encodeURIComponent(query)}&fields=files(id,name)&spaces=drive`,
      {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`
        }
      }
    );

    if (!response.ok) {
      throw new Error('Failed to search for app folder');
    }

    const data = await response.json();

    // Return existing folder or create new one
    if (data.files && data.files.length > 0) {
      return data.files[0];
    }

    return this.createFolder(folderName);
  }

  async getUserInfo() {
    await this.ensureAuthenticated();

    // Use Drive API about endpoint (works with drive.file scope)
    const response = await fetch(`${DRIVE_API_BASE}/about?fields=user(displayName,emailAddress,photoLink)`, {
      headers: {
        'Authorization': `Bearer ${this.accessToken}`
      }
    });

    if (!response.ok) {
      throw new Error('Failed to get user info');
    }

    const data = await response.json();
    // Return in same format as userinfo API for compatibility
    return {
      email: data.user.emailAddress,
      name: data.user.displayName,
      picture: data.user.photoLink
    };
  }

  async getStorageQuota() {
    await this.ensureAuthenticated();

    const response = await fetch(`${DRIVE_API_BASE}/about?fields=storageQuota`, {
      headers: {
        'Authorization': `Bearer ${this.accessToken}`
      }
    });

    if (!response.ok) {
      throw new Error('Failed to get storage quota');
    }

    const data = await response.json();
    return {
      used: parseInt(data.storageQuota.usage),
      limit: parseInt(data.storageQuota.limit),
      usedInDrive: parseInt(data.storageQuota.usageInDrive)
    };
  }

  blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        // Remove data URL prefix
        const base64 = reader.result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
}

export default CloudManager;
