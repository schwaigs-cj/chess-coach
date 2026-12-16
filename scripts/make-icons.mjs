// Builds every logo and icon file from one definition of the mark.
// Run with `npm run icons` after changing the mark or the brand colours.
// The same geometry is drawn in src/components/Logo.tsx; keep the two in step.
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';

const INK = '#1E1C19'; // tile
const SQUARE = '#27241F'; // the two lighter squares of the tile
const PAWN = '#F1F1F0';
const FLAME = '#F0604D';
const FLAME_CORE = '#F0C15C';

// The mark on a 1024 grid: a pawn taking off like a rocket.
const pawn = (fill) => `
  <g fill="${fill}">
    <circle cx="512" cy="318" r="122" />
    <rect x="384" y="440" width="256" height="52" rx="22" />
    <path d="M 446 488 C 446 620 392 700 346 764 H 678 C 632 700 578 620 578 488 Z" />
    <rect x="296" y="756" width="432" height="92" rx="30" />
  </g>`;
const flame = (outer, core) => `
  <path d="M 392 866 C 392 980 466 1040 512 1150 C 558 1040 632 980 632 866 Z" fill="${outer}" />
  ${core ? `<path d="M 448 866 C 448 940 488 980 512 1050 C 536 980 576 940 576 866 Z" fill="${core}" />` : ''}`;

// The rocket is taller than the grid, so it is scaled about its own middle (y = 673).
const mark = ({ scale = 0.78, body = PAWN, outer = FLAME, core = FLAME_CORE } = {}) =>
  `<g transform="translate(512 512) scale(${scale}) translate(-512 -673)">${flame(outer, core)}${pawn(body)}</g>`;

const tile = (radius) => `
  <rect width="1024" height="1024" rx="${radius}" fill="${INK}" />
  <clipPath id="t"><rect width="1024" height="1024" rx="${radius}" /></clipPath>
  <g clip-path="url(#t)" fill="${SQUARE}">
    <rect x="512" width="512" height="512" /><rect y="512" width="512" height="512" />
  </g>`;

const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${body}</svg>\n`;
const mono = { body: '#FFFFFF', outer: '#FFFFFF', core: null };

const files = {
  // Brand files (vector).
  'assets/brand/icon.svg': svg(tile(224) + mark()),
  'assets/brand/mark.svg': svg(mark({ scale: 0.98 })),
  'assets/brand/mark-mono.svg': svg(mark({ scale: 0.98, ...mono })),
};
const pngs = {
  // iOS adds its own rounded corners, so the app icon is a full square.
  'assets/icon.png': [svg(tile(0) + mark()), 1024],
  'assets/favicon.png': [svg(tile(224) + mark()), 96],
  'assets/splash-icon.png': [svg(tile(224) + mark()), 512],
  // Android crops the outer third of adaptive icons, so the mark is drawn smaller.
  'assets/android-icon-background.png': [svg(tile(0)), 1024],
  'assets/android-icon-foreground.png': [svg(mark({ scale: 0.5 })), 1024],
  'assets/android-icon-monochrome.png': [svg(mark({ scale: 0.5, ...mono })), 1024],
};

mkdirSync('assets/brand', { recursive: true });
for (const [path, content] of Object.entries(files)) writeFileSync(path, content);
for (const [path, [content, size]] of Object.entries(pngs)) {
  writeFileSync(path, new Resvg(content, { fitTo: { mode: 'width', value: size } }).render().asPng());
}
console.log(`Wrote ${Object.keys(files).length + Object.keys(pngs).length} files.`);
