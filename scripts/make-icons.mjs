// Builds every logo and icon file from one definition of the mark.
// Run with `npm run icons` after changing the mark or the brand colours.
// The same geometry is drawn in src/components/Logo.tsx; keep the two in step.
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';

// The same colours as src/lib/theme.ts.
const NIGHT = '#2C1338'; // tile
const PAWN = '#FFF3E2';
const FLAME = '#FF5A45';
const FLAME_CORE = '#FFB52E';

// The mark on the piece art's 45-unit grid: the pawn you play with (piece art
// by Cburnett, see assets/pieces/LICENSE.md), taking off like a rocket.
const PAWN_PATH =
  'm 22.5,9 c -2.21,0 -4,1.79 -4,4 0,0.89 0.29,1.71 0.78,2.38 C 17.33,16.5 16,18.59 16,21 c 0,2.03 0.94,3.84 2.41,5.03 C 15.41,27.09 11,31.58 11,39.5 H 34 C 34,31.58 29.59,27.09 26.59,26.03 28.06,24.84 29,23.03 29,21 29,18.59 27.67,16.5 25.72,15.38 26.21,14.71 26.5,13.89 26.5,13 c 0,-2.21 -1.79,-4 -4,-4 z';
const pawn = (fill) => `<path d="${PAWN_PATH}" fill="${fill}" stroke="${fill}" stroke-width="1.5" stroke-linecap="round" />`;
const flame = (outer, core) => `
  <path d="M 14.7 39 C 14.7 46.5 19.6 50.5 22.5 57.5 C 25.4 50.5 30.3 46.5 30.3 39 Z" fill="${outer}" />
  ${core ? `<path d="M 18.4 39 C 18.4 44 21 46.6 22.5 51 C 24 46.6 26.6 44 26.6 39 Z" fill="${core}" />` : ''}`;

// The mark alone, about its own middle (22.5, 32.75). In one colour, a gap keeps the pawn and the flame apart.
const mark = ({ scale = 16, body = PAWN, outer = FLAME, core = FLAME_CORE, gap = 0 } = {}) =>
  `<g transform="translate(512 512) scale(${scale}) translate(-22.5 ${-32.75 - gap / 2})"><g transform="translate(0 ${gap})">${flame(outer, core)}</g>${pawn(body)}</g>`;

// The tile is the poster on Home in small: the flame spreads to the full width.
const tile = (radius) => `
  <clipPath id="t"><rect width="1024" height="1024" rx="${radius}" /></clipPath>
  <g clip-path="url(#t)">
    <rect width="1024" height="1024" fill="${NIGHT}" />
    <path d="M 372 660 C 350 790 190 830 0 872 V 1024 H 1024 V 872 C 834 830 674 790 652 660 Z" fill="${FLAME}" />
    <path d="M 434 660 C 420 840 270 900 60 958 C 20 970 0 990 0 1024 H 1024 C 1024 990 1004 970 964 958 C 754 900 604 840 590 660 Z" fill="${FLAME_CORE}" />
    <g transform="translate(512 676) scale(17.6) translate(-22.5 -40.25)">${pawn(PAWN)}</g>
  </g>`;

const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${body}</svg>\n`;
const mono = { body: '#FFFFFF', outer: '#FFFFFF', core: null, gap: 2.5 };

const files = {
  // Brand files (vector).
  'assets/brand/icon.svg': svg(tile(224)),
  'assets/brand/mark.svg': svg(mark({ scale: 19.5 })),
  'assets/brand/mark-mono.svg': svg(mark({ scale: 19.5, ...mono })),
};
const pngs = {
  // iOS adds its own rounded corners, so the app icon is a full square.
  'assets/icon.png': [svg(tile(0)), 1024],
  'assets/favicon.png': [svg(tile(224)), 96],
  // The splash is the first frame of the launch animation, so it has no tile.
  'assets/splash-icon.png': [svg(mark({ scale: 20 })), 512],
  // Android crops the outer third of adaptive icons, so the mark is drawn smaller.
  'assets/android-icon-background.png': [svg(`<rect width="1024" height="1024" fill="${NIGHT}" />`), 1024],
  'assets/android-icon-foreground.png': [svg(mark({ scale: 10.5 })), 1024],
  'assets/android-icon-monochrome.png': [svg(mark({ scale: 10.5, ...mono })), 1024],
};

mkdirSync('assets/brand', { recursive: true });
for (const [path, content] of Object.entries(files)) writeFileSync(path, content);
for (const [path, [content, size]] of Object.entries(pngs)) {
  writeFileSync(path, new Resvg(content, { fitTo: { mode: 'width', value: size } }).render().asPng());
}
console.log(`Wrote ${Object.keys(files).length + Object.keys(pngs).length} files.`);
