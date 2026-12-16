// Builds every logo and icon file from one definition of the mark.
// Run with `npm run icons` after changing the mark or the brand colours.
// The same geometry is drawn in src/components/Logo.tsx; keep the two in step.
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';

const INK = '#1E1C19'; // tile
const SQUARE = '#27241F'; // the two lighter squares of the tile
const BLUNDER = '#F0604D';
const BUSTER = '#2ED3B0';

// The mark on a 1024 grid: "??" (chess notation for a blunder) struck out.
const question = (cx) => `
  <path d="M ${cx - 96} 380 A 96 96 0 1 1 ${cx + 68} 448 C ${cx + 30} 486 ${cx} 512 ${cx} 590" />
  <circle cx="${cx}" cy="778" r="54" stroke="none" fill="currentColor" />`;

// The strike crosses the necks, so both hooks and both dots stay readable.
const STRIKE = 'M 150 694 L 874 524';

const mark = ({ blunder = BLUNDER, buster = BUSTER, gap = INK } = {}) => `
  <g fill="none" stroke-width="88" stroke-linecap="round" stroke-linejoin="round">
    <g stroke="${blunder}" color="${blunder}">${question(348)}${question(676)}</g>
    ${gap ? `<path d="${STRIKE}" stroke="${gap}" stroke-width="128" />` : ''}
    <path d="${STRIKE}" stroke="${buster}" stroke-width="76" />
  </g>`;

const tile = (radius) => `
  <rect width="1024" height="1024" rx="${radius}" fill="${INK}" />
  <clipPath id="t"><rect width="1024" height="1024" rx="${radius}" /></clipPath>
  <g clip-path="url(#t)" fill="${SQUARE}">
    <rect x="512" width="512" height="512" /><rect y="512" width="512" height="512" />
  </g>`;

const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${body}</svg>\n`;
const scaled = (body, scale) =>
  `<g transform="translate(512 512) scale(${scale}) translate(-512 -512)">${body}</g>`;

const files = {
  // Brand files (vector).
  'assets/brand/icon.svg': svg(tile(224) + mark()),
  'assets/brand/mark.svg': svg(mark({ gap: null })),
  'assets/brand/mark-mono.svg': svg(mark({ blunder: '#FFFFFF', buster: '#FFFFFF', gap: null })),
};
const pngs = {
  // iOS adds its own rounded corners, so the app icon is a full square.
  'assets/icon.png': [svg(tile(0) + mark()), 1024],
  'assets/favicon.png': [svg(tile(224) + mark()), 96],
  'assets/splash-icon.png': [svg(tile(224) + mark()), 512],
  // Android crops the outer third of adaptive icons, so the mark is drawn smaller.
  'assets/android-icon-background.png': [svg(tile(0)), 1024],
  'assets/android-icon-foreground.png': [svg(scaled(mark(), 0.62)), 1024],
  'assets/android-icon-monochrome.png': [
    svg(scaled(mark({ blunder: '#FFFFFF', buster: '#FFFFFF', gap: null }), 0.62)),
    1024,
  ],
};

mkdirSync('assets/brand', { recursive: true });
for (const [path, content] of Object.entries(files)) writeFileSync(path, content);
for (const [path, [content, size]] of Object.entries(pngs)) {
  writeFileSync(path, new Resvg(content, { fitTo: { mode: 'width', value: size } }).render().asPng());
}
console.log(`Wrote ${Object.keys(files).length + Object.keys(pngs).length} files.`);
