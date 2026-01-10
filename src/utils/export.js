// PageGrab Export Manager - Handles PNG, JPEG, PDF exports

export class ExportManager {
  constructor() {
    this.jsPdfLoaded = false;
  }

  async dataUrlToBlob(dataUrl, format = 'png') {
    // If format conversion is needed
    if (format !== 'png' && dataUrl.includes('image/png')) {
      dataUrl = await this.convertFormat(dataUrl, format);
    }

    const response = await fetch(dataUrl);
    return response.blob();
  }

  async convertFormat(dataUrl, format, quality = 0.9) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;

        const ctx = canvas.getContext('2d');

        // For JPEG, fill background with white (transparency becomes black otherwise)
        if (format === 'jpeg' || format === 'jpg') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        ctx.drawImage(img, 0, 0);

        const mimeType = format === 'jpeg' || format === 'jpg' ? 'image/jpeg' : `image/${format}`;
        resolve(canvas.toDataURL(mimeType, quality));
      };
      img.src = dataUrl;
    });
  }

  async exportAsPng(imageData) {
    return this.dataUrlToBlob(imageData, 'png');
  }

  async exportAsJpeg(imageData, quality = 0.9) {
    const convertedDataUrl = await this.convertFormat(imageData, 'jpeg', quality);
    return this.dataUrlToBlob(convertedDataUrl);
  }

  async exportAsPdf(imageData, options = {}) {
    const { title = 'Screenshot', orientation = 'auto' } = options;

    // Load jsPDF if not already loaded
    if (!this.jsPdfLoaded) {
      await this.loadJsPdf();
    }

    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const imgWidth = img.width;
        const imgHeight = img.height;

        // Determine orientation
        const isLandscape = orientation === 'landscape' ||
          (orientation === 'auto' && imgWidth > imgHeight);

        // A4 dimensions in mm
        const pageWidth = isLandscape ? 297 : 210;
        const pageHeight = isLandscape ? 210 : 297;

        // Calculate dimensions to fit the page with margins
        const margin = 10; // mm
        const availableWidth = pageWidth - (margin * 2);
        const availableHeight = pageHeight - (margin * 2);

        let pdfWidth = availableWidth;
        let pdfHeight = (imgHeight * availableWidth) / imgWidth;

        // Check if image fits in single page
        const requiresMultiPage = pdfHeight > availableHeight;

        // Create PDF
        const pdf = new jspdf.jsPDF({
          orientation: isLandscape ? 'landscape' : 'portrait',
          unit: 'mm',
          format: 'a4'
        });

        if (requiresMultiPage) {
          // Multi-page PDF for long screenshots
          const pageImageHeight = (availableHeight * imgWidth) / availableWidth;
          const totalPages = Math.ceil(imgHeight / pageImageHeight);

          for (let page = 0; page < totalPages; page++) {
            if (page > 0) {
              pdf.addPage();
            }

            // Calculate source crop
            const sourceY = page * pageImageHeight;
            const sourceHeight = Math.min(pageImageHeight, imgHeight - sourceY);

            // Create canvas for this page section
            const canvas = document.createElement('canvas');
            canvas.width = imgWidth;
            canvas.height = sourceHeight;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, sourceY, imgWidth, sourceHeight, 0, 0, imgWidth, sourceHeight);

            const pageDataUrl = canvas.toDataURL('image/jpeg', 0.9);
            const destHeight = (sourceHeight * availableWidth) / imgWidth;

            pdf.addImage(pageDataUrl, 'JPEG', margin, margin, availableWidth, destHeight);
          }
        } else {
          // Single page
          pdf.addImage(imageData, 'PNG', margin, margin, pdfWidth, pdfHeight);
        }

        // Generate blob
        const pdfBlob = pdf.output('blob');
        resolve(pdfBlob);
      };
      img.src = imageData;
    });
  }

  async loadJsPdf() {
    return new Promise((resolve, reject) => {
      if (typeof jspdf !== 'undefined') {
        this.jsPdfLoaded = true;
        resolve();
        return;
      }

      const script = document.createElement('script');
      script.src = chrome.runtime.getURL('lib/jspdf.umd.min.js');
      script.onload = () => {
        this.jsPdfLoaded = true;
        resolve();
      };
      script.onerror = () => reject(new Error('Failed to load jsPDF'));
      document.head.appendChild(script);
    });
  }

  downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async copyToClipboard(imageData) {
    try {
      const blob = await this.dataUrlToBlob(imageData, 'png');
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob })
      ]);
      return true;
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
      return false;
    }
  }

  generateFilename(prefix = 'screenshot', format = 'png') {
    const date = new Date();
    const timestamp = date.toISOString()
      .replace(/[:.]/g, '-')
      .replace('T', '_')
      .slice(0, 19);
    return `${prefix}-${timestamp}.${format}`;
  }
}

export default ExportManager;
