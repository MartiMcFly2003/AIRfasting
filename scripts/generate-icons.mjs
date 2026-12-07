/**
 * Renders the app icons from src/app/icon.svg.
 *
 * The icons are committed as PNGs because a phone home screen needs real raster files
 * at known paths, and iOS will not take an SVG at all. This script is what made them,
 * so when Divya's artwork arrives, replace icon.svg and run `node scripts/generate-icons.mjs`
 * rather than hand-exporting four sizes.
 *
 * The maskable icon is the same art inset to 80%, because Android crops a maskable icon
 * to a circle or squircle of its own choosing and anything in the outer fifth can be cut.
 */
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const GROUND = "#244848";
const svg = await readFile(new URL("../src/app/icon.svg", import.meta.url));

async function render(size, path) {
  const png = await sharp(svg, { density: 384 }).resize(size, size).png().toBuffer();
  await writeFile(new URL(`../${path}`, import.meta.url), png);
  return `${path}  ${size}x${size}`;
}

async function renderMaskable(size, path) {
  const inner = Math.round(size * 0.8);
  const pad = Math.round((size - inner) / 2);
  const art = await sharp(svg, { density: 384 }).resize(inner, inner).png().toBuffer();
  const png = await sharp({
    create: { width: size, height: size, channels: 4, background: GROUND },
  })
    .composite([{ input: art, top: pad, left: pad }])
    .png()
    .toBuffer();
  await writeFile(new URL(`../${path}`, import.meta.url), png);
  return `${path}  ${size}x${size} (art inset to ${inner}px)`;
}

const made = [
  await render(192, "public/icons/icon-192.png"),
  await render(512, "public/icons/icon-512.png"),
  await renderMaskable(512, "public/icons/icon-maskable-512.png"),
  // Next serves this one automatically as <link rel="apple-touch-icon">.
  await render(180, "src/app/apple-icon.png"),
];
console.log(made.join("\n"));
