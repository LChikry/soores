// Draws the app icons (browser tab, home screen, installed app) and writes them as PNG files.
// The icons are committed, so this only runs again when the logo changes:
//
//   node scripts/generate-icons.mjs        (from web/)
//
// The mark is the wordmark's first letter: "S" in IBM Plex Serif SemiBold, white on the light theme's
// primary colour (--primary in globals.css). It uses the renderer Next.js ships for Open Graph images
// (next/og), so it needs no extra dependency, and downloads the font from Google Fonts like next/font does.

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ImageResponse } from 'next/og.js';
import { createElement as h } from 'react';

const web = fileURLToPath(new URL('..', import.meta.url));

const BACKGROUND = '#171717'; // --primary, light theme
const FOREGROUND = '#ffffff';

// Each icon: where it goes, its size, and how much of the square the letter's em box takes.
// Maskable icons get a smaller letter: launchers crop them to a circle or squircle, and only the
// centre 80% is guaranteed to stay visible.
const icons = [
  { file: 'public/icons/icon-192.png', size: 192, scale: 0.78 },
  { file: 'public/icons/icon-512.png', size: 512, scale: 0.78 },
  { file: 'public/icons/maskable-192.png', size: 192, scale: 0.56 },
  { file: 'public/icons/maskable-512.png', size: 512, scale: 0.56 },
  { file: 'src/app/apple-icon.png', size: 180, scale: 0.72 },
  { file: 'src/app/icon.png', size: 32, scale: 0.86 },
];

async function loadFont() {
  // Without a browser User-Agent, Google Fonts answers with TrueType, which the renderer reads
  // (it does not read WOFF2). `text=S` keeps the download to the one glyph we draw.
  const css = await (
    await fetch('https://fonts.googleapis.com/css2?family=IBM+Plex+Serif:wght@600&text=S')
  ).text();
  const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
  if (!url) throw new Error(`No TrueType font in the Google Fonts answer:\n${css}`);
  return (await fetch(url)).arrayBuffer();
}

const font = await loadFont();

for (const { file, size, scale } of icons) {
  const image = new ImageResponse(
    h(
      'div',
      {
        style: {
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: BACKGROUND,
          color: FOREGROUND,
          fontFamily: 'Plex Serif',
          fontSize: Math.round(size * scale),
          // The em box sits a little low for a capital with no descender: lift it to the optical centre.
          paddingBottom: Math.round(size * scale * 0.08),
        },
      },
      'S',
    ),
    { width: size, height: size, fonts: [{ name: 'Plex Serif', data: font, weight: 600, style: 'normal' }] },
  );
  const path = `${web}${file}`;
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, Buffer.from(await image.arrayBuffer()));
  console.log(`${file} (${size}×${size})`);
}
