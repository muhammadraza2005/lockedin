// Draws the app icons. Run with: node scripts/icons.mjs
import sharp from "sharp";

const steps = (scale) => `<g transform="translate(16 16) scale(${scale}) translate(-16 -17)"><path d="M8 23v-4h5v-4h5v-4h6" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></g>`;
const svg = (shape, scale) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 32 32">${shape}${steps(scale)}</svg>`);
const round = svg('<circle cx="16" cy="16" r="16" fill="#00843d"/>', 1);
// Phones crop these into their own shape, so the color fills the whole square.
const full = svg('<rect width="32" height="32" fill="#00843d"/>', 0.95);

await Promise.all([
  sharp(round).resize(192).png().toFile("public/icon-192.png"),
  sharp(round).resize(512).png().toFile("public/icon-512.png"),
  sharp(full).resize(512).png().toFile("public/icon-maskable.png"),
  sharp(full).resize(180).png().toFile("src/app/apple-icon.png"),
  sharp(round).resize(48).png().toFile("src/app/icon.png"),
]);
