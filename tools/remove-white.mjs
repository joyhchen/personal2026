// Removes the solid white background from generated sprite PNGs via border
// flood-fill (so white details inside a sprite are preserved) and emits a
// manifest with content bounding boxes for precise canvas placement.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const IMG_DIR = 'public/assets/img';
const RAW_DIR = 'assets-raw';
const OPAQUE = new Set(['fm-background.png', 'dungeon-background.png']);

function isBackgroundWhite(r, g, b) {
  return r >= 232 && g >= 232 && b >= 232;
}

function processSprite(file) {
  const raw = fs.readFileSync(path.join(RAW_DIR, file));
  const png = PNG.sync.read(raw);
  const { width: w, height: h } = png;
  const data = png.data;

  // Flood fill from all border pixels, removing near-white connected region.
  const stack = [];
  const removed = new Uint8Array(w * h);
  const push = (x, y) => {
    const i = y * w + x;
    if (removed[i]) return;
    const o = i * 4;
    if (isBackgroundWhite(data[o], data[o + 1], data[o + 2])) {
      removed[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < w; x++) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    push(0, y);
    push(w - 1, y);
  }
  while (stack.length) {
    const i = stack.pop();
    const x = i % w;
    const y = (i - x) / w;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }

  // Set alpha 0 on removed pixels; feather one ring of anti-aliased halo.
  for (let i = 0; i < w * h; i++) {
    if (removed[i]) {
      data[i * 4 + 3] = 0;
    }
  }
  for (let i = 0; i < w * h; i++) {
    if (removed[i]) continue;
    const x = i % w;
    const y = (i - x) / w;
    const neighborRemoved =
      (x > 0 && removed[i - 1]) ||
      (x < w - 1 && removed[i + 1]) ||
      (y > 0 && removed[i - w]) ||
      (y < h - 1 && removed[i + w]);
    if (!neighborRemoved) continue;
    const o = i * 4;
    const minc = Math.min(data[o], data[o + 1], data[o + 2]);
    if (minc >= 208) {
      // Light halo pixel: make it partially transparent based on whiteness.
      const alpha = Math.round(Math.max(0, Math.min(1, (232 - minc) / 32)) * 255);
      data[o + 3] = Math.min(data[o + 3], Math.max(40, alpha));
    }
  }

  // Content bounding box of remaining opaque pixels.
  let minX = w, minY = h, maxX = -1, maxY = -1, opaque = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      if (data[o + 3] > 24) {
        opaque++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) {
    minX = minY = 0;
    maxX = w - 1;
    maxY = h - 1;
  }

  fs.writeFileSync(path.join(IMG_DIR, file), PNG.sync.write(png));
  return {
    file,
    width: w,
    height: h,
    bbox: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 },
    opaqueRatio: +(opaque / (w * h)).toFixed(3),
  };
}

function measureOpaque(file) {
  const png = PNG.sync.read(fs.readFileSync(path.join(RAW_DIR, file)));
  return { file, width: png.width, height: png.height };
}

const manifest = {};
for (const f of fs.readdirSync(RAW_DIR)) {
  if (!f.endsWith('.png')) continue;
  manifest[f] = OPAQUE.has(f) ? measureOpaque(f) : processSprite(f);
  console.log(manifest[f].file, JSON.stringify(manifest[f]));
}
fs.writeFileSync(path.join(IMG_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log('manifest written');
