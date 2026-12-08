/**
 * Builds the app icons.
 *
 * There are two designs on purpose:
 *
 *   Home screen (192, 512, maskable, Apple touch) carries the halo with AIR set
 *   beneath it. This is the icon somebody taps, at a size where three letters are
 *   comfortably readable, and a new app that nobody recognises yet is better off
 *   saying its name.
 *
 *   Browser tab (src/app/icon.svg, often rendered at 16-32px) is the halo alone.
 *   A wordmark at that size is not small type, it is grey mush — so the tab keeps
 *   the mark that still reads when the letters cannot.
 *
 * The wordmark is Instrument Serif, the app's own heading face, so the icon speaks in
 * the same voice as every screen behind it. It ships one weight, and that weight was
 * checked at 60px — the size a phone actually draws this — because a high-contrast
 * serif loses its hairlines before anything else. It holds, and being narrower than
 * what it replaced it sits in the square without crowding the halo.
 *
 * Run: node scripts/generate-icons.mjs
 * The font is fetched once into .fontcache/ (gitignored); the PNGs are committed, so
 * an ordinary build never needs either.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import sharp from "sharp";

const GROUND = "#244848";
const FONT_DIR = new URL("../.fontcache/", import.meta.url);
const FONT_FILE = new URL("InstrumentSerif-Regular.ttf", FONT_DIR);

/** Google serves a different file per version, so resolve it rather than pinning one. */
async function ensureFont() {
  if (existsSync(FONT_FILE)) return;
  await mkdir(FONT_DIR, { recursive: true });
  const css = await fetch(
    "https://fonts.googleapis.com/css2?family=Instrument+Serif:wght@400",
    { headers: { "User-Agent": "Mozilla/4.0 (compatible)" } },
  ).then((r) => r.text());
  const url = css.match(/https:\/\/[^)]*\.ttf/)?.[0];
  if (!url) throw new Error("Could not find a TTF url in the Google Fonts response");
  const ttf = await fetch(url).then((r) => r.arrayBuffer());
  await writeFile(FONT_FILE, Buffer.from(ttf));
  console.log("fetched Instrument Serif into .fontcache/");
}

/** The halo on its ground. `cy` lifts it to leave room for the wordmark. */
function halo({ cy, orb, ring, bloom }) {
  return Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="core" cx="50%" cy="43%" r="54%">
      <stop offset="0%" stop-color="#fffdf8"/><stop offset="30%" stop-color="#f7e8c6"/>
      <stop offset="66%" stop-color="#d9b87c"/><stop offset="100%" stop-color="#b08641"/>
    </radialGradient>
    <radialGradient id="glow" cx="50%" cy="43%" r="50%">
      <stop offset="40%" stop-color="#f3dfb4" stop-opacity="0.55"/>
      <stop offset="68%" stop-color="#e8c98d" stop-opacity="0.20"/>
      <stop offset="100%" stop-color="#d9b87c" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" fill="${GROUND}"/>
  <circle cx="256" cy="${cy}" r="${bloom}" fill="url(#glow)"/>
  <circle cx="256" cy="${cy}" r="${ring}" fill="none" stroke="#e8c98d" stroke-opacity="0.60" stroke-width="7"/>
  <circle cx="256" cy="${cy}" r="${orb}" fill="url(#core)"/>
</svg>`);
}

/** The 512px master: halo lifted, AIR beneath it. */
async function master() {
  const word = await sharp({
    text: {
      text: '<span foreground="#f7e8c6" letter_spacing="9000">AIR</span>',
      font: "Instrument Serif 90",
      fontfile: new URL(FONT_FILE).pathname.replace(/^\//, ""),
      rgba: true,
      dpi: 144,
    },
  })
    .png()
    .toBuffer({ resolveWithObject: true });

  // Pango puts a letter-space after the last glyph too, so the drawn block sits
  // slightly right of true centre unless that trailing gap is taken off first.
  const optical = word.info.width - 9;
  return sharp(halo({ cy: 188, orb: 84, ring: 122, bloom: 148 }))
    .composite([{ input: word.data, top: 330, left: Math.round((512 - optical) / 2) }])
    .png()
    .toBuffer();
}

async function write(buf, size, path) {
  const png = await sharp(buf).resize(size, size).png().toBuffer();
  await writeFile(new URL(`../${path}`, import.meta.url), png);
  return `${path}  ${size}x${size}`;
}

/**
 * Android crops a maskable icon to a circle or squircle of its own choosing, and the
 * wordmark sits low where that crop bites hardest — so this copy holds the whole
 * composition at 80%, which keeps the letters inside the guaranteed-visible area.
 */
async function writeMaskable(buf, size, path) {
  const inner = Math.round(size * 0.8);
  const pad = Math.round((size - inner) / 2);
  const art = await sharp(buf).resize(inner, inner).png().toBuffer();
  const png = await sharp({
    create: { width: size, height: size, channels: 4, background: GROUND },
  })
    .composite([{ input: art, top: pad, left: pad }])
    .png()
    .toBuffer();
  await writeFile(new URL(`../${path}`, import.meta.url), png);
  return `${path}  ${size}x${size} (art inset to ${inner}px)`;
}

await ensureFont();
const buf = await master();
const made = [
  await write(buf, 512, "public/icons/icon-512.png"),
  await write(buf, 192, "public/icons/icon-192.png"),
  await writeMaskable(buf, 512, "public/icons/icon-maskable-512.png"),
  // Next serves this one automatically as <link rel="apple-touch-icon">.
  await write(buf, 180, "src/app/apple-icon.png"),
];
console.log(made.join("\n"));
console.log("\nsrc/app/icon.svg (browser tab) is the halo alone and is edited by hand.");
