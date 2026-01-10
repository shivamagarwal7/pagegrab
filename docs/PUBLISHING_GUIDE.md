# Chrome Web Store Publishing Guide

A complete step-by-step guide to publishing PageGrabb on the Chrome Web Store.

---

## Table of Contents

1. [Setting Up Developer Account](#1-setting-up-developer-account)
2. [Preparing Your Extension](#2-preparing-your-extension)
3. [Publishing to Chrome Web Store](#3-publishing-to-chrome-web-store)
4. [Post-Publishing](#4-post-publishing)

---

## 1. Setting Up Developer Account

### Step 1.1: Create a Google Account (if needed)

If you don't have a Google account, create one at https://accounts.google.com/signup

> **Tip:** Consider using a dedicated account for your developer activities.

### Step 1.2: Register as a Chrome Web Store Developer

1. Go to the **Chrome Web Store Developer Dashboard**:
   ```
   https://chrome.google.com/webstore/devconsole
   ```

2. Sign in with your Google account

3. Accept the **Developer Agreement**
   - Read the terms carefully
   - Check the agreement checkbox
   - Click "Accept"

### Step 1.3: Pay the One-Time Registration Fee

- **Cost:** $5 USD (one-time, non-refundable)
- **Payment methods:** Credit/debit card via Google Payments

**Steps:**
1. Click "Pay this fee" in the developer dashboard
2. Enter your payment information
3. Complete the transaction
4. Wait for verification (usually instant, can take up to 24 hours)

### Step 1.4: Verify Your Developer Account (Optional but Recommended)

1. Go to **Account** tab in Developer Dashboard
2. Add and verify:
   - **Email address** (for user support)
   - **Website** (if you have one)
   - **Physical address** (required for paid extensions)

---

## 2. Preparing Your Extension

### Step 2.1: Build the Production Package

```bash
# Build and package the extension
make package

# Or manually:
npm run build:prod
npm run package
```

This creates `pagegrab-v1.0.0.zip` in your project root.

### Step 2.2: Update manifest.json for Production

Before publishing, ensure your `manifest.json` has:

```json
{
  "name": "PageGrabb - Full Page Screenshot",
  "version": "1.0.0",
  "description": "Capture, annotate, and share full-page screenshots with ease. Features full page capture, region selection, annotation tools, and Google Drive upload.",
  "manifest_version": 3,
  ...
}
```

**Important fields to verify:**
- `name`: 45 characters max
- `description`: 132 characters max (shown in store)
- `version`: Use semantic versioning (1.0.0)

### Step 2.3: Set Up Google OAuth (for Drive Integration)

Since PageGrabb uses Google Drive, you need to configure OAuth:

1. Go to **Google Cloud Console**:
   ```
   https://console.cloud.google.com
   ```

2. Create a new project or select existing one

3. Enable the **Google Drive API**:
   - Go to "APIs & Services" → "Library"
   - Search for "Google Drive API"
   - Click "Enable"

4. Configure **OAuth Consent Screen**:
   - Go to "APIs & Services" → "OAuth consent screen"
   - Choose "External" user type
   - Fill in required fields:
     - App name: "PageGrabb"
     - User support email: your email
     - Developer contact: your email
   - Add scopes: `https://www.googleapis.com/auth/drive.file`
   - Add test users (your email for testing)

5. Create **OAuth Client ID**:
   - Go to "APIs & Services" → "Credentials"
   - Click "Create Credentials" → "OAuth client ID"
   - Application type: "Chrome Extension"
   - Name: "PageGrabb Chrome Extension"
   - **Item ID**: You'll get this after uploading to Chrome Web Store (update later)

6. Update `manifest.json` with your Client ID:
   ```json
   "oauth2": {
     "client_id": "YOUR_ACTUAL_CLIENT_ID.apps.googleusercontent.com",
     "scopes": ["https://www.googleapis.com/auth/drive.file"]
   }
   ```

### Step 2.4: Prepare Store Listing Assets

You'll need the following images:

#### Required Images

| Asset | Size | Format | Description |
|-------|------|--------|-------------|
| Icon | 128x128 px | PNG | Extension icon (already have) |
| Small Promo Tile | 440x280 px | PNG/JPEG | Shown in store listings |
| Marquee Promo Tile | 1400x560 px | PNG/JPEG | Featured banner (optional) |
| Screenshots | 1280x800 or 640x400 px | PNG/JPEG | 1-5 screenshots required |

#### Creating Screenshots

1. Install your extension locally:
   ```
   chrome://extensions → Load unpacked → Select dist/ folder
   ```

2. Take screenshots showing:
   - The popup interface
   - Full page capture in action
   - Region selection overlay
   - Annotation editor with tools
   - History page with saved screenshots

3. Add captions/annotations to screenshots using any image editor

#### Create Promotional Images

Use a tool like Figma, Canva, or Photoshop:

**Small Promo Tile (440x280):**
```
┌─────────────────────────────┐
│                             │
│    [PageGrabb Logo]          │
│                             │
│  Full Page Screenshots      │
│  Made Easy                  │
│                             │
│  ✓ Capture  ✓ Annotate     │
│  ✓ Share    ✓ Save         │
│                             │
└─────────────────────────────┘
```

### Step 2.5: Write Store Description

Prepare two descriptions:

#### Short Description (132 chars max)
```
Capture full-page screenshots, annotate with drawing tools, and share to Google Drive. Fast, easy, and powerful.
```

#### Detailed Description
```
PageGrabb - The Ultimate Screenshot Tool for Chrome

📸 CAPTURE MODES
• Full Page - Capture entire scrollable pages
• Visible Area - Quick screenshot of current view
• Region Selection - Select exactly what you need

✏️ POWERFUL ANNOTATION
• Freehand drawing and highlighting
• Shapes: rectangles, circles, arrows, lines
• Text overlay with custom fonts
• Blur/pixelate sensitive information
• Crop to perfect size

💾 SAVE & SHARE
• Export as PNG, JPEG, or PDF
• One-click upload to Google Drive
• Automatic shareable links
• Local history with search

⌨️ KEYBOARD SHORTCUTS
• Alt+Shift+F - Full page capture
• Alt+Shift+V - Visible area
• Alt+Shift+S - Region selection

🔒 PRIVACY FOCUSED
• All processing done locally
• No data sent to external servers
• Optional Google Drive integration

Perfect for developers, designers, content creators, and anyone who needs to capture and share web content.

---
Questions or feedback? Contact us at [your-email]
```

### Step 2.6: Prepare Privacy Policy

You need a privacy policy URL. Create one at:

**Option 1:** Host on GitHub Pages
**Option 2:** Use a free privacy policy generator
**Option 3:** Host on your website

Example privacy policy template:

```markdown
# PageGrabb Privacy Policy

Last updated: [DATE]

## Data Collection
PageGrabb does not collect, store, or transmit any personal data to external servers.

## Local Storage
- Screenshots are stored locally in your browser using IndexedDB
- Settings are stored locally using Chrome's storage API

## Google Drive Integration (Optional)
- If you choose to use Google Drive upload, PageGrabb will:
  - Request permission to upload files to your Drive
  - Only access files it creates
  - Never access other files in your Drive

## Permissions Used
- activeTab: To capture screenshots of the current page
- storage: To save settings and history locally
- downloads: To save screenshots to your computer
- identity: For optional Google Drive authentication

## Contact
[Your contact email]
```

---

## 3. Publishing to Chrome Web Store

### Step 3.1: Access Developer Dashboard

1. Go to: https://chrome.google.com/webstore/devconsole
2. Click **"New Item"** button

### Step 3.2: Upload Extension Package

1. Click **"Upload"** or drag your ZIP file
2. Upload `pagegrab-v1.0.0.zip`
3. Wait for validation (checks manifest, file structure, etc.)

If validation fails, you'll see specific error messages. Common issues:
- Missing required manifest fields
- Invalid icon sizes
- Prohibited permissions without justification

### Step 3.3: Fill in Store Listing

#### Product Details Tab

| Field | Value |
|-------|-------|
| Language | English (or your primary) |
| Title | PageGrabb - Full Page Screenshot |
| Summary | Your 132-char description |
| Description | Your detailed description |
| Category | Productivity (or Developer Tools) |

#### Graphic Assets Tab

Upload all your prepared images:
1. Extension icon (128x128)
2. At least 1 screenshot (up to 5)
3. Small promo tile (440x280)
4. Large promo tile (optional, 920x680)
5. Marquee promo tile (optional, 1400x560)

#### Additional Fields Tab

| Field | Value |
|-------|-------|
| Official URL | Your website (optional) |
| Support URL | GitHub issues page or email |
| Privacy Policy URL | Link to your privacy policy |

### Step 3.4: Configure Distribution

#### Visibility Options

| Option | Description |
|--------|-------------|
| Public | Anyone can find and install |
| Unlisted | Only people with direct link can install |
| Private | Only specified users/groups |

**Recommendation:** Start with **Unlisted** for testing, then switch to **Public**.

#### Regions

Select where to distribute:
- All regions (recommended)
- Or select specific countries

### Step 3.5: Justify Permissions

Chrome requires justification for each permission. Be specific:

| Permission | Justification |
|------------|---------------|
| activeTab | Required to capture screenshots of the visible tab content |
| scripting | Required to inject content scripts for full-page capture and region selection |
| storage | Required to save user preferences and screenshot history locally |
| downloads | Required to save screenshots to the user's computer |
| identity | Required for optional Google Drive authentication and upload |
| offscreen | Required to perform canvas operations for image stitching |
| host_permissions (\<all_urls\>) | Required to capture screenshots on any website the user visits |

### Step 3.6: Submit for Review

1. Review all sections for completeness
2. Click **"Submit for Review"**
3. Accept the additional terms if prompted

### Step 3.7: Wait for Review

- **Initial review:** 1-3 business days (can take longer)
- **Updates:** Usually faster (hours to 1 day)

You'll receive an email when:
- Extension is approved ✅
- Extension is rejected with reasons ❌

#### If Rejected

1. Read the rejection reason carefully
2. Common rejection reasons:
   - Permission not justified adequately
   - Missing privacy policy
   - Misleading description
   - Policy violations
3. Fix the issues
4. Resubmit

---

## 4. Post-Publishing

### Step 4.1: Get Your Extension ID

After publishing, your extension URL will be:
```
https://chrome.google.com/webstore/detail/pagegrab/EXTENSION_ID_HERE
```

Save this ID for:
- Google OAuth configuration
- Documentation
- Support links

### Step 4.2: Update Google OAuth (Important!)

1. Go back to Google Cloud Console
2. Edit your OAuth Client ID
3. Add your **Extension ID** (the 32-character string)
4. Save changes

Without this, Google Drive integration won't work for public users!

### Step 4.3: Monitor Analytics

In Developer Dashboard, you can see:
- Weekly installs
- Total users
- Uninstalls
- Ratings and reviews
- Crash reports

### Step 4.4: Publishing Updates

When you release a new version:

1. Update `version` in `manifest.json`:
   ```json
   "version": "1.0.1"
   ```

2. Build new package:
   ```bash
   make package
   ```

3. In Developer Dashboard:
   - Click on your extension
   - Click "Package" → "Upload new package"
   - Upload new ZIP
   - Fill in "What's new" section
   - Submit for review

### Step 4.5: Respond to User Reviews

- Reply to reviews in the Developer Dashboard
- Address concerns professionally
- Thank users for positive feedback
- Use feedback to improve the extension

---

## Quick Checklist

### Before Submitting
- [ ] Production build created (`make package`)
- [ ] All icons in correct sizes
- [ ] Screenshots prepared (1280x800 or 640x400)
- [ ] Promotional images created
- [ ] Short description (≤132 chars)
- [ ] Full description written
- [ ] Privacy policy URL ready
- [ ] Permission justifications prepared
- [ ] Google OAuth configured (for Drive feature)

### After Approval
- [ ] Update OAuth with Extension ID
- [ ] Test installation from Chrome Web Store
- [ ] Test all features including Google Drive
- [ ] Share the extension link
- [ ] Monitor reviews and analytics

---

## Useful Links

| Resource | URL |
|----------|-----|
| Developer Dashboard | https://chrome.google.com/webstore/devconsole |
| Developer Documentation | https://developer.chrome.com/docs/webstore |
| Google Cloud Console | https://console.cloud.google.com |
| Chrome Extension Docs | https://developer.chrome.com/docs/extensions |
| Store Policies | https://developer.chrome.com/docs/webstore/program-policies |

---

## Timeline Estimate

| Step | Time |
|------|------|
| Developer account setup | 30 minutes |
| Prepare assets & descriptions | 2-4 hours |
| Google OAuth setup | 1 hour |
| Fill store listing | 1-2 hours |
| Review process | 1-3 business days |
| **Total** | **1-2 days of work + review wait** |

---

Good luck with your Chrome Web Store launch! 🚀
