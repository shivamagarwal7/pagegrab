#!/usr/bin/env node

import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const distDir = path.join(rootDir, 'dist');

const isWatch = process.argv.includes('--watch');
const isProd = process.env.NODE_ENV === 'production';

// Ensure dist directory exists
if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true });
}

// Entry points for JavaScript files that need bundling
const entryPoints = [
  'src/background/service-worker.js',
  'src/popup/popup.js',
  'src/popup/settings.js',
  'src/editor/editor.js',
  'src/history/history.js',
  'src/content/selector.js',
  'src/background/offscreen.js'
];

// Build configuration
const buildOptions = {
  entryPoints: entryPoints.map(ep => path.join(rootDir, ep)),
  bundle: true,
  outdir: distDir,
  outbase: srcDir,
  format: 'esm',
  platform: 'browser',
  target: ['chrome100'],
  minify: isProd,
  sourcemap: !isProd,
  logLevel: 'info',
  define: {
    'process.env.NODE_ENV': JSON.stringify(isProd ? 'production' : 'development')
  },
  // Handle external Chrome APIs
  external: [],
  // Don't bundle these - they're loaded separately
  loader: {
    '.html': 'copy',
    '.css': 'copy',
    '.png': 'copy',
    '.svg': 'copy'
  }
};

// Copy static files
function copyStaticFiles() {
  const staticFiles = [
    { src: 'manifest.json', dest: 'manifest.json' },
    { src: 'src/popup/popup.html', dest: 'popup/popup.html' },
    { src: 'src/popup/popup.css', dest: 'popup/popup.css' },
    { src: 'src/popup/settings.html', dest: 'popup/settings.html' },
    { src: 'src/popup/settings.css', dest: 'popup/settings.css' },
    { src: 'src/editor/editor.html', dest: 'editor/editor.html' },
    { src: 'src/editor/editor.css', dest: 'editor/editor.css' },
    { src: 'src/history/history.html', dest: 'history/history.html' },
    { src: 'src/history/history.css', dest: 'history/history.css' },
    { src: 'src/content/selector.css', dest: 'content/selector.css' },
    { src: 'src/background/offscreen.html', dest: 'background/offscreen.html' },
    { src: 'src/lib/jspdf.umd.min.js', dest: 'lib/jspdf.umd.min.js' },
    // Handwritten font for text tool
    { src: 'src/editor/assets/fonts/Virgil.woff2', dest: 'editor/assets/fonts/Virgil.woff2' }
  ];

  // Copy icons
  const iconSizes = [16, 32, 48, 128];
  iconSizes.forEach(size => {
    staticFiles.push({
      src: `assets/icons/icon${size}.png`,
      dest: `assets/icons/icon${size}.png`
    });
  });

  staticFiles.forEach(({ src, dest }) => {
    const srcPath = path.join(rootDir, src);
    const destPath = path.join(distDir, dest);
    const destDir = path.dirname(destPath);

    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }

    if (fs.existsSync(srcPath)) {
      fs.copyFileSync(srcPath, destPath);
      console.log(`Copied: ${src} -> ${dest}`);
    } else {
      console.warn(`Warning: Source file not found: ${src}`);
    }
  });

  // Update manifest paths for dist
  const manifestPath = path.join(distDir, 'manifest.json');
  if (fs.existsSync(manifestPath)) {
    let manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

    // Update paths (remove 'src/' prefix since we flatten in dist)
    manifest.action.default_popup = 'popup/popup.html';
    manifest.background.service_worker = 'background/service-worker.js';
    manifest.web_accessible_resources[0].resources = [
      'content/selector.css',
      'lib/jspdf.umd.min.js'
    ];

    // Update icon paths
    manifest.action.default_icon = {
      "16": "assets/icons/icon16.png",
      "32": "assets/icons/icon32.png",
      "48": "assets/icons/icon48.png",
      "128": "assets/icons/icon128.png"
    };
    manifest.icons = manifest.action.default_icon;

    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    console.log('Updated manifest.json paths');
  }
}

// Update HTML files to reference bundled JS
function updateHtmlReferences() {
  const htmlFiles = [
    { file: 'popup/popup.html', jsFile: 'popup.js' },
    { file: 'popup/settings.html', jsFile: 'settings.js' },
    { file: 'editor/editor.html', jsFile: 'editor.js' },
    { file: 'history/history.html', jsFile: 'history.js' },
    { file: 'background/offscreen.html', jsFile: 'offscreen.js' }
  ];

  htmlFiles.forEach(({ file, jsFile }) => {
    const htmlPath = path.join(distDir, file);
    if (fs.existsSync(htmlPath)) {
      let html = fs.readFileSync(htmlPath, 'utf8');

      // Update script src paths - only for type="module" scripts (main entry points)
      // This preserves lib scripts like rough.js
      html = html.replace(/src="[^"]*\.js"\s+type="module"/g, `src="${jsFile}" type="module"`);

      // Update CSS paths
      html = html.replace(/href="[^"]*\.css"/g, (match) => {
        const cssFile = match.match(/href="([^"]*)"/)[1];
        const fileName = path.basename(cssFile);
        return `href="${fileName}"`;
      });

      fs.writeFileSync(htmlPath, html);
    }
  });
}

async function build() {
  try {
    console.log(`Building in ${isProd ? 'production' : 'development'} mode...`);

    if (isWatch) {
      const ctx = await esbuild.context(buildOptions);
      await ctx.watch();
      console.log('Watching for changes...');

      // Initial copy of static files
      copyStaticFiles();
      updateHtmlReferences();
    } else {
      await esbuild.build(buildOptions);
      copyStaticFiles();
      updateHtmlReferences();
      console.log('Build complete!');
    }
  } catch (error) {
    console.error('Build failed:', error);
    process.exit(1);
  }
}

build();
