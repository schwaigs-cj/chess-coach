/// <reference types="node" />
// Stockfish for tests and validation scripts: the same engine the web app
// uses, run directly in Node. Not imported by the app itself.
import { createRequire } from 'node:module';
import type { Evaluate, PositionEval } from '../analysis/types';

const require = createRequire(import.meta.url);

type Raw = { processCommand: (c: string) => void; terminate: () => void; listener?: (l: string) => void };

export async function startStockfish(depth = 12) {
  let onLine: (line: string) => void = () => {};
  const engine: Raw = require('stockfish')('lite-single', (line: string) => onLine(line));

  const until = (command: string, done: (line: string) => boolean, each?: (line: string) => void) =>
    new Promise<void>((resolve) => {
      onLine = (line) => {
        each?.(line);
        if (done(line)) resolve();
      };
      engine.processCommand(command);
    });

  await until('uci', (l) => l === 'uciok');

  const evaluate: Evaluate = async (fen) => {
    const result: PositionEval = { cp: 0 };
    engine.processCommand(`position fen ${fen}`);
    await until(
      `go depth ${depth}`,
      (l) => l.startsWith('bestmove'),
      (l) => {
        const cp = l.match(/score cp (-?\d+)/);
        const mate = l.match(/score mate (-?\d+)/);
        if (cp) {
          result.cp = Number(cp[1]);
          result.mate = undefined;
        } else if (mate) {
          result.mate = Number(mate[1]);
          result.cp = result.mate > 0 ? 10_000 : -10_000;
        }
        if (l.startsWith('bestmove')) {
          const move = l.split(' ')[1];
          result.best = move && move !== '(none)' ? move : undefined;
        }
      },
    );
    // The engine scores from the side to move; report from White's side.
    if (fen.split(' ')[1] === 'b') {
      result.cp = -result.cp;
      if (result.mate !== undefined) result.mate = -result.mate;
    }
    return result;
  };

  return { evaluate, stop: () => engine.terminate() };
}
