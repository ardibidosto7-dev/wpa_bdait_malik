// Membuat ikon PWA (any + maskable + apple touch) tanpa aset desain tambahan.
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const OUT = path.join(process.cwd(), "public", "icons");
const INK = "#30251F";
const CREAM = "#FAF7F1";
const CLAY = "#A54830";

function mark(size) {
  const pad = Math.round(size * 0.16);
  const box = size - pad * 2;
  const inner = Math.round(box * 0.42);
  const offset = Math.round((size - inner) / 2);
  return Buffer.from(`
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${size}" height="${size}" fill="${INK}"/>
      <rect x="${pad}" y="${pad}" width="${box}" height="${box}" rx="${Math.round(box * 0.28)}" fill="${CREAM}"/>
      <circle cx="${offset + inner / 2}" cy="${offset + inner / 2}" r="${Math.round(inner / 2)}" fill="${CLAY}"/>
      <circle cx="${offset + inner / 2}" cy="${offset + inner / 2}" r="${Math.round(inner / 5)}" fill="${CREAM}"/>
    </svg>`);
}

async function render(size, name, background) {
  const svg = background ? mark(size) : mark(size);
  await sharp(svg).png({ compressionLevel: 9 }).toFile(path.join(OUT, name));
  console.log(`✓ public/icons/${name} (${size}px)`);
}

await mkdir(OUT, { recursive: true });
await render(192, "icon-192.png");
await render(512, "icon-512.png");
await render(180, "apple-touch-icon.png");
// Maskable: safe zone 20% di tiap sisi, jadi mark dibuat lebih kecil.
const size = 512;
const inner = Math.round(size * 0.56);
const offset = Math.round((size - inner) / 2);
const maskable = Buffer.from(`
  <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${size}" height="${size}" fill="${INK}"/>
    <rect x="${offset}" y="${offset}" width="${inner}" height="${inner}" rx="${Math.round(inner * 0.24)}" fill="${CREAM}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${Math.round(inner * 0.3)}" fill="${CLAY}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${Math.round(inner * 0.12)}" fill="${CREAM}"/>
  </svg>`);
await sharp(maskable).png({ compressionLevel: 9 }).toFile(path.join(OUT, "maskable-512.png"));
console.log("✓ public/icons/maskable-512.png (512px)");
