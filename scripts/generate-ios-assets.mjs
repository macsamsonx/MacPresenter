import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/**
 * Generates original, opaque 24-bit RGB PNG assets for WorshipFlow iPadOS:
 * - AppIcon (1024x1024, zero alpha channel as required by App Store Connect)
 * - LaunchScreen Splash emblem (1024x1024 dark broadcast console mark)
 */

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function encodeRgbPng(width, height, rgbBuffer) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB (opaque, App Store Connect compliant)
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgbBuffer.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  let t = lenSq > 0 ? (wx * vx + wy * vy) / lenSq : 0;
  t = Math.max(0, Math.min(1, t));
  const dx = px - (ax + t * vx);
  const dy = py - (ay + t * vy);
  return Math.hypot(dx, dy);
}

function roundedRectSdf(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function blend(dst, src, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    Math.round(dst[0] * (1 - a) + src[0] * a),
    Math.round(dst[1] * (1 - a) + src[1] * a),
    Math.round(dst[2] * (1 - a) + src[2] * a),
  ];
}

function renderWorshipFlowMark(size, isSplash = false) {
  const rgb = Buffer.alloc(size * size * 3);

  const bgMain = [16, 18, 22]; // #101216
  const bgPanel = [28, 32, 39]; // #1C2027
  const borderCol = [48, 54, 64]; // #303640
  const accentBlue = [59, 130, 246]; // #3B82F6
  const accentBlueBright = [96, 165, 250];
  const liveGreen = [34, 197, 94]; // #22C55E

  // Normalized W segments in [0, 1] space matching the WorshipFlow SVG mark
  const s = size;
  const p0 = [0.22 * s, 0.34 * s];
  const p1 = [0.36 * s, 0.70 * s];
  const p2 = [0.50 * s, 0.40 * s];
  const p3 = [0.64 * s, 0.70 * s];
  const p4 = [0.78 * s, 0.34 * s];
  const strokeHalf = 0.044 * s;

  const dotX = 0.5 * s;
  const dotY = 0.24 * s;
  const dotR = 0.046 * s;

  const frameHalf = isSplash ? 0.36 * s : 0.41 * s;
  const frameRadius = 0.075 * s;
  const frameBorder = 0.012 * s;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let col = bgMain;

      // Subtle inner console panel + hairline border
      const sdf = roundedRectSdf(x, y, 0.5 * s, 0.5 * s, frameHalf, frameHalf, frameRadius);
      if (sdf < 1.5) {
        const fillAlpha = Math.max(0, Math.min(1, 0.5 - sdf));
        col = blend(col, bgPanel, fillAlpha);
      }
      const borderDist = Math.abs(sdf) - frameBorder * 0.5;
      if (borderDist < 1.5) {
        const borderAlpha = Math.max(0, Math.min(1, 0.5 - borderDist));
        col = blend(col, borderCol, borderAlpha);
      }

      // Geometric "W" mark
      const dW = Math.min(
        distToSegment(x, y, p0[0], p0[1], p1[0], p1[1]),
        distToSegment(x, y, p1[0], p1[1], p2[0], p2[1]),
        distToSegment(x, y, p2[0], p2[1], p3[0], p3[1]),
        distToSegment(x, y, p3[0], p3[1], p4[0], p4[1]),
      );
      const wEdge = dW - strokeHalf;
      if (wEdge < 1.5) {
        const alpha = Math.max(0, Math.min(1, 0.5 - wEdge));
        const t = Math.max(0, Math.min(1, (y - 0.34 * s) / (0.36 * s)));
        const strokeCol = blend(accentBlueBright, accentBlue, t);
        col = blend(col, strokeCol, alpha);
      }

      // Broadcast live tally indicator dot
      const dDot = Math.hypot(x - dotX, y - dotY) - dotR;
      if (dDot < 1.5) {
        const alpha = Math.max(0, Math.min(1, 0.5 - dDot));
        col = blend(col, liveGreen, alpha);
      }

      const idx = (y * size + x) * 3;
      rgb[idx] = col[0];
      rgb[idx + 1] = col[1];
      rgb[idx + 2] = col[2];
    }
  }

  return encodeRgbPng(size, size, rgb);
}

const root = process.cwd();
const iconPath = path.join(
  root,
  'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',
);
const splashDir = path.join(root, 'ios/App/App/Assets.xcassets/Splash.imageset');

const iconPng = renderWorshipFlowMark(1024, false);
fs.writeFileSync(iconPath, iconPng);

const splashPng = renderWorshipFlowMark(1024, true);
for (const name of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
  fs.writeFileSync(path.join(splashDir, name), splashPng);
}

console.log(`Generated WorshipFlow AppIcon (${iconPng.length} bytes) and LaunchScreen Splash (${splashPng.length} bytes).`);
