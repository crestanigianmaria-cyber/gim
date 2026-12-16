import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ CRC_TABLE[(c ^ buf[i]) & 0xff];
  }
  return (c ^ -1) >>> 0;
}

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function createIconPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const norm = dist / (size * 0.5);

      // Dark slate-black Apple Fitness icon background (#111113)
      let r = 18;
      let g = 18;
      let b = 22;

      const angle = (Math.atan2(dy, dx) + Math.PI * 2.5) % (Math.PI * 2);
      const progress = angle / (Math.PI * 2);

      // Outer ring (#FA114F) - 85%
      if (norm >= 0.62 && norm <= 0.78 && progress <= 0.85) {
        r = 250; g = 17; b = 79;
      } else if (norm >= 0.62 && norm <= 0.78) {
        r = 55; g = 22; b = 33;
      }
      // Middle ring (#34C759) - 75%
      else if (norm >= 0.43 && norm <= 0.59 && progress <= 0.78) {
        r = 52; g = 199; b = 89;
      } else if (norm >= 0.43 && norm <= 0.59) {
        r = 24; g = 50; b = 32;
      }
      // Inner ring (#007AFF) - 90%
      else if (norm >= 0.24 && norm <= 0.40 && progress <= 0.90) {
        r = 0; g = 122; b = 255;
      } else if (norm >= 0.24 && norm <= 0.40) {
        r = 18; g = 38; b = 62;
      }

      const idx = rowStart + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = 255;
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

  const idat = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    sig,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", idat),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve(process.cwd(), "public/icons");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "icon-192.png"), createIconPng(192));
fs.writeFileSync(path.join(outDir, "icon-512.png"), createIconPng(512));
fs.writeFileSync(path.join(outDir, "apple-touch-icon.png"), createIconPng(180));
console.log("Generated PWA icons in public/icons/");
