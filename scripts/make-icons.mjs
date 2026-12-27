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

// The mark on the piece art's 45-unit grid: the pawn you play with, taking off like a rocket.
const PAWN_PATH =
  'M 19.6 19.4 A 5.6 5.6 0 1 1 25.4 19.4 L 29.8 21.5 L 28.8 24.2 H 25.6 C 26 28.8 28.4 30.9 31 32.6 C 33.4 34.2 34 36.4 34 39.5 H 11 C 11 36.4 11.6 34.2 14 32.6 C 16.6 30.9 19 28.8 19.4 24.2 H 16.2 L 15.2 21.5 Z';
const pawn = (fill) => `<path d="${PAWN_PATH}" fill="${fill}" stroke="${fill}" stroke-width="1.5" stroke-linejoin="round" />`;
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
