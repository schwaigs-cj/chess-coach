import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { analyseGame } from '../analysis/analyseGame';
import { startStockfish } from './nodeStockfish';

const GAMES = [
  { id: 'lichess-seed1', userColor: 'w', opponent: 'knightowl', pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3#', result: 'loss' },
  { id: 'lichess-seed2', userColor: 'b', opponent: 'rookie_raf', pgn: '1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5#', result: 'loss' },
  { id: 'lichess-seed3', userColor: 'w', opponent: 'pawnstorm', pgn: '1. d4 d5 2. c4 e5 3. dxe5 d4 4. e3 Bb4+ 5. Bd2 dxe3 6. Bxb4 exf2+ 7. Ke2 fxg1=N+ 8. Ke1 Qh4+ 9. g3 Qe4+ 10. Qe2 Bg4', result: 'loss' },
];

it('seeds', async () => {
  const sf = await startStockfish(12);
  const out = { games: [] as unknown[], analyses: [] as unknown[] };
  for (const g of GAMES) {
    const analysis = await analyseGame(g.pgn, sf.evaluate, { gameId: g.id, depth: 12 });
    out.games.push({ ...g, source: 'lichess', url: 'https://lichess.org/', playedAt: Date.now(), timeClass: 'rapid' });
    out.analyses.push(analysis);
  }
  writeFileSync('/tmp/seed/seed.json', JSON.stringify(out));
  sf.stop();
}, 120_000);
