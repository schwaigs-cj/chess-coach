// Copies the Stockfish web build out of node_modules into public/, where the
// web app loads it as a Web Worker. Runs automatically after `npm install`.
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'node_modules', 'stockfish', 'bin');
const to = join(root, 'public', 'stockfish');

mkdirSync(to, { recursive: true });
// The .js file loads the .wasm that sits next to it under the same name.
copyFileSync(join(from, 'stockfish-19-lite-single.js'), join(to, 'stockfish.js'));
copyFileSync(join(from, 'stockfish-19-lite-single.wasm'), join(to, 'stockfish.wasm'));
console.log('Stockfish engine copied to public/stockfish/');
