#!/usr/bin/env node

import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const iconsDir = path.join(__dirname, '..', 'assets', 'icons');

const sizes = [16, 32, 48, 128];

async function generatePNGs() {
  console.log('Generating PNG icons from SVGs...\n');

  for (const size of sizes) {
    const svgPath = path.join(iconsDir, `icon${size}.svg`);
    const pngPath = path.join(iconsDir, `icon${size}.png`);

    if (!fs.existsSync(svgPath)) {
      console.warn(`Warning: SVG not found: ${svgPath}`);
      continue;
    }

    try {
      await sharp(svgPath)
        .resize(size, size)
        .png()
        .toFile(pngPath);

      console.log(`Generated: icon${size}.png`);
    } catch (error) {
      console.error(`Error generating icon${size}.png:`, error.message);
    }
  }

  console.log('\nIcon generation complete!');
}

generatePNGs();
