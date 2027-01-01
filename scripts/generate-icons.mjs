import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public/icons');
fs.mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function writePng(filePath, size, drawPixel) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0; // filter: None
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = drawPixel(x, y, size);
      const off = y * stride + 1 + x * 4;
      raw[off] = r;
      raw[off + 1] = g;
      raw[off + 2] = b;
      raw[off + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw, { level: 9 });
  const png = Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
  fs.writeFileSync(filePath, png);
}

function blend(bg, fg, alpha) {
  return [
    Math.round(bg[0] * (1 - alpha) + fg[0] * alpha),
    Math.round(bg[1] * (1 - alpha) + fg[1] * alpha),
    Math.round(bg[2] * (1 - alpha) + fg[2] * alpha),
    255,
  ];
}

function makeKokardaPixel(maskable) {
  const bg = [42, 24, 16]; // #2A1810 mahogany
  const brass = [200, 154, 66]; // #C89A42
  const brassHi = [240, 202, 114]; // #F0CA72
  const red = [205, 42, 62]; // #CD2A3E
  const white = [248, 245, 238]; // #F8F5EE
  const green = [67, 111, 77]; // #436F4D
  const dark = [27, 17, 12]; // #1B110C

  return (x, y, size) => {
    const scale = maskable ? 0.68 : 0.86;
    const cx = size * 0.5;
    const cy = size * (maskable ? 0.48 : 0.45);
    const nx = (x + 0.5 - cx) / (size * 0.5 * scale);
    const ny = (y + 0.5 - cy) / (size * 0.5 * scale);
    const r = Math.hypot(nx, ny);
    const angle = Math.atan2(ny, nx);

    // Subtle radial mahogany vignette background
    const br = Math.hypot((x - size * 0.5) / (size * 0.5), (y - size * 0.5) / (size * 0.5));
    let col = blend(bg, dark, Math.min(0.65, br * 0.45));

    // Subtle ornate brass border frame (non-maskable)
    if (!maskable) {
      const mx = Math.abs(x - size * 0.5) / (size * 0.5);
      const my = Math.abs(y - size * 0.5) / (size * 0.5);
      const edge = Math.max(mx, my);
      if (edge > 0.90 && edge < 0.94) {
        col = [...brass, 255];
      }
    }

    // Ribbons hanging down from the kokarda
    const ry = ny - 0.1;
    if (ry > 0 && ry < 0.95) {
      for (const side of [-1, 1]) {
        const ribbonX = nx - side * (0.14 + ry * 0.24);
        const w = 0.16;
        // V-notch at bottom
        const bottomCut = 0.93 - Math.abs(ribbonX) * 0.95;
        if (Math.abs(ribbonX) < w && ry < bottomCut) {
          let rc;
          if (ribbonX * side < -w * 0.33) rc = red;
          else if (ribbonX * side < w * 0.33) rc = white;
          else rc = green;
          const shade = 0.85 + 0.15 * Math.cos(ribbonX * 14);
          col = [Math.round(rc[0] * shade), Math.round(rc[1] * shade), Math.round(rc[2] * shade), 255];
          if (Math.abs(Math.abs(ribbonX) - w) < 0.018) col = [...dark, 255];
        }
      }
    }

    // Pleated rosette silhouette
    const pleat = 0.032 * Math.sin(angle * 22);
    const pr = r - pleat;
    const pleatShade = 0.88 + 0.12 * Math.sin(angle * 22);

    if (pr < 0.72) {
      if (pr < 0.72 && pr >= 0.67) {
        col = blend(dark, brass, 0.75);
      } else if (pr >= 0.45) {
        col = [Math.round(red[0] * pleatShade), Math.round(red[1] * pleatShade), Math.round(red[2] * pleatShade), 255];
      } else if (pr >= 0.23) {
        col = [Math.round(white[0] * pleatShade), Math.round(white[1] * pleatShade), Math.round(white[2] * pleatShade), 255];
      } else if (pr >= 0.08) {
        col = [Math.round(green[0] * pleatShade), Math.round(green[1] * pleatShade), Math.round(green[2] * pleatShade), 255];
      } else {
        col = pr < 0.05 ? [...brassHi, 255] : [...brass, 255];
      }
      // Subtle ring separators
      if (Math.abs(pr - 0.45) < 0.015 || Math.abs(pr - 0.23) < 0.015) {
        col = blend(col, dark, 0.28);
      }
    }

    return col;
  };
}

writePng(path.join(outDir, 'icon-192.png'), 192, makeKokardaPixel(false));
writePng(path.join(outDir, 'icon-512.png'), 512, makeKokardaPixel(false));
writePng(path.join(outDir, 'icon-maskable-512.png'), 512, makeKokardaPixel(true));
writePng(path.join(outDir, 'apple-touch-icon.png'), 180, makeKokardaPixel(false));

console.log('Generated PWA icons in public/icons/');
